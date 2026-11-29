mod commands;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::app::cli_args,
            commands::fs::file_size,
            commands::fs::read_file_chunk,
            commands::fs::write_file_base64,
            commands::app::read_network_profiles,
            commands::mdns::discover_cores,
            commands::settings::settings_get,
            commands::settings::settings_set,
            commands::opos::opos_is_registered,
            commands::opos::opos_read,
            commands::opos::opos_write,
            commands::opos::opos_delete,
        ])
        .setup(|app| {
            // Окно создаётся скрытым (visible=false) и показывается фронтендом после первой отрисовки.
            // Страховка: если фронтенд не показал окно за 3 с (ошибка загрузки и т.п.), показываем сами.
            if let Some(window) = app.get_webview_window("main") {
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(3));
                    if !window.is_visible().unwrap_or(true) {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
