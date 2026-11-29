"use client";

import { LucideProvider } from "lucide-react";
import { FeedbackProvider } from "./FeedbackProvider";
import { ThemeWatcher } from "@/lib/theme";

/**
 * Proveedores comunes a TODA la app (los dos espacios): íconos, tema y avisos.
 * Los datos NO van aquí: Personal monta su DataProvider en (app)/layout y en /login;
 * Negocio monta el suyo en /negocio/layout. Así ningún espacio carga los datos del otro.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    // Íconos: trazo fino y minimalista en toda la app; el color lo hereda del texto (negro por defecto)
    <LucideProvider strokeWidth={1.5}>
      <ThemeWatcher />
      <FeedbackProvider>{children}</FeedbackProvider>
    </LucideProvider>
  );
}
