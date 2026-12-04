// Sin ventana de consola detrás de la app (solo en la versión final)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        // Una sola ventana: si se abre otra vez, se trae al frente la que ya está abierta.
        // Va primero para que la segunda copia se cierre antes de cargar nada más.
        .plugin(tauri_plugin_single_instance::init(|app, _argumentos, _carpeta| {
            if let Some(ventana) = app.get_webview_window("main") {
                let _ = ventana.unminimize();
                let _ = ventana.show();
                let _ = ventana.set_focus();
            }
        }))
        // Recuerda tamaño, posición y si estaba maximizada
        .plugin(tauri_plugin_window_state::Builder::default().build())
        // Enlaces externos en el navegador / programa del sistema
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("no se pudo abrir Poku Poku");
}
