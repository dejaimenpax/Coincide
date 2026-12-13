import fs from "node:fs";
import { Router } from "express";
import { setLabels } from "../src/lib/labels.ts";
import { claudeEnabled, translateLabels } from "./claude.ts";

// Diccionario español → inglés de las etiquetas de los datos. Se guarda en disco: cada etiqueta se traduce una vez.
const FILE = new URL("./data/labels-en.json", import.meta.url);
const map: Record<string, string> = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
setLabels(map);

let queue: Promise<void> = Promise.resolve();
/** Traduce las que falten, de 150 en 150. Una tanda tras otra, para no traducir dos veces lo mismo. */
export function translate(labels: string[]) {
  queue = queue.then(async () => {
    const missing = [...new Set(labels)].filter((l) => typeof l === "string" && l.trim() && !(l in map)).slice(0, 2000);
    if (!missing.length || !claudeEnabled()) return;
    for (let i = 0; i < missing.length; i += 150) {
      const part = missing.slice(i, i + 150);
      const out = await translateLabels(part);
      for (const l of part) map[l] = out[l] ?? l; // sin respuesta: se queda como está y no se vuelve a pedir
    }
    fs.writeFileSync(FILE, JSON.stringify(map, null, 1));
    setLabels(map);
  }).catch((e) => console.error("labels:", e));
  return queue;
}

/** Todas las etiquetas de unos datos: los campos label, area y city, a cualquier profundidad. */
export function collect(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => collect(x, out));
  else if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v)) {
      if ((k === "label" || k === "area" || k === "city") && typeof x === "string") out.add(x);
      else collect(x, out);
    }
  return out;
}

export function labelRoutes() {
  const r = Router();
  r.post("/labels", async (req, res) => {
    const labels: unknown = req.body?.labels;
    if (Array.isArray(labels)) await translate(labels.filter((l): l is string => typeof l === "string").slice(0, 300).map((l) => l.slice(0, 120)));
    res.json(map);
  });
  return r;
}
