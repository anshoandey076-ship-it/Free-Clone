use serde::Serialize;
use std::collections::HashMap;
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

struct BackendProcess(Mutex<Option<Child>>);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioResult {
    url: String,
    bitrate: u64,
    mime_type: String,
    duration: u64,
}

struct CachedAudio {
    result: AudioResult,
    expires_at: Instant,
}

// Keep extracted URLs in memory for 3 hours (YouTube links usually live ~6h)
const AUDIO_CACHE_TTL_SECS: u64 = 3 * 60 * 60;

fn audio_cache() -> &'static Mutex<HashMap<String, CachedAudio>> {
    static CACHE: OnceLock<Mutex<HashMap<String, CachedAudio>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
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

#[tauri::command]
async fn get_audio_url(app: tauri::AppHandle, video_id: String) -> Result<AudioResult, String> {
    let clean_id = video_id.trim().to_string();
    if clean_id.is_empty()
        || clean_id.starts_with('-')
        || !clean_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err("Invalid videoId".to_string());
    }

    // 1. Return cached URL immediately if still fresh
    if let Ok(cache) = audio_cache().lock() {
        if let Some(entry) = cache.get(&clean_id) {
            if Instant::now() < entry.expires_at {
                return Ok(entry.result.clone());
            }
        }
    }

    let ytdlp_path = resolve_ytdlp_path(&app);

    let result = tauri::async_runtime::spawn_blocking(move || {
        let watch_url = format!("https://www.youtube.com/watch?v={}", clean_id);
        let mut cmd = Command::new(&ytdlp_path);
        cmd.stdin(Stdio::null());
        cmd.args([
            "--no-warnings",
            "--no-playlist",
            "--skip-download",
            "--no-check-certificates",
            // Prefer standard AAC/MP4 (itag 140) so Windows WebView2 decodes natively
            "-f",
            "140/bestaudio[ext=m4a][acodec^=mp4a]/bestaudio[ext=m4a]/bestaudio/best",
            "--print",
            "%(url)s",
            "--print",
            "%(abr)s|%(ext)s|%(duration)s",
            "--",
            &watch_url,
        ]);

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

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut lines = stdout.lines().map(str::trim).filter(|l| !l.is_empty());

        let url = lines
            .next()
            .filter(|s| s.starts_with("http"))
            .map(|s| s.to_string())
            .ok_or_else(|| "No playable audio URL returned by yt-dlp".to_string())?;

        let meta_line = lines.next().unwrap_or("");
        let mut parts = meta_line.split('|');

        let bitrate = parts
            .next()
            .and_then(|s| s.parse::<f64>().ok())
            .map(|v| v.round() as u64)
            .unwrap_or(0);

        let ext = parts.next().unwrap_or("m4a");
        let mime_type = match ext {
            "webm" | "opus" => "audio/webm",
            "mp3" => "audio/mpeg",
            _ => "audio/mp4",
        }
        .to_string();

        let duration = parts
            .next()
            .and_then(|s| s.parse::<f64>().ok())
            .map(|v| v.round() as u64)
            .unwrap_or(0);

        let audio = AudioResult {
            url,
            bitrate,
            mime_type,
            duration,
        };

        // 2. Store in memory cache for instant replay
        if let Ok(mut cache) = audio_cache().lock() {
            cache.insert(
                clean_id,
                CachedAudio {
                    result: audio.clone(),
                    expires_at: Instant::now() + Duration::from_secs(AUDIO_CACHE_TTL_SECS),
                },
            );
        }

        Ok(audio)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?;

    result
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
        .invoke_handler(tauri::generate_handler![get_audio_url])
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
