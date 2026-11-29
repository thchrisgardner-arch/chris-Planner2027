/** Perfil del equipo: tiempo en el negocio y edad, en palabras. */

/** Meses completos entre dos fechas ISO */
function mesesEntre(desde: string, hasta: string): number {
  const [a1, m1, d1] = desde.split("-").map(Number);
  const [a2, m2, d2] = hasta.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

/** «Desde hoy», «3 semanas», «5 meses», «1 año», «2 años y 3 meses» */
export function tiempoEnEquipo(fechaIngreso: string | null | undefined, hoy: string): string | null {
  if (!fechaIngreso || fechaIngreso > hoy) return null;
  const meses = mesesEntre(fechaIngreso, hoy);
  if (meses < 1) {
    const dias = Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${fechaIngreso}T12:00:00Z`)) / 864e5);
    if (dias < 1) return "Desde hoy";
    if (dias < 7) return `${dias} ${dias === 1 ? "día" : "días"}`;
    const semanas = Math.floor(dias / 7);
    return `${semanas} ${semanas === 1 ? "semana" : "semanas"}`;
  }
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const txtMeses = `${resto} ${resto === 1 ? "mes" : "meses"}`;
  if (!anios) return txtMeses;
  const txtAnios = `${anios} ${anios === 1 ? "año" : "años"}`;
  return resto ? `${txtAnios} y ${txtMeses}` : txtAnios;
}

/** Edad cumplida a hoy */
export function edad(fechaNacimiento: string | null | undefined, hoy: string): number | null {
  if (!fechaNacimiento || fechaNacimiento > hoy) return null;
  return Math.floor(mesesEntre(fechaNacimiento, hoy) / 12);
}
