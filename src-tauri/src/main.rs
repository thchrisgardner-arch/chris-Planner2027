// Sin ventana de consola detrás de la app (solo en la versión final)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, LogicalSize, Manager};
use tauri_plugin_window_state::StateFlags;

/// La bienvenida se ve al menos este tiempo: alcanzan a pasar los 6 personajes (900 ms cada uno, --turno en
/// bienvenida.html). Si la app carga antes, espera; así no parpadea.
const BIENVENIDA_MINIMA: Duration = Duration::from_millis(5500);
/// Tamaño de la bienvenida, pequeña y centrada como la de Adobe (si la pantalla es más pequeña, se achica en la
/// misma proporción; el diseño escala solo)
const BIENVENIDA_ANCHO: f64 = 960.0;
const BIENVENIDA_ALTO: f64 = 640.0;
/// Si la app no avisa que cargó, se muestra igual pasado este tiempo
const BIENVENIDA_MAXIMA: Duration = Duration::from_secs(10);

static APP_VISIBLE: AtomicBool = AtomicBool::new(false);

/// Cierra la bienvenida y muestra la ventana principal. Si ya estaba visible, solo la trae al frente.
fn mostrar_app(app: &AppHandle) {
    let primera_vez = !APP_VISIBLE.swap(true, Ordering::SeqCst);
    if let Some(ventana) = app.get_webview_window("main") {
        let _ = ventana.unminimize();
        let _ = ventana.show();
        let _ = ventana.set_focus();
    }
    if primera_vez {
        if let Some(bienvenida) = app.get_webview_window("bienvenida") {
            let _ = bienvenida.close();
        }
    }
}

fn main() {
    let inicio = Instant::now();

    tauri::Builder::default()
        // Una sola ventana: si se abre otra vez, se trae al frente la que ya está abierta.
        // Va primero para que la segunda copia se cierre antes de cargar nada más.
        .plugin(tauri_plugin_single_instance::init(|app, _argumentos, _carpeta| {
            mostrar_app(app);
        }))
        // Recuerda tamaño, posición y si estaba maximizada. No la visibilidad (la ventana arranca oculta
        // detrás de la bienvenida) ni nada de la bienvenida.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::all() & !StateFlags::VISIBLE)
                .with_denylist(&["bienvenida"])
                .build(),
        )
        // Enlaces externos en el navegador / programa del sistema
        .plugin(tauri_plugin_opener::init())
        // Cuando la app terminó de cargar, se cambia la bienvenida por la ventana principal
        .on_page_load(move |webview, carga| {
            if webview.label() != "main" || carga.event() != PageLoadEvent::Finished || APP_VISIBLE.load(Ordering::SeqCst) {
                return;
            }
            let app = webview.app_handle().clone();
            thread::spawn(move || {
                thread::sleep(BIENVENIDA_MINIMA.saturating_sub(inicio.elapsed()));
                mostrar_app(&app);
            });
        })
        .setup(|app| {
            // La bienvenida mide 960 × 640; si no cabe en la pantalla, se reduce sin deformarse
            if let Some(bienvenida) = app.get_webview_window("bienvenida") {
                if let Ok(Some(pantalla)) = bienvenida.current_monitor() {
                    let area = pantalla.size().to_logical::<f64>(pantalla.scale_factor());
                    let factor = (area.width * 0.94 / BIENVENIDA_ANCHO).min(area.height * 0.9 / BIENVENIDA_ALTO).min(1.0);
                    if factor < 1.0 {
                        let _ = bienvenida.set_size(LogicalSize::new(BIENVENIDA_ANCHO * factor, BIENVENIDA_ALTO * factor));
                    }
                }
                let _ = bienvenida.center();
                let _ = bienvenida.show();
            }
            let app = app.handle().clone();
            thread::spawn(move || {
                thread::sleep(BIENVENIDA_MAXIMA);
                if !APP_VISIBLE.load(Ordering::SeqCst) {
                    mostrar_app(&app);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("no se pudo abrir Poku Poku");
}
