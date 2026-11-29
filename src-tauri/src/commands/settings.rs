//! Настройки приложения (RegistryHelper оригинала).
//! Windows: HKCU\SOFTWARE\FiscalConfigurationApp, как в оригинале.
//! Остальные ОС (разработка на macOS/Linux): settings.json в папке конфигурации приложения.

#[cfg(windows)]
const APP_KEY: &str = r"SOFTWARE\FiscalConfigurationApp";

#[cfg(not(windows))]
fn settings_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("settings.json"))
}

#[cfg(not(windows))]
fn read_all(app: &tauri::AppHandle) -> serde_json::Map<String, serde_json::Value> {
    settings_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

#[tauri::command]
pub fn settings_get(app: tauri::AppHandle, key: String, fallback: Option<String>) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        let _ = app;
        use winreg::enums::*;
        use winreg::RegKey;
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(sub) = hkcu.open_subkey(APP_KEY) {
            if let Ok(v) = sub.get_value::<String, _>(&key) {
                return Ok(Some(v));
            }
        }
        Ok(fallback)
    }
    #[cfg(not(windows))]
    {
        Ok(read_all(&app).get(&key).and_then(|v| v.as_str().map(String::from)).or(fallback))
    }
}

#[tauri::command]
pub fn settings_set(app: tauri::AppHandle, key: String, value: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        let _ = app;
        use winreg::enums::*;
        use winreg::RegKey;
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (sub, _) = hkcu.create_subkey(APP_KEY).map_err(|e| e.to_string())?;
        sub.set_value(&key, &value).map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let mut all = read_all(&app);
        all.insert(key, serde_json::Value::String(value));
        let text = serde_json::to_string_pretty(&all).map_err(|e| e.to_string())?;
        std::fs::write(settings_path(&app)?, text).map_err(|e| e.to_string())
    }
}
