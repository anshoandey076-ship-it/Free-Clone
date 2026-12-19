use std::net::TcpStream;
use std::process::{Child, Command};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

const CREATE_NO_WINDOW: u32 = 0x08000000;

struct BackendProcess(Mutex<Option<Child>>);

fn should_spawn_local_backend() -> bool {
    let env_url = option_env!("VITE_API_BASE_URL").unwrap_or("");
    if env_url.starts_with("https://") || (env_url.starts_with("http://") && !env_url.contains("127.0.0.1") && !env_url.contains("localhost")) {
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
