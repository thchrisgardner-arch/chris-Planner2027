/**
 * Preferencia de espacio de ESTE dispositivo: Personal o Mi negocio.
 * No guarda datos de ningún espacio, solo la elección (clave `poku:espacio`, aparte de `lifeos:*`).
 *
 *  - recordar      «Recordar mi elección» en «¿Dónde trabajas hoy?»
 *  - ultimo        último espacio elegido
 *  - soloNegocio   el dispositivo quedó solo para el negocio (empleado invitado en un dispositivo
 *                  sin datos personales). Personal no se muestra ni por URL.
 *  - tieneNegocio  la persona tiene al menos un negocio (para mostrar la pantalla de inicio)
 */
export type Espacio = "personal" | "negocio";

export interface PreferenciaEspacio {
  version: 1;
  recordar: boolean;
  ultimo: Espacio | null;
  soloNegocio: boolean;
  tieneNegocio: boolean;
}

export const CLAVE_ESPACIO = "poku:espacio";
/** Elección hecha en esta pestaña (para no volver a preguntar mientras siga abierta) */
const CLAVE_SESION = "poku:espacio-sesion";

const VACIA: PreferenciaEspacio = { version: 1, recordar: false, ultimo: null, soloNegocio: false, tieneNegocio: false };

export function leerEspacio(): PreferenciaEspacio {
  if (typeof window === "undefined") return VACIA;
  try {
    const crudo = JSON.parse(window.localStorage.getItem(CLAVE_ESPACIO) ?? "null") as Partial<PreferenciaEspacio> | null;
    if (!crudo || typeof crudo !== "object") return VACIA;
    return {
      version: 1,
      recordar: crudo.recordar === true,
      ultimo: crudo.ultimo === "personal" || crudo.ultimo === "negocio" ? crudo.ultimo : null,
      soloNegocio: crudo.soloNegocio === true,
      tieneNegocio: crudo.tieneNegocio === true,
    };
  } catch {
    return VACIA;
  }
}

export function guardarEspacio(cambio: Partial<PreferenciaEspacio>): PreferenciaEspacio {
  const nueva = { ...leerEspacio(), ...cambio, version: 1 as const };
  try {
    window.localStorage.setItem(CLAVE_ESPACIO, JSON.stringify(nueva));
  } catch {
    /* sin almacenamiento: la elección dura lo que dure la pestaña */
  }
  return nueva;
}

/** Elegir un espacio desde la pantalla de inicio (o «Cambiar de espacio») */
export function elegirEspacio(espacio: Espacio, recordar: boolean) {
  guardarEspacio({ ultimo: espacio, recordar });
  try {
    window.sessionStorage.setItem(CLAVE_SESION, espacio);
  } catch {
    /* nada */
  }
}

export function eleccionDeEstaPestana(): Espacio | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.sessionStorage.getItem(CLAVE_SESION);
    return v === "personal" || v === "negocio" ? v : null;
  } catch {
    return null;
  }
}

/** «Cambiar de espacio»: olvida la elección recordada para volver a preguntar */
export function olvidarEleccion() {
  guardarEspacio({ recordar: false });
  try {
    window.sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    /* nada */
  }
}

/** ¿Este dispositivo ya tiene datos personales? (cualquier clave lifeos:* que no sea de interfaz) */
export function tieneDatosPersonales(): boolean {
  if (typeof window === "undefined") return false;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) ?? "";
      if (k.startsWith("lifeos:") && !k.startsWith("lifeos:ui:")) return true;
    }
  } catch {
    /* sin acceso: se asume que no */
  }
  return false;
}

/**
 * A dónde debe ir alguien que abre el espacio Personal.
 *  - "negocio"  dispositivo solo para el negocio, o pidió ?espacio=negocio
 *  - "elegir"   tiene negocio y no recordó su elección (ni eligió en esta pestaña)
 *  - null       quedarse en Personal
 */
export function destinoAlAbrirPersonal(pref: PreferenciaEspacio, pestana: Espacio | null, pideNegocio: boolean): "negocio" | "elegir" | null {
  if (pref.soloNegocio || pideNegocio) return "negocio";
  if (pestana) return pestana === "negocio" ? "negocio" : null;
  if (!pref.tieneNegocio) return null;
  if (pref.recordar) return pref.ultimo === "negocio" ? "negocio" : null;
  return "elegir";
}

/**
 * Al aceptar una invitación (rol distinto de dueño): si el dispositivo no tiene datos personales,
 * queda solo para el negocio. Si ya los tiene, conserva Personal y usa el selector (decisión P1 = a).
 */
export function alAceptarInvitacion(datosPersonales: boolean): Partial<PreferenciaEspacio> {
  return datosPersonales
    ? { tieneNegocio: true, ultimo: "negocio" }
    : { tieneNegocio: true, ultimo: "negocio", soloNegocio: true, recordar: true };
}
