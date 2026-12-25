use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

const AUDIO_URL_CACHE_TTL: Duration = Duration::from_secs(20 * 60);
const AUDIO_URL_CACHE_MAX_ENTRIES: usize = 100;

struct BackendProcess(Mutex<Option<Child>>);

#[derive(Clone)]
struct CachedAudio {
    result: AudioResult,
    cached_at: Instant,
}

#[derive(Default)]
struct AudioUrlCache(Mutex<HashMap<String, CachedAudio>>);

impl AudioUrlCache {
    fn get(&self, video_id: &str) -> Option<AudioResult> {
        let mut map = self.0.lock().ok()?;
        if let Some(entry) = map.get(video_id) {
            if entry.cached_at.elapsed() < AUDIO_URL_CACHE_TTL {
                return Some(entry.result.clone());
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

    fn insert(&self, video_id: String, result: AudioResult) {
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
                CachedAudio {
                    result,
                    cached_at: Instant::now(),
                },
            );
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioResult {
    url: String,
    bitrate: u64,
    mime_type: String,
    duration: u64,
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

/// Returns true only for direct HTTP(S) media streams that Chromium/WebView2's
/// HTML5 `<audio>` element can play natively (excludes HLS, DASH, and SABR).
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

fn pick_playable_audio_url(parsed: &Value) -> Option<(String, u64, String)> {
    // 1. Check top-level selected format if it is directly playable
    if is_direct_playable_format(parsed) {
        if let Some(url) = parsed.get("url").and_then(|v| v.as_str()) {
            let bitrate = parsed
                .get("abr")
                .and_then(|v| v.as_f64())
                .map(|v| v.round() as u64)
                .unwrap_or(0);
            return Some((url.to_string(), bitrate, mime_for_format(parsed)));
        }
    }

    // 2. Gather direct playable candidates from requested_formats and formats
    let mut best: Option<(i64, String, u64, String)> = None;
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
                if best.as_ref().map(|b| score > b.0).unwrap_or(true) {
                    best = Some((score, url.to_string(), bitrate, mime));
                }
            }
        }
    }

    best.map(|(_, url, bitrate, mime)| (url, bitrate, mime))
}

fn run_ytdlp_attempt(
    ytdlp_path: &PathBuf,
    watch_url: &str,
    extra_args: &[&str],
) -> Result<AudioResult, String> {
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
            format!("yt-dlp failed: {}", msg.chars().take(240).collect::<String>())
        });
    }

    let parsed: Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Failed to parse yt-dlp JSON: {}", e))?;

    let (url, bitrate, mime_type) = pick_playable_audio_url(&parsed)
        .ok_or_else(|| "No direct HTTP playable audio URL returned by yt-dlp".to_string())?;

    let duration = parsed
        .get("duration")
        .and_then(|v| v.as_f64())
        .map(|v| v.round() as u64)
        .unwrap_or(0);

    Ok(AudioResult {
        url,
        bitrate,
        mime_type,
        duration,
    })
}

#[tauri::command]
async fn get_audio_url(
    app: tauri::AppHandle,
    cache: tauri::State<'_, AudioUrlCache>,
    video_id: String,
) -> Result<AudioResult, String> {
    let clean_id = video_id.trim().to_string();
    if clean_id.is_empty()
        || clean_id.starts_with('-')
        || !clean_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err("Invalid videoId".to_string());
    }

    if let Some(cached) = cache.get(&clean_id) {
        return Ok(cached);
    }

    let ytdlp_path = resolve_ytdlp_path(&app);
    let id_for_task = clean_id.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let watch_url = format!("https://www.youtube.com/watch?v={}", id_for_task);

        // 1. Prefer tv / web_embedded / mweb / android clients (matches server/musicApi.js)
        //    which emit direct HTTPS audio URLs compatible with WebView2 without HLS/DASH.
        let primary_args = [
            "--extractor-args",
            "youtube:player_client=tv,web_embedded,mweb,android",
        ];
        match run_ytdlp_attempt(&ytdlp_path, &watch_url, &primary_args) {
            Ok(res) => Ok(res),
            Err(first_err) => {
                // 2. Fallback: default yt-dlp client selection (uses bundled deno.exe if present)
                run_ytdlp_attempt(&ytdlp_path, &watch_url, &[])
                    .map_err(|second_err| format!("{} | fallback: {}", first_err, second_err))
            }
        }
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))??;

    cache.insert(clean_id, result.clone());
    Ok(result)
}

#[tauri::command]
fn invalidate_audio_url(cache: tauri::State<'_, AudioUrlCache>, video_id: String) {
    let clean_id = video_id.trim();
    if !clean_id.is_empty() {
        cache.remove(clean_id);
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

    // Skip spawning if the audio server is already listening on port 3002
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
        .manage(AudioUrlCache::default())
        .invoke_handler(tauri::generate_handler![get_audio_url, invalidate_audio_url])
        .setup(|app| {
            // 1. Start the standalone Node/Express audio backend automatically
            if let Some(child) = spawn_audio_backend(app) {
                if let Some(state) = app.try_state::<BackendProcess>() {
                    if let Ok(mut guard) = state.0.lock() {
                        *guard = Some(child);
                    }
                }
            }

            // 2. Build system tray icon (Show / Quit) for background playback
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
