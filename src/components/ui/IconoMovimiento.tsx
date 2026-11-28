/**
 * Ícono de un movimiento sin tienda reconocida, con la identidad de la app: recuadro del mismo
 * tamaño y forma que los logos de marca, ícono de línea fino y la paleta de la app
 * (ingresos en verde marca; gastos y transferencias en gris con el ícono en negro).
 * El ícono sale de la descripción («arriendo», «café», «salario»…) y, si no, de la categoría.
 */
import { createElement } from "react";
import {
  ArrowLeftRight,
  Baby,
  Banknote,
  Briefcase,
  Bus,
  CarTaxiFront,
  Coffee,
  CreditCard,
  Dices,
  Droplet,
  Dumbbell,
  Ellipsis,
  Flame,
  Fuel,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  KeyRound,
  Landmark,
  Megaphone,
  Paintbrush,
  PawPrint,
  PenTool,
  PiggyBank,
  Pill,
  Plane,
  Popcorn,
  Repeat,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/utils/cn";

const sinTildes = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Palabras de la descripción → ícono (la primera que coincide gana) */
const POR_PALABRA: [RegExp, LucideIcon][] = [
  [/\b(arriendo|alquiler|renta|administracion)\b/, KeyRound],
  [/\b(salario|sueldo|nomina|quincena|prima)\b/, Briefcase],
  [/\b(cafe|tinto|capuchino)\b/, Coffee],
  [/\b(mercado|supermercado|viveres)\b/, ShoppingBasket],
  [/\b(almuerzo|desayuno|cena|comida|restaurante|corrientazo)\b/, Utensils],
  [/\b(trasteo|mudanza|envio|domicilio)\b/, Truck],
  [/\b(pintura|arreglo|arreglos|reparacion|plomero|remodelacion)\b/, Paintbrush],
  [/\b(publicidad|anuncio|ads|marketing|pauta)\b/, Megaphone],
  [/\b(proyecto|diseno|logo|web|cliente)\b/, PenTool],
  [/\b(gasolina|tanqueo|combustible)\b/, Fuel],
  [/\b(taxi|cabify|indriver)\b/, CarTaxiFront],
  [/\b(bus|transmilenio|metro|pasaje|sitp)\b/, Bus],
  [/\b(luz|energia|electricidad)\b/, Zap],
  [/\b(agua|acueducto)\b/, Droplet],
  [/\b(internet|wifi|fibra)\b/, Wifi],
  [/\b(gas)\b/, Flame],
  [/\b(celular|plan|recarga|telefono)\b/, Smartphone],
  [/\b(medico|medicina|farmacia|drogueria|cita|eps)\b/, Pill],
  [/\b(regalo|cumpleanos|detalle)\b/, Gift],
  [/\b(gym|gimnasio|entreno)\b/, Dumbbell],
  [/\b(ahorro|cdt|inversion)\b/, PiggyBank],
  [/\b(deposito|consignacion|retiro|cajero)\b/, Landmark],
  [/\b(seguro|soat|poliza)\b/, ShieldCheck],
  [/\b(ropa|zapatos|camisa|tenis)\b/, Shirt],
  [/\b(colegio|universidad|curso|matricula|clase)\b/, GraduationCap],
  [/\b(mascota|perro|gato|veterinari[oa])\b/, PawPrint],
  [/\b(viaje|vuelo|hotel|tiquete)\b/, Plane],
  [/\b(bebe|panales|guarderia)\b/, Baby],
  [/\b(peluqueria|barberia|unas|spa)\b/, Sparkles],
];

/** Categoría → ícono */
const POR_CATEGORIA: Record<string, LucideIcon> = {
  // Gastos
  Vivienda: House,
  Servicios: Zap,
  Alimentación: Utensils,
  Transporte: Bus,
  Salud: HeartPulse,
  Gimnasio: Dumbbell,
  Entretenimiento: Popcorn,
  Apuestas: Dices,
  "Compras personales": ShoppingBag,
  Tecnología: Smartphone,
  Suscripciones: Repeat,
  Familia: Users,
  "Ayuda a otras personas": HandHeart,
  Deudas: CreditCard,
  Otros: Ellipsis,
  // Ingresos
  Salario: Briefcase,
  Freelance: PenTool,
  "Diseño y proyectos": PenTool,
  Negocios: Store,
  "Otros ingresos": Banknote,
};

export function iconoDeMovimiento(descripcion: string, categoria: string | null | undefined, tipo: string): LucideIcon {
  if (tipo === "transferencia") return ArrowLeftRight;
  const d = sinTildes(descripcion);
  for (const [re, icono] of POR_PALABRA) if (re.test(d)) return icono;
  return (categoria && POR_CATEGORIA[categoria]) || (tipo === "ingreso" ? Wallet : Ellipsis);
}

export function IconoMovimiento({
  descripcion,
  categoria,
  tipo,
  size = 40,
  className,
}: {
  descripcion: string;
  categoria?: string | null;
  tipo: string;
  size?: number;
  className?: string;
}) {
  const ingreso = tipo === "ingreso";
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-[28%]", ingreso ? "bg-brand text-[#0a0a0a]" : "bg-elev text-fg", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {createElement(iconoDeMovimiento(descripcion, categoria, tipo), { size: Math.round(size * 0.45), strokeWidth: 1.75 })}
    </span>
  );
}
