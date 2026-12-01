use base64::{engine::general_purpose::STANDARD, Engine};
use std::io::{Read, Seek, SeekFrom};

/// Размер файла или None, если файла нет (File.Exists + FileStream.Length).
#[tauri::command]
pub fn file_size(path: String) -> Option<u64> {
    std::fs::metadata(&path).ok().filter(|m| m.is_file()).map(|m| m.len())
}

/// Фрагмент файла в base64; len = 0 — весь файл с позиции pos.
#[tauri::command]
pub fn read_file_chunk(path: String, pos: u64, len: u64) -> Result<String, String> {
    let mut f = std::fs::File::open(&path).map_err(|e| e.to_string())?;
    f.seek(SeekFrom::Start(pos)).map_err(|e| e.to_string())?;
    let mut buf = Vec::new();
    let read_result = if len == 0 {
        f.read_to_end(&mut buf)
    } else {
        f.take(len).read_to_end(&mut buf)
    };
    read_result.map_err(|e| e.to_string())?;
    Ok(STANDARD.encode(buf))
}

/// Запись файла, выбранного пользователем в диалоге сохранения.
#[tauri::command]
pub fn write_file_base64(path: String, data: String) -> Result<(), String> {
    let bytes = STANDARD.decode(data).map_err(|e| e.to_string())?;
    std::fs::write(&path, bytes).map_err(|e| e.to_string())
}
