use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};
use tiny_http::{Header, Method, Response, Server, StatusCode};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

const AUDIO_URL_CACHE_TTL: Duration = Duration::from_secs(20 * 60);
const AUDIO_URL_CACHE_MAX_ENTRIES: usize = 100;
const PROXY_WORKER_THREADS: usize = 6;
const DEFAULT_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

struct BackendProcess(Mutex<Option<Child>>);

#[derive(Clone)]
struct ResolvedStream {
    upstream_url: String,
    headers: HashMap<String, String>,
    bitrate: u64,
    mime_type: String,
    duration: u64,
}

#[derive(Clone)]
struct CachedStream {
    stream: ResolvedStream,
    cached_at: Instant,
}

#[derive(Default)]
struct StreamCache(Mutex<HashMap<String, CachedStream>>);

impl StreamCache {
    fn get(&self, video_id: &str) -> Option<ResolvedStream> {
        let mut map = self.0.lock().ok()?;
        if let Some(entry) = map.get(video_id) {
            if entry.cached_at.elapsed() < AUDIO_URL_CACHE_TTL {
                return Some(entry.stream.clone());
            }
        }
        map.remove(video_id);
        None
    }

    fn remove(&self, video_id: &str) {
        if let Ok(mut map) = self.0.lock() {
            map.remove(video_id);
        }
    }

    fn insert(&self, video_id: String, stream: ResolvedStream) {
        if let Ok(mut map) = self.0.lock() {
            if map.len() >= AUDIO_URL_CACHE_MAX_ENTRIES {
                map.retain(|_, v| v.cached_at.elapsed() < AUDIO_URL_CACHE_TTL);
                if map.len() >= AUDIO_URL_CACHE_MAX_ENTRIES {
                    if let Some(oldest_key) = map
                        .iter()
                        .min_by_key(|(_, v)| v.cached_at)
                        .map(|(k, _)| k.clone())
                    {
                        map.remove(&oldest_key);
                    }
                }
            }
            map.insert(
                video_id,
                CachedStream {
                    stream,
                    cached_at: Instant::now(),
                },
            );
        }
    }
}

type InFlightSlot = Arc<(Mutex<Option<Result<ResolvedStream, String>>>, Condvar)>;

#[derive(Default)]
struct InFlightExtractions(Mutex<HashMap<String, InFlightSlot>>);

#[derive(Clone)]
struct ProxyState {
    port: u16,
    cache: Arc<StreamCache>,
    in_flight: Arc<InFlightExtractions>,
    ytdlp_path: PathBuf,
    http_client: reqwest::blocking::Client,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioResult {
    url: String,
    bitrate: u64,
    mime_type: String,
    duration: u64,
}

fn is_valid_video_id(id: &str) -> bool {
    !id.is_empty()
        && !id.starts_with('-')
        && id.len() <= 64
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn resolve_ytdlp_path(app: &tauri::AppHandle) -> PathBuf {
    if let Ok(res_dir) = app.path().resource_dir() {
        let bundled = res_dir.join("bin").join("yt-dlp.exe");
        if bundled.exists() {
            return bundled;
        }
        let flat = res_dir.join("yt-dlp.exe");
        if flat.exists() {
            return flat;
        }
    }

    let local = PathBuf::from("src-tauri").join("bin").join("yt-dlp.exe");
    if local.exists() {
        return local;
    }

    let direct = PathBuf::from("bin").join("yt-dlp.exe");
    if direct.exists() {
        return direct;
    }

    PathBuf::from("yt-dlp")
}

/// Returns true only for direct HTTP(S) media streams that can be proxied to
/// WebView2's HTML5 `<audio>` element (excludes HLS, DASH, and SABR).
fn is_direct_playable_format(fmt: &Value) -> bool {
    let url = match fmt.get("url").and_then(|v| v.as_str()) {
        Some(u) if u.starts_with("https://") || u.starts_with("http://") => u,
        _ => return false,
    };

    let url_lower = url.to_ascii_lowercase();
    if url_lower.contains(".m3u8")
        || url_lower.contains("manifest")
        || url_lower.contains("/hls_variant/")
        || url_lower.contains("sabr=1")
    {
        return false;
    }

    if let Some(proto) = fmt.get("protocol").and_then(|v| v.as_str()) {
        let p = proto.to_ascii_lowercase();
        if p.contains("m3u8") || p.contains("dash") || p.contains("sabr") || p.contains("ism") {
            return false;
        }
        if !p.is_empty() && p != "https" && p != "http" {
            return false;
        }
    }

    let acodec = fmt
        .get("acodec")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown");
    if acodec == "none" {
        return false;
    }

    true
}

fn mime_for_format(fmt: &Value) -> String {
    let ext = fmt
        .get("ext")
        .and_then(|v| v.as_str())
        .unwrap_or("m4a")
        .to_ascii_lowercase();
    match ext.as_str() {
        "webm" | "opus" => "audio/webm".to_string(),
        "mp3" => "audio/mpeg".to_string(),
        "ogg" => "audio/ogg".to_string(),
        "m4a" | "mp4" | "aac" => "audio/mp4".to_string(),
        _ => "audio/mp4".to_string(),
    }
}

fn extract_http_headers(fmt: &Value, fallback: Option<&Value>) -> HashMap<String, String> {
    let mut headers = HashMap::new();
    let sources = [fmt.get("http_headers"), fallback.and_then(|p| p.get("http_headers"))];
    for source in sources.into_iter().flatten() {
        if let Some(obj) = source.as_object() {
            for (k, v) in obj {
                if let Some(val) = v.as_str() {
                    let key_lower = k.to_ascii_lowercase();
                    if key_lower == "user-agent"
                        || key_lower == "referer"
                        || key_lower == "origin"
                        || key_lower == "accept"
                        || key_lower == "accept-language"
                        || key_lower == "cookie"
                    {
                        headers.entry(k.clone()).or_insert_with(|| val.to_string());
                    }
                }
            }
        }
    }
    headers
        .entry("User-Agent".to_string())
        .or_insert_with(|| DEFAULT_USER_AGENT.to_string());
    headers
}

fn score_candidate(fmt: &Value) -> i64 {
    let ext = fmt
        .get("ext")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let vcodec = fmt
        .get("vcodec")
        .and_then(|v| v.as_str())
        .unwrap_or("none");
    let is_audio_only = vcodec == "none";
    let abr = fmt
        .get("abr")
        .and_then(|v| v.as_f64())
        .or_else(|| fmt.get("tbr").and_then(|v| v.as_f64()))
        .unwrap_or(0.0)
        .round() as i64;

    // Strongly prefer direct HTTPS audio-only M4A (AAC in MP4), then WebM/Opus,
    // then progressive MP4 (e.g. itag 18) which WebView2 always decodes natively.
    let tier: i64 = match (is_audio_only, ext.as_str()) {
        (true, "m4a") | (true, "mp4") | (true, "aac") => 40_000,
        (true, "webm") | (true, "opus") => 30_000,
        (true, _) => 20_000,
        (false, "mp4") => 10_000,
        (false, _) => 1_000,
    };

    tier + abr.min(9_999)
}

fn pick_playable_stream(parsed: &Value) -> Option<(String, u64, String, HashMap<String, String>)> {
    if is_direct_playable_format(parsed) {
        if let Some(url) = parsed.get("url").and_then(|v| v.as_str()) {
            let bitrate = parsed
                .get("abr")
                .and_then(|v| v.as_f64())
                .map(|v| v.round() as u64)
                .unwrap_or(0);
            let headers = extract_http_headers(parsed, None);
            return Some((url.to_string(), bitrate, mime_for_format(parsed), headers));
        }
    }

    let mut best: Option<(i64, String, u64, String, HashMap<String, String>)> = None;
    for key in ["requested_formats", "formats"] {
        if let Some(arr) = parsed.get(key).and_then(|v| v.as_array()) {
            for f in arr {
                if !is_direct_playable_format(f) {
                    continue;
                }
                let Some(url) = f.get("url").and_then(|v| v.as_str()) else {
                    continue;
                };
                let score = score_candidate(f);
                let bitrate = f
                    .get("abr")
                    .and_then(|v| v.as_f64())
                    .map(|v| v.round() as u64)
                    .unwrap_or(0);
                let mime = mime_for_format(f);
                let headers = extract_http_headers(f, Some(parsed));
                if best.as_ref().map(|b| score > b.0).unwrap_or(true) {
                    best = Some((score, url.to_string(), bitrate, mime, headers));
                }
            }
        }
    }

    best.map(|(_, url, bitrate, mime, headers)| (url, bitrate, mime, headers))
}

fn run_ytdlp_attempt(
    ytdlp_path: &PathBuf,
    watch_url: &str,
    extra_args: &[&str],
) -> Result<ResolvedStream, String> {
    let mut cmd = Command::new(ytdlp_path);
    cmd.stdin(Stdio::null());
    cmd.args([
        "--no-warnings",
        "--no-playlist",
        "--skip-download",
        "--no-check-formats",
        "--socket-timeout",
        "8",
        "--dump-single-json",
        "-f",
        "140/bestaudio[protocol=https][ext=m4a][acodec^=mp4a]/bestaudio[protocol=https][ext=m4a]/bestaudio[protocol=https][ext=webm]/bestaudio[protocol^=http][protocol!*=m3u8][protocol!*=dash]/18/best[protocol=https][ext=mp4]",
    ]);
    cmd.args(extra_args);
    cmd.args(["--", watch_url]);

    if let Some(bin_dir) = ytdlp_path.parent() {
        if !bin_dir.as_os_str().is_empty() && bin_dir.join("deno.exe").exists() {
            let clean_bin_dir = bin_dir
                .to_string_lossy()
                .strip_prefix(r"\\?\")
                .map(PathBuf::from)
                .unwrap_or_else(|| bin_dir.to_path_buf());
            let mut paths: Vec<PathBuf> = vec![clean_bin_dir];
            if let Some(existing) = std::env::var_os("PATH") {
                paths.extend(std::env::split_paths(&existing));
            }
            if let Ok(joined) = std::env::join_paths(paths) {
                cmd.env("PATH", joined);
            }
        }
    }

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to start yt-dlp ({}): {}", ytdlp_path.display(), e))?;

    if !output.status.success() {
        let err_text = String::from_utf8_lossy(&output.stderr);
        let msg = err_text.trim();
        return Err(if msg.is_empty() {
            format!("yt-dlp exited with code {:?}", output.status.code())
        } else {
            format!(
                "yt-dlp failed: {}",
                msg.chars().take(240).collect::<String>()
            )
        });
    }

    let parsed: Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Failed to parse yt-dlp JSON: {}", e))?;

    let (upstream_url, bitrate, mime_type, headers) = pick_playable_stream(&parsed)
        .ok_or_else(|| "No direct HTTP playable audio URL returned by yt-dlp".to_string())?;

    let duration = parsed
        .get("duration")
        .and_then(|v| v.as_f64())
        .map(|v| v.round() as u64)
        .unwrap_or(0);

    Ok(ResolvedStream {
        upstream_url,
        headers,
        bitrate,
        mime_type,
        duration,
    })
}

fn extract_stream_deduped(
    cache: &StreamCache,
    in_flight: &InFlightExtractions,
    ytdlp_path: &PathBuf,
    video_id: &str,
    force_refresh: bool,
) -> Result<ResolvedStream, String> {
    if !force_refresh {
        if let Some(cached) = cache.get(video_id) {
            return Ok(cached);
        }
    } else {
        cache.remove(video_id);
    }

    let (slot, is_owner) = {
        let mut map = in_flight
            .0
            .lock()
            .map_err(|_| "In-flight lock poisoned".to_string())?;
        if let Some(existing) = map.get(video_id) {
            (existing.clone(), false)
        } else {
            let new_slot: InFlightSlot = Arc::new((Mutex::new(None), Condvar::new()));
            map.insert(video_id.to_string(), new_slot.clone());
            (new_slot, true)
        }
    };

    if !is_owner {
        let (lock, cvar) = &*slot;
        let mut guard = lock
            .lock()
            .map_err(|_| "In-flight slot lock poisoned".to_string())?;
        while guard.is_none() {
            guard = cvar
                .wait(guard)
                .map_err(|_| "In-flight condvar wait failed".to_string())?;
        }
        return guard
            .clone()
            .unwrap_or_else(|| Err("Extraction finished without result".to_string()));
    }

    let watch_url = format!("https://www.youtube.com/watch?v={}", video_id);
    let primary_args = [
        "--extractor-args",
        "youtube:player_client=tv,web_embedded,mweb,android",
    ];
    let result = match run_ytdlp_attempt(ytdlp_path, &watch_url, &primary_args) {
        Ok(res) => Ok(res),
        Err(first_err) => run_ytdlp_attempt(ytdlp_path, &watch_url, &[])
            .map_err(|second_err| format!("{} | fallback: {}", first_err, second_err)),
    };

    if let Ok(ref resolved) = result {
        cache.insert(video_id.to_string(), resolved.clone());
    }

    let (lock, cvar) = &*slot;
    if let Ok(mut guard) = lock.lock() {
        *guard = Some(result.clone());
        cvar.notify_all();
    }
    if let Ok(mut map) = in_flight.0.lock() {
        map.remove(video_id);
    }

    result
}

fn make_header(name: &str, value: &str) -> Option<Header> {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).ok()
}

fn parse_query_id(url: &str) -> Option<String> {
    let query = url.split_once('?')?.1;
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == "id" {
                let decoded = v.trim();
                if is_valid_video_id(decoded) {
                    return Some(decoded.to_string());
                }
                return None;
            }
        }
    }
    None
}

fn send_cors_error(request: tiny_http::Request, status: u16, msg: &str) {
    let mut resp = Response::from_string(msg).with_status_code(StatusCode(status));
    if let Some(h) = make_header("Access-Control-Allow-Origin", "*") {
        resp = resp.with_header(h);
    }
    if let Some(h) = make_header("Content-Type", "text/plain; charset=utf-8") {
        resp = resp.with_header(h);
    }
    let _ = request.respond(resp);
}

fn handle_proxy_request(request: tiny_http::Request, state: &ProxyState) {
    let method = request.method().clone();
    let url = request.url().to_string();

    if method == Method::Options {
        let mut resp = Response::empty(StatusCode(204));
        for (k, v) in [
            ("Access-Control-Allow-Origin", "*"),
            ("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS"),
            ("Access-Control-Allow-Headers", "Range, Content-Type"),
            ("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges"),
        ] {
            if let Some(h) = make_header(k, v) {
                resp = resp.with_header(h);
            }
        }
        let _ = request.respond(resp);
        return;
    }

    if url.starts_with("/health") {
        let mut resp = Response::from_string("{\"ok\":true}").with_status_code(StatusCode(200));
        if let Some(h) = make_header("Content-Type", "application/json") {
            resp = resp.with_header(h);
        }
        if let Some(h) = make_header("Access-Control-Allow-Origin", "*") {
            resp = resp.with_header(h);
        }
        let _ = request.respond(resp);
        return;
    }

    if !url.starts_with("/stream") {
        send_cors_error(request, 404, "Not found");
        return;
    }

    if method != Method::Get && method != Method::Head {
        send_cors_error(request, 405, "Method not allowed");
        return;
    }

    let Some(video_id) = parse_query_id(&url) else {
        send_cors_error(request, 400, "Invalid or missing id parameter");
        return;
    };

    let range_header = request
        .headers()
        .iter()
        .find(|h| h.field.equiv("Range"))
        .map(|h| h.value.as_str().to_string());

    let mut attempt = 0;
    loop {
        let force_refresh = attempt > 0;
        let resolved = match extract_stream_deduped(
            &state.cache,
            &state.in_flight,
            &state.ytdlp_path,
            &video_id,
            force_refresh,
        ) {
            Ok(r) => r,
            Err(e) => {
                send_cors_error(request, 502, &e);
                return;
            }
        };

        let mut req_builder = if method == Method::Head {
            state.http_client.head(&resolved.upstream_url)
        } else {
            state.http_client.get(&resolved.upstream_url)
        };

        for (k, v) in &resolved.headers {
            req_builder = req_builder.header(k.as_str(), v.as_str());
        }
        if let Some(ref range) = range_header {
            req_builder = req_builder.header("Range", range.as_str());
        }

        match req_builder.send() {
            Ok(upstream_resp) => {
                let status = upstream_resp.status().as_u16();
                if (status == 403 || status == 404 || status == 410) && attempt == 0 {
                    state.cache.remove(&video_id);
                    attempt += 1;
                    continue;
                }

                let mut resp_headers: Vec<Header> = Vec::new();
                if let Some(h) = make_header("Access-Control-Allow-Origin", "*") {
                    resp_headers.push(h);
                }
                if let Some(h) = make_header(
                    "Access-Control-Expose-Headers",
                    "Content-Length, Content-Range, Accept-Ranges",
                ) {
                    resp_headers.push(h);
                }
                if let Some(h) = make_header("Accept-Ranges", "bytes") {
                    resp_headers.push(h);
                }
                if let Some(h) = make_header("Cache-Control", "no-store") {
                    resp_headers.push(h);
                }

                let content_type = upstream_resp
                    .headers()
                    .get("content-type")
                    .and_then(|v| v.to_str().ok())
                    .filter(|s| !s.is_empty())
                    .unwrap_or(&resolved.mime_type);
                if let Some(h) = make_header("Content-Type", content_type) {
                    resp_headers.push(h);
                }

                if let Some(cr) = upstream_resp
                    .headers()
                    .get("content-range")
                    .and_then(|v| v.to_str().ok())
                {
                    if let Some(h) = make_header("Content-Range", cr) {
                        resp_headers.push(h);
                    }
                }

                let content_length = upstream_resp
                    .headers()
                    .get("content-length")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|s| s.parse::<usize>().ok());

                if method == Method::Head {
                    let mut resp = Response::empty(StatusCode(status));
                    for h in resp_headers {
                        resp = resp.with_header(h);
                    }
                    if let Some(len) = content_length {
                        if let Some(h) = make_header("Content-Length", &len.to_string()) {
                            resp = resp.with_header(h);
                        }
                    }
                    let _ = request.respond(resp);
                } else {
                    let resp = Response::new(
                        StatusCode(status),
                        resp_headers,
                        upstream_resp,
                        content_length,
                        None,
                    );
                    let _ = request.respond(resp);
                }
                return;
            }
            Err(err) => {
                if attempt == 0 {
                    state.cache.remove(&video_id);
                    attempt += 1;
                    continue;
                }
                send_cors_error(request, 502, &format!("Upstream stream error: {}", err));
                return;
            }
        }
    }
}

fn start_loopback_proxy(
    ytdlp_path: PathBuf,
    cache: Arc<StreamCache>,
    in_flight: Arc<InFlightExtractions>,
) -> Result<ProxyState, String> {
    let server = Server::http("127.0.0.1:0")
        .map_err(|e| format!("Failed to bind local audio proxy: {}", e))?;
    let port = server
        .server_addr()
        .to_ip()
        .ok_or_else(|| "Failed to resolve local audio proxy port".to_string())?
        .port();

    let http_client = reqwest::blocking::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::limited(5))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))?;

    let state = ProxyState {
        port,
        cache,
        in_flight,
        ytdlp_path,
        http_client,
    };

    let shared_server = Arc::new(server);
    for _ in 0..PROXY_WORKER_THREADS {
        let srv = shared_server.clone();
        let st = state.clone();
        thread::spawn(move || {
            for request in srv.incoming_requests() {
                handle_proxy_request(request, &st);
            }
        });
    }

    Ok(state)
}

#[tauri::command]
async fn get_audio_url(
    proxy: tauri::State<'_, ProxyState>,
    video_id: String,
) -> Result<AudioResult, String> {
    let clean_id = video_id.trim().to_string();
    if !is_valid_video_id(&clean_id) {
        return Err("Invalid videoId".to_string());
    }

    let state = proxy.inner().clone();
    let id_for_task = clean_id.clone();

    let resolved = tauri::async_runtime::spawn_blocking(move || {
        extract_stream_deduped(
            &state.cache,
            &state.in_flight,
            &state.ytdlp_path,
            &id_for_task,
            false,
        )
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))??;

    // Never pass raw googlevideo.com URLs to WebView2 <audio>; always route
    // through the local loopback proxy that forwards headers and Range requests.
    Ok(AudioResult {
        url: format!("http://127.0.0.1:{}/stream?id={}", proxy.port, clean_id),
        bitrate: resolved.bitrate,
        mime_type: resolved.mime_type,
        duration: resolved.duration,
    })
}

#[tauri::command]
fn invalidate_audio_url(proxy: tauri::State<'_, ProxyState>, video_id: String) {
    let clean_id = video_id.trim();
    if !clean_id.is_empty() {
        proxy.cache.remove(clean_id);
    }
}

fn should_spawn_local_backend() -> bool {
    let env_url = option_env!("VITE_API_BASE_URL").unwrap_or("");
    if env_url.starts_with("https://")
        || (env_url.starts_with("http://")
            && !env_url.contains("127.0.0.1")
            && !env_url.contains("localhost"))
    {
        return false;
    }
    true
}

fn spawn_audio_backend(app: &tauri::App) -> Option<Child> {
    if !should_spawn_local_backend() {
        return None;
    }

    if TcpStream::connect_timeout(
        &"127.0.0.1:3002".parse().ok()?,
        Duration::from_millis(250),
    )
    .is_ok()
    {
        return None;
    }

    let resource_script = app
        .path()
        .resource_dir()
        .ok()
        .map(|d| d.join("server").join("index.js"));

    let script_path = resource_script
        .filter(|p| p.exists())
        .or_else(|| {
            let local = std::path::PathBuf::from("server/index.js");
            local.exists().then_some(local)
        })
        .or_else(|| {
            let parent = std::path::PathBuf::from("../server/index.js");
            parent.exists().then_some(parent)
        })?;

    let mut cmd = Command::new("node");
    cmd.arg(&script_path)
        .env("PORT", "3002")
        .env("HOST", "127.0.0.1");

    if let Some(work_dir) = script_path.parent().and_then(|p| p.parent()) {
        if work_dir.as_os_str().len() > 0 {
            cmd.current_dir(work_dir);
        }
    }

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    cmd.spawn().ok()
}

fn stop_audio_backend(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<BackendProcess>() {
        if let Ok(mut guard) = state.0.lock() {
            if let Some(mut child) = guard.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![get_audio_url, invalidate_audio_url])
        .setup(|app| {
            // 1. Start local loopback proxy so WebView2 never receives raw googlevideo.com URLs
            let ytdlp_path = resolve_ytdlp_path(app.handle());
            let cache = Arc::new(StreamCache::default());
            let in_flight = Arc::new(InFlightExtractions::default());
            let proxy_state = start_loopback_proxy(ytdlp_path, cache, in_flight)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            app.manage(proxy_state);

            // 2. Start the standalone Node/Express audio backend automatically when local
            if let Some(child) = spawn_audio_backend(app) {
                if let Some(state) = app.try_state::<BackendProcess>() {
                    if let Ok(mut guard) = state.0.lock() {
                        *guard = Some(child);
                    }
                }
            }

            // 3. Build system tray icon (Show / Quit) for background playback
            let show_item = MenuItem::with_id(app, "show", "Show VibeStream", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit VibeStream", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("VibeStream — Music Player")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        stop_audio_backend(app);
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Hide to system tray when closed so music continues playing in the background
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running VibeStream");
}
