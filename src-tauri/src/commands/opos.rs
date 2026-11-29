use serde::{Deserialize, Serialize};

#[cfg(windows)]
const OPOS_KEY: &str =
    r"SOFTWARE\WOW6432Node\OLEforRetail\ServiceOPOS\FiscalPrinter\NewCas-F-OPOS";
#[cfg(windows)]
const OPOS_PROGID: &str = "NewCasOPOSLibrary.OPOSNewCas";

#[derive(Serialize, Deserialize, Default)]
pub struct OposConfig {
    #[serde(rename = "serviceUrl")]
    pub service_url: String,
    #[serde(rename = "fmNumber")]
    pub fm_number: String,
    #[serde(rename = "stRate")]
    pub st_rate: String,
    pub charset: String,
}

/// Зарегистрирован ли ProgID OPOS-драйвера в HKCR (определяет видимость вкладки,
/// как Registry.ClassesRoot.OpenSubKey в MainForm_Load). COM не инстанцируется.
#[tauri::command]
pub fn opos_is_registered() -> bool {
    #[cfg(windows)]
    {
        use winreg::enums::*;
        use winreg::RegKey;
        RegKey::predef(HKEY_CLASSES_ROOT)
            .open_subkey(OPOS_PROGID)
            .is_ok()
    }
    #[cfg(not(windows))]
    {
        false
    }
}

/// Чтение HKLM-ключа OPOS Service Object (LoadOPOSSettings). None — ключа нет.
#[tauri::command]
pub fn opos_read() -> Result<Option<OposConfig>, String> {
    #[cfg(windows)]
    {
        use winreg::enums::*;
        use winreg::RegKey;
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        match hklm.open_subkey(OPOS_KEY) {
            Ok(k) => Ok(Some(OposConfig {
                service_url: k.get_value("serviceUrl").unwrap_or_default(),
                fm_number: k.get_value("fmNumber").unwrap_or_default(),
                st_rate: read_any(&k, "stRate"),
                charset: k.get_value("charset").unwrap_or_default(),
            })),
            Err(_) => Ok(None),
        }
    }
    #[cfg(not(windows))]
    {
        Ok(None)
    }
}

/// Запись ключа (btnSetupOPOSDriver_Click). Требует админ-прав (HKLM).
#[tauri::command]
pub fn opos_write(config: OposConfig) -> Result<(), String> {
    #[cfg(windows)]
    {
        use winreg::enums::*;
        use winreg::RegKey;
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let (k, _) = hklm.create_subkey(OPOS_KEY).map_err(|e| e.to_string())?;
        k.set_value("", &OPOS_PROGID).map_err(|e| e.to_string())?;
        k.set_value("serviceUrl", &config.service_url).map_err(|e| e.to_string())?;
        k.set_value("fmNumber", &config.fm_number).map_err(|e| e.to_string())?;
        let rate: u32 = config.st_rate.parse().unwrap_or(0);
        k.set_value("stRate", &rate).map_err(|e| e.to_string())?;
        k.set_value("charset", &config.charset).map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = config;
        Err("OPOS доступен только в Windows".into())
    }
}

/// Удаление ключа (снятие галки «использовать OPOS»).
#[tauri::command]
pub fn opos_delete() -> Result<(), String> {
    #[cfg(windows)]
    {
        use winreg::enums::*;
        use winreg::RegKey;
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let _ = hklm.delete_subkey_all(OPOS_KEY);
        Ok(())
    }
    #[cfg(not(windows))]
    {
        Ok(())
    }
}

#[cfg(windows)]
fn read_any(k: &winreg::RegKey, name: &str) -> String {
    if let Ok(v) = k.get_value::<u32, _>(name) {
        return v.to_string();
    }
    k.get_value::<String, _>(name).unwrap_or_default()
}
