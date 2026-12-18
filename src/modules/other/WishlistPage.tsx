"use client";

import { ImagenGuardada } from "@/components/ui/ImagenGuardada";
import { enPesos, enPesosOInfinito, equivalente, formatoPrecio } from "@/lib/monedas";
import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Gift, ImageOff, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { almacenPreciosWishlist, cambioPrecio, debeRevisar, MAX_POR_VISITA, precioNuevo } from "@/lib/wishlist/preciosAuto";
import { rutaApi } from "@/lib/nativo/api";
import type { WishlistItem } from "@/types/db";
import { AsistenteModulo, useVacioAsistente } from "@/modules/asistentes/Presencia";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { Badge, EmptyCard, EmptyState, Progress } from "@/components/ui/misc";
import { RowActions, useDeleteRecord } from "@/components/ui/RowActions";
import { useForms } from "@/components/providers/FormsProvider";
import { useData } from "@/lib/store/DataProvider";
import { useToday } from "@/hooks/useToday";
import type { WishStatus } from "@/types/db";
import { fechaLocal, formatShortDate, relativeDay } from "@/utils/dates";
import { ahorroPorDeseo } from "./wishlistAhorro";
import { formatCOP, formatKpiCOP, pct, sum } from "@/utils/money";
import { priorityLabel } from "@/modules/projects/constants";
import { cn } from "@/utils/cn";
import { StoreLogo } from "@/components/ui/StoreLogo";
import { BotonFiltros, CampoFiltro, PildorasFiltro, type FiltroActivo } from "@/components/ui/FiltrosMovil";
import { STORES, findStore } from "./stores";
import { WISH_CATEGORIES, WISH_CLASSIFICATIONS, WISH_STATUSES, wishStatusLabel, wishStatusTone } from "./constants";

/** Al abrir la Wishlist, vuelve a leer el precio de los deseos pendientes con enlace (una vez al día cada uno) */
function useActualizarPrecios(items: WishlistItem[], listo: boolean) {
  const { update } = useData();
  const hecho = useRef(false);
  useEffect(() => {
    if (!listo || hecho.current) return;
    hecho.current = true;
    const ahora = new Date();
    const registros = almacenPreciosWishlist.leer().items;
    const cola = items.filter((w) => debeRevisar(w, registros[w.id], ahora)).slice(0, MAX_POR_VISITA);
    if (!cola.length) return;
    let vivo = true;
    (async () => {
      for (const w of cola) {
        if (!vivo) return;
        try {
          const r = await fetch(rutaApi(`/api/producto?url=${encodeURIComponent(w.link!)}`));
          const json = (await r.json()) as { price?: number | null; currency?: string | null; error?: string };
          const revisado = new Date().toISOString();
          const nuevo = r.ok && !json.error ? precioNuevo(w, { price: json.price ?? null, currency: json.currency ?? null }) : null;
          if (nuevo !== null) await update("wishlist_items", w.id, { price: nuevo });
          almacenPreciosWishlist.cambiar((d) => ({
            ...d,
            items: { ...d.items, [w.id]: nuevo !== null ? { revisado, anterior: w.price, cambio: revisado } : { ...d.items[w.id], revisado } },
          }));
        } catch {
          /* sin conexión o la tienda no respondió: se intenta en la próxima visita */
        }
      }
    })();
    return () => {
      vivo = false;
    };
  }, [items, listo, update]);
}

export function WishlistPage() {
  const { db, status: estadoDatos } = useData();
  useActualizarPrecios(db.wishlist_items, estadoDatos === "ready");
  const precios = almacenPreciosWishlist.useValor().items;
  // Si varios deseos comparten meta, el ahorro se reparte (antes cada uno mostraba el total)
  const ahorros = useMemo(() => ahorroPorDeseo(db.wishlist_items, db.savings_goals), [db.wishlist_items, db.savings_goals]);
  const open = useForms();

  const vacio = useVacioAsistente("antojo");
  const del = useDeleteRecord();
  const today = useToday();
  const [status, setStatus] = useState<"" | "activos" | WishStatus>("activos");
  const [category, setCategory] = useState("");
  const [store, setStore] = useState("");

  const items = useMemo(
    () =>
      db.wishlist_items
        .filter(
          (w) =>
            (status === "" || (status === "activos" ? w.status !== "comprado" && w.status !== "descartado" : w.status === status)) &&
            (!category || w.category === category) &&
            (!store || (store === "ninguna" ? !findStore(w.store) : w.store === store)),
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [db.wishlist_items, status, category, store],
  );
  const activeTotal = sum(db.wishlist_items.filter((w) => w.status !== "comprado" && w.status !== "descartado").map((w) => enPesos(w) ?? 0));
  const bought = db.wishlist_items.filter((w) => w.status === "comprado").length;

  const selEstado = (clase?: string) => (
    <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Estado" className={clase}>
      <option value="activos">Pendientes</option>
      <option value="">Todos</option>
      {WISH_STATUSES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </Select>
  );
  const selCategoria = (clase?: string) => (
    <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Categoría" className={clase}>
      <option value="">Todas las categorías</option>
      {WISH_CATEGORIES.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </Select>
  );
  const selTienda = (clase?: string) => (
    <Select value={store} onChange={(e) => setStore(e.target.value)} aria-label="Tienda" className={clase}>
      <option value="">Todas las tiendas</option>
      {STORES.filter((s) => db.wishlist_items.some((w) => w.store === s.id)).map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
      <option value="ninguna">Sin tienda</option>
    </Select>
  );

  const activos: FiltroActivo[] = [
    ...(status !== "activos" ? [{ label: status ? wishStatusLabel(status) : "Todos los estados", quitar: () => setStatus("activos") }] : []),
    ...(category ? [{ label: category, quitar: () => setCategory("") }] : []),
    ...(store ? [{ label: store === "ninguna" ? "Sin tienda" : findStore(store)?.name ?? store, quitar: () => setStore("") }] : []),
  ];

  return (
    <>
      <PageHeader title="Wishlist" subtitle="Tu biblioteca de compras y deseos." asistente={<AsistenteModulo id="antojo" oculto={db.wishlist_items.length === 0} />}>
        <Button variant="primary" className="max-md:hidden" onClick={() => open({ kind: "wish" })}>
          <Plus size={18} /> Agregar deseo
        </Button>
      </PageHeader>

      {db.wishlist_items.length === 0 ? (
        <EmptyCard
          ghost="cards"
          title={vacio.frase}
          aside={vacio.aside}
          description="Guarda productos, viajes o experiencias con su precio y asócialos a una meta de ahorro."
          action={
            <Button variant="secondary" className="bg-bg" onClick={() => open({ kind: "wish" })}>
              <Plus size={18} /> Agregar deseo
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Card className="flex min-h-[120px] flex-col p-5 sm:p-5">
              <h2 className="text-[14px]">Valor de lo pendiente</h2>
              <p className={cn("figure mt-auto pt-4 text-[38px]", activeTotal === 0 && "text-dim")} title={formatCOP(activeTotal)}>
                {formatKpiCOP(activeTotal)}
              </p>
            </Card>
            <Card className="flex min-h-[120px] flex-col p-5 sm:p-5">
              <h2 className="text-[14px]">Comprados</h2>
              <p className={cn("figure mt-auto pt-4 text-[38px]", bought === 0 && "text-dim")}>{bought}</p>
            </Card>
            {selEstado("hidden md:flex md:h-auto md:min-h-[120px] md:items-start md:rounded-[24px] md:bg-card md:p-5 md:text-[14px] md:font-bold md:hover:bg-elev")}
            {selCategoria("hidden md:flex md:h-auto md:min-h-[120px] md:items-start md:rounded-[24px] md:bg-card md:p-5 md:text-[14px] md:font-bold md:hover:bg-elev")}
            {selTienda("hidden md:flex md:h-auto md:min-h-[120px] md:items-start md:rounded-[24px] md:bg-card md:p-5 md:text-[14px] md:font-bold md:hover:bg-elev")}
            {/* Celular: un botón «Filtros» con hoja desde abajo y, al lado, lo que está filtrado */}
            <div className="col-span-2 flex flex-wrap items-center gap-2 md:hidden">
              <BotonFiltros activos={activos} resultados={`${items.length} ${items.length === 1 ? "deseo" : "deseos"}`}>
                <CampoFiltro label="Estado">{selEstado()}</CampoFiltro>
                <CampoFiltro label="Categoría">{selCategoria()}</CampoFiltro>
                <CampoFiltro label="Tienda">{selTienda()}</CampoFiltro>
              </BotonFiltros>
              <PildorasFiltro activos={activos} />
            </div>
          </div>
          {items.length === 0 ? (
            <EmptyState compact icon={<Gift size={20} />} title="Nada con estos filtros" />
          ) : (
            // Celular: dos columnas con la tarjeta compacta (los demás productos siguen hacia abajo)
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
              {items.map((w) => {
                const goal = db.savings_goals.find((g) => g.id === w.savings_goal_id);
                const saved = goal ? ahorros.get(w.id) ?? 0 : 0;
                const shop = findStore(w.store);
                const acciones = (clase: string) => (
                  <div className={clase}>
                    <RowActions label={w.name} onEdit={() => open({ kind: "wish", record: w })} onDelete={() => del("wishlist_items", w.id, `¿Eliminar ${w.name}?`)} />
                  </div>
                );
                return (
                  <Card key={w.id} className="flex min-w-0 flex-col overflow-hidden p-0 sm:p-0">
                    <div className="relative aspect-[4/3] bg-elev">
                      {w.image_url ? (
                        <ImagenGuardada src={w.image_url} alt={w.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full place-items-center text-dim">
                          <ImageOff size={26} />
                        </div>
                      )}
                      <Badge tone={wishStatusTone(w.status)} className="absolute left-2 top-2 max-w-[calc(100%-3rem)] truncate bg-card/90 backdrop-blur max-sm:text-[10.5px] sm:left-3 sm:top-3">
                        {wishStatusLabel(w.status)}
                      </Badge>
                      {shop ? <StoreLogo store={shop} size={40} className="absolute right-2 top-2 max-sm:!h-7 max-sm:!w-7 max-sm:!p-1 sm:right-3 sm:top-3" /> : null}
                    </div>
                    <div className="flex flex-1 flex-col p-3 sm:p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-[14px] font-medium leading-snug sm:line-clamp-none sm:truncate sm:text-[16px]">{w.name}</p>
                          <p className="truncate text-[11.5px] text-muted sm:whitespace-normal sm:text-[12px]">
                            {w.category}
                            <span className="max-sm:hidden">
                              {" "}
                              · {WISH_CLASSIFICATIONS.find((c) => c.value === w.classification)?.label} · Prioridad {priorityLabel(w.priority).toLowerCase()}
                            </span>
                          </p>
                        </div>
                        {acciones("max-sm:hidden")}
                      </div>
                      <p className="num mt-2 text-[17px] font-medium sm:mt-3 sm:text-[22px]">{formatoPrecio(w)}</p>
                      {equivalente(w) ? <p className="num text-[12.5px] text-muted">{equivalente(w)}</p> : null}
                      {(() => {
                        const c = cambioPrecio(w, precios[w.id]);
                        if (!c) return null;
                        return (
                          <p className={cn("mt-1 inline-flex items-center gap-1 text-[12px] font-medium", c.bajo ? "text-brand-soft" : "text-muted")} title={`Antes: ${formatoPrecio({ ...w, price: c.anterior })}`}>
                            {c.bajo ? <TrendingDown size={14} aria-hidden /> : <TrendingUp size={14} aria-hidden />}
                            {c.bajo ? "Bajó" : "Subió"} {formatoPrecio({ ...w, price: c.diferencia })}
                          </p>
                        );
                      })()}
                      {goal ? (
                        <div className="mt-3">
                          <Progress value={pct(saved, enPesosOInfinito(w))} label={`Ahorro para ${w.name}`} />
                          <p className="mt-1.5 text-[11.5px] text-dim">
                            {Math.round(pct(saved, enPesosOInfinito(w)))} % · meta «{goal.name}»
                          </p>
                        </div>
                      ) : null}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[11.5px] text-dim sm:pt-4">
                        <span className="max-sm:hidden">
                          Agregado {formatShortDate(fechaLocal(w.created_at))}
                          {w.desired_date ? ` · Compra ${relativeDay(w.desired_date, today).toLowerCase()}` : ""}
                        </span>
                        {w.link ? (
                          <a href={w.link} target="_blank" rel="noopener noreferrer" className="flex min-w-0 shrink-0 items-center gap-1 text-info hover:underline max-sm:shrink">
                            <span className="truncate">
                              {shop ? (
                                <>
                                  <span className="max-sm:hidden">Ver en </span>
                                  {shop.name}
                                </>
                              ) : (
                                "Ver"
                              )}
                            </span>{" "}
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        ) : (
                          <span className="sm:hidden" />
                        )}
                        {acciones("-mr-1.5 sm:hidden")}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
