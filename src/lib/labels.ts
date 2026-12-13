import { useSyncExternalStore } from "react";
import { lang } from "./i18n.ts";

// Las etiquetas de los datos ("Diseño", "Erasmus en Helsinki") se guardan como las escribió la persona:
// con ellas se buscan coincidencias. En inglés solo se traducen al enseñarlas. El diccionario lo
// rellena el servidor (con Claude) y el navegador lo pide al arrancar.
const EN = new Map<string, string>();
let version = 0;
const subs = new Set<() => void>();

export function setLabels(map: Record<string, string>) {
  let changed = false;
  for (const [es, en] of Object.entries(map)) if (EN.get(es) !== en) { EN.set(es, en); changed = true; }
  if (changed) { version++; subs.forEach((f) => f()); }
}

/** La etiqueta en el idioma activo. Sin traducción todavía, la original. */
export const tl = (label: string) => (lang() === "en" ? EN.get(label) ?? label : label);

/** tl, y vuelve a pintar cuando llegan traducciones nuevas. */
export function useLabels() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version, () => version);
  return tl;
}

const asked = new Set<string>();
/** Pide al servidor el diccionario, traduciendo antes las etiquetas que aún no tenga. Solo en inglés. */
export async function loadLabels(labels: string[] = []) {
  if (lang() !== "en") return;
  const want = [...new Set(labels)].filter((l) => l && !EN.has(l) && !asked.has(l));
  if (labels.length && !want.length) return;
  want.forEach((l) => asked.add(l));
  const r = await fetch("/api/labels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ labels: want }) }).catch(() => null);
  if (r?.ok) setLabels(await r.json());
}
