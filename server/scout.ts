import { Router } from "express";
import fs from "node:fs";
import { editSearch, pickForEvent } from "./claude.ts";

export interface Person { id: string; name: string; photo: string; area: string; city: string; events: { label: string; year: number }[] }
export interface Criteria { events: string[]; areas: string[]; onlyAreas: string[]; noAreas: string[]; onlyCities: string[]; noCities: string[]; removed: string[] }
export const EMPTY: Criteria = { events: [], areas: [], onlyAreas: [], noAreas: [], onlyCities: [], noCities: [], removed: [] };

// Sin Claude: palabras de la descripción -> eventos y sectores de ese estilo.
const RULES: [RegExp, Partial<Criteria>][] = [
  [/hack|program|desarroll|develop|software|\bia\b|\bai\b|inteligencia|intelligence|agentes|agents|datos|data|tech|tecnolog/i, { events: ["HackUPC", "JOTB Málaga", "Codemotion Madrid"], areas: ["Technology"] }],
  [/startup|emprend|entrepreneur|inversi|invest|fundador|founder|negocio|business/i, { events: ["South Summit", "4YFN", "Web Summit Lisbon"], areas: ["Finance and insurance"] }],
  [/m[oó]vil|mobile|telco|conectividad|connectivity/i, { events: ["Mobile World Congress", "4YFN"], areas: ["Technology"] }],
  [/producto|product|dise[ñn]o|design/i, { events: ["Product Fest", "Web Summit Lisbon"], areas: ["Culture, media and design"] }],
  [/correr|running|deporte|sport|marat/i, { events: ["Madrid Marathon", "Valencia Marathon"], areas: [] }],
  [/m[uú]sica|music|festival|concierto|concert/i, { events: ["Primavera Sound"], areas: ["Culture, media and design"] }],
];

export function ruleCriteria(text: string): Pick<Criteria, "events" | "areas"> {
  const hit = RULES.filter(([re]) => re.test(text)).map(([, c]) => c);
  return { events: [...new Set(hit.flatMap((c) => c.events ?? []))], areas: [...new Set(hit.flatMap((c) => c.areas ?? []))] };
}

/** Cada evento en común vale 2 y el sector preferido 3. Sin ningún evento en común, no sale. */
export function rank(pool: Person[], c: Criteria) {
  const wanted = new Set(c.events);
  return pool
    .filter((p) => !c.removed.includes(p.id) && !c.noAreas.includes(p.area) && !c.noCities.includes(p.city)
      && (!c.onlyAreas.length || c.onlyAreas.includes(p.area)) && (!c.onlyCities.length || c.onlyCities.includes(p.city)))
    .map((p) => {
      const hits = p.events.filter((e) => wanted.has(e.label));
      return { ...p, hits, score: hits.length * 2 + (c.areas.includes(p.area) ? 3 : 0) };
    }).filter((p) => p.hits.length).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Sin Claude: "quita / sin X" excluye, "solo X" filtra y lo demás añade. */
export function ruleEdit(message: string, c: Criteria, lists: { events: string[]; areas: string[]; cities: string[] }, shown: Person[]): Criteria {
  const m = norm(message);
  const found = (list: string[]) => list.filter((x) => m.includes(norm(x).split(/[ ,]/)[0]));
  const events = found(lists.events), areas = found(lists.areas), cities = found(lists.cities);
  const add = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  if (/\b(quita|quitame|sin|fuera|no|remove|without|exclude|drop)\b/.test(m)) {
    const people = shown.filter((p) => m.includes(norm(p.name))).map((p) => p.id);
    return { ...c, events: c.events.filter((e) => !events.includes(e)), noAreas: add(c.noAreas, areas), noCities: add(c.noCities, cities), removed: add(c.removed, people) };
  }
  if (/\b(solo|only)\b/.test(m)) return { ...c, events: events.length ? events : c.events, onlyAreas: areas, onlyCities: cities };
  return { ...c, events: add(c.events, events), areas: add(c.areas, areas) };
}

// shortcut: sin login de organizador y enseña nombre y foto sin permiso de la persona; vale con datos inventados.
// Con gente real hace falta consentimiento de cada perfil y cuenta de organizador.
export function scoutRoutes() {
  const TOP = 10; // los que el organizador puede invitar de un vistazo
  const r = Router();
  const first = new Map<string, { criteria: Criteria; via: string }>(); // no pagar a Claude cada vez que se abre la pestaña

  r.post("/:code/scout", async (req, res) => {
    const all = JSON.parse(fs.readFileSync(new URL("./data/pool.json", import.meta.url), "utf8")) as Person[];
    const uniq = (l: string[]) => [...new Set(l)].sort();
    const lists = { events: uniq(all.flatMap((p) => p.events.map((e) => e.label))), areas: uniq(all.map((p) => p.area)), cities: uniq(all.map((p) => p.city)) };
    const description = String(req.body?.description ?? "").trim().slice(0, 1000);
    const message = String(req.body?.message ?? "").trim().slice(0, 500);
    // Solo se aceptan valores que existen en la base, vengan del navegador o de Claude.
    const clean = (x: Partial<Criteria> | undefined): Criteria => {
      const pick = (v: unknown, ok: string[]) => (Array.isArray(v) ? v.filter((s) => ok.includes(s)) : []);
      return {
        events: pick(x?.events, lists.events), areas: pick(x?.areas, lists.areas),
        onlyAreas: pick(x?.onlyAreas, lists.areas), noAreas: pick(x?.noAreas, lists.areas),
        onlyCities: pick(x?.onlyCities, lists.cities), noCities: pick(x?.noCities, lists.cities),
        removed: pick(x?.removed, all.map((p) => p.id)),
      };
    };
    let criteria: Criteria, via = "reglas", reply = "";
    if (message) {
      const current = clean(req.body?.criteria);
      const before = rank(all, current);
      const ai = await editSearch(message, current, lists, before.slice(0, TOP)).catch((e) => { console.error(e); return null; });
      criteria = ai ? clean(ai) : ruleEdit(message, current, lists, before.slice(0, TOP));
      if (ai) via = "claude";
      const n = rank(all, criteria).length;
      reply = ai?.reply || (JSON.stringify(criteria) === JSON.stringify(current) ? "I didn't get that. Try \"only from Madrid\", \"remove Finance\" or \"add HackUPC\"." : (n ? "Done." : "Nobody is left with those filters."));
    } else {
      if (!description) return res.status(400).json({ error: "The event description is missing" });
      let start = first.get(description);
      if (!start) {
        const ai = await pickForEvent(description, lists.events, lists.areas).catch((e) => { console.error(e); return null; });
        start = { criteria: clean({ ...EMPTY, ...(ai ?? ruleCriteria(description)) }), via: ai ? "claude" : "reglas" };
        if (ai) first.set(description, start);
      }
      ({ criteria, via } = start);
    }
    const found = rank(all, criteria);
    res.json({ criteria, via, reply, pool: all.length, total: found.length, people: found.slice(0, TOP) });
  });
  return r;
}
