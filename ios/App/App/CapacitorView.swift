import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PokuViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Usa el router de la exportación estática de Next en lugar del de una SPA.
class PokuViewController: CAPBridgeViewController {
    override func router() -> Router {
        PokuRouter()
    }
}

/// La app es una exportación estática de Next (trailingSlash): cada ruta tiene su propio `ruta/index.html`.
/// El router de Capacitor sirve el index.html de la raíz para toda ruta sin extensión, así que al recargar
/// en /salud/ se vería el inicio. Este sirve el index.html de la ruta si existe y, si no, el de la raíz.
struct PokuRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        let url = URL(fileURLWithPath: path)
        guard url.pathExtension.isEmpty else {
            return basePath + path
        }
        let limpia = path.hasSuffix("/") ? String(path.dropLast()) : path
        if !limpia.isEmpty {
            let pagina = basePath + limpia + "/index.html"
            if FileManager.default.fileExists(atPath: pagina) {
                return pagina
            }
        }
        return basePath + "/index.html"
    }
}
