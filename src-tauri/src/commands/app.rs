/// Аргументы командной строки (ConnectForm: `connect <url>`).
#[tauri::command]
pub fn cli_args() -> Vec<String> {
    std::env::args().collect()
}

const BUNDLED_PROFILES: &str = include_str!("../../resources/networkProfiles.KG.json");

/// MainForm(): networkProfiles.KG.json из каталога приложения; при ошибке — встроенная копия.
#[tauri::command]
pub fn read_network_profiles() -> String {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.join("networkProfiles.KG.json")))
        .and_then(|p| std::fs::read_to_string(p).ok())
        .unwrap_or_else(|| BUNDLED_PROFILES.to_string())
}
