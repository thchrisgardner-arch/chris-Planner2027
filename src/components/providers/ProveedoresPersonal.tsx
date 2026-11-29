"use client";

import { DataProvider } from "@/lib/store/DataProvider";
import { FormsProvider } from "./FormsProvider";

/** Datos y formularios del espacio Personal (localStorage). Solo se montan en sus rutas. */
export function ProveedoresPersonal({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <FormsProvider>{children}</FormsProvider>
    </DataProvider>
  );
}
