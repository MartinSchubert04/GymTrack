//! GymTrack para Android: abre la interfaz web en el WebView y le suma los plugins que el
//! WebView no tiene (dialogo para guardar o elegir un archivo, leerlo y escribirlo). Todos los
//! datos siguen en el IndexedDB del WebView.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("no se pudo abrir GymTrack");
}
