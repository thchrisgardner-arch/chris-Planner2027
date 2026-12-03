"use client";

/**
 * Primer arranque de la app nativa (iPhone/Mac), antes de la bienvenida: «¿Ya usabas Poku Poku?». Importa el
 * respaldo .json de la web (Configuración → Datos → Exportar respaldo) o sigue de cero. Se pregunta una sola vez.
 */
import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/providers/FeedbackProvider";
import { useData } from "@/lib/store/DataProvider";
import { markOnboardingDone } from "@/lib/onboarding";
import { aplicarRespaldo, leerRespaldo } from "./respaldo";
import { CLAVE_PREGUNTA_RESPALDO } from "./pregunta";

export function PreguntaRespaldo({ onDone }: { onDone: () => void }) {
  const { importAll } = useData();
  const { toast } = useFeedback();
  const archivo = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);

  const terminar = (respuesta: "importado" | "de-cero") => {
    localStorage.setItem(CLAVE_PREGUNTA_RESPALDO, respuesta);
    onDone();
  };

  const importar = async (file: File) => {
    const lectura = leerRespaldo(await file.text());
    if (!lectura.ok) {
      toast(lectura.error, "error");
      return;
    }
    setImportando(true);
    try {
      await aplicarRespaldo(lectura.respaldo, importAll);
      markOnboardingDone();
      localStorage.setItem(CLAVE_PREGUNTA_RESPALDO, "importado");
      toast(`Respaldo del ${lectura.fecha} importado: ${lectura.registros} registros.`);
      // Recarga para que todas las partes lean lo importado
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      toast(e instanceof Error ? e.message : "No se pudo importar el respaldo.", "error");
      setImportando(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => terminar("de-cero")}
      title="¿Ya usabas Poku Poku?"
      description="Importa tu respaldo y sigue donde ibas."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => terminar("de-cero")} disabled={importando}>
            Empezar de cero
          </Button>
          <Button variant="primary" onClick={() => archivo.current?.click()} disabled={importando}>
            <Upload size={18} /> {importando ? "Importando…" : "Importar respaldo"}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-muted">
        En la web o en otro equipo, entra a <span className="font-medium text-fg">Configuración → Datos → Exportar respaldo</span> y guarda el archivo .json en
        Archivos o iCloud Drive. Luego elígelo aquí: tus registros, progreso, notas y notas de voz quedan en este dispositivo.
      </p>
      <input
        ref={archivo}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(ev) => {
          const f = ev.target.files?.[0];
          ev.target.value = "";
          if (f) void importar(f);
        }}
      />
    </Modal>
  );
}
