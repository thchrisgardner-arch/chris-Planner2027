"use client";

/** Validar una idea de negocio con IA (fase 5 de docs/finanzas/plan-herramientas.md), en la Caja de herramientas */
import { TarjetaHerramientaIA } from "@/components/ia/HerramientaIA";

export function ValidarIdea() {
  return (
    <TarjetaHerramientaIA
      modo="idea"
      className="mb-3"
      titulo="Valida una idea antes de invertir"
      resumen="Centavo te dice qué probar primero, una prueba barata de 2 semanas y las cuentas rápidas."
      descripcion="Con lo que escribas aquí, Centavo arma un plan para probar la idea sin gastar de más."
      campos={[
        { id: "idea", label: "Tu idea", tipo: "largo", placeholder: "Vender almuerzos saludables por suscripción semanal", requerido: true },
        { id: "cliente", label: "Para quién es", tipo: "texto", placeholder: "Oficinas del norte de la ciudad", requerido: true },
        { id: "problema", label: "Qué problema resuelve", tipo: "largo", placeholder: "No tienen tiempo de cocinar y los domicilios son caros" },
        { id: "precio", label: "Precio que piensas cobrar", tipo: "monto" },
        { id: "costo", label: "Lo que te cuesta cada venta", tipo: "monto" },
        { id: "presupuesto", label: "Plata que puedes poner para probar", tipo: "monto" },
        { id: "tiempo", label: "Tiempo que le puedes dedicar", tipo: "texto", placeholder: "Las tardes y los sábados" },
      ]}
    />
  );
}
