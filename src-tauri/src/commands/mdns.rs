use mdns_sd::{ServiceDaemon, ServiceEvent};
use serde::Serialize;
use std::time::Duration;

#[derive(Serialize)]
pub struct DiscoveredCore {
    pub url: String,
    pub name: String,
}

/// Ищет сервисы FiscalCore_* по _http._tcp в локальной сети (аналог ConnectForm mDNS).
#[tauri::command]
pub async fn discover_cores() -> Result<Vec<DiscoveredCore>, String> {
    let daemon = ServiceDaemon::new().map_err(|e| e.to_string())?;
    let receiver = daemon
        .browse("_http._tcp.local.")
        .map_err(|e| e.to_string())?;

    let mut out: Vec<DiscoveredCore> = Vec::new();
    let deadline = std::time::Instant::now() + Duration::from_millis(2500);

    while std::time::Instant::now() < deadline {
        match receiver.recv_timeout(Duration::from_millis(400)) {
            Ok(ServiceEvent::ServiceResolved(info)) => {
                let full = info.get_fullname();
                let label = full.split('.').next().unwrap_or("");
                if !label.starts_with("FiscalCore_") {
                    continue;
                }
                let port = info.get_port();
                if let Some(addr) = info.get_addresses().iter().find(|a| a.is_ipv4()) {
                    let url = format!("http://{}:{}", addr, port);
                    if !out.iter().any(|c| c.url == url) {
                        let name = label.trim_start_matches("FiscalCore_").to_string();
                        out.push(DiscoveredCore { url, name });
                    }
                }
            }
            Ok(_) => {}
            Err(_) => {}
        }
    }
    let _ = daemon.shutdown();
    Ok(out)
}
