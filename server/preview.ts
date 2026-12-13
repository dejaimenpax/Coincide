import { Router } from "express";
import fs from "node:fs";
import { normalize } from "../src/lib/match.ts";
import { CATEGORIES, type Attendee, type Category, type Fact, type Preview, type PreviewKind } from "../src/lib/types.ts";
import { matchFacts, rankAttendees } from "../src/lib/match.ts";
import { matchToRoom } from "./claude.ts";
import { draftFromRegistration } from "./registration.ts";
import type { PeopleDb } from "./people.ts";
import { t } from "./i18n.ts";

/** Facts que manda el navegador: solo campos conocidos, con límites. */
const cleanFacts = (raw: unknown[]): Fact[] => raw.slice(0, 60).flatMap((f, i) => {
  const x = f as Partial<Fact>;
  if (!x || typeof x.label !== "string" || !x.label.trim() || !(typeof x.category === "string" && x.category in CATEGORIES)) return [];
  const year = typeof x.year === "number" && Number.isInteger(x.year) ? x.year : null;
  return [{ id: typeof x.id === "string" ? x.id.slice(0, 40) : `chat-${i}`, category: x.category as Category, label: x.label.trim().slice(0, 80), year, visible: x.visible !== false,
    ...(typeof x.detail === "string" && { detail: x.detail.slice(0, 200) }), ...(typeof x.until === "number" && { until: x.until }) }];
});

const MIN = 3; // un tema con menos gente señalaría a alguien
const TOP = 5;
const KNOWN = JSON.parse(fs.readFileSync(new URL("./data/known.json", import.meta.url), "utf8")) as [string, string][];
const TRIAL: Category[] = ["vivido", "hobby", "estudios", "evento"];
const STEPS = [3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 75, 100];
/** Cifra en tramos y hacia abajo: marcar y desmarcar cosas no sirve para señalar a nadie. */
const atLeast = (n: number) => STEPS.filter((s) => s <= n).at(-1) ?? 0;

const KINDS: PreviewKind[] = ["area", "gusto", "vivido", "evento", "viaje"];

/** Lo que cada persona aporta a los recuentos. El sector sale de su inscripción; el cargo no se usa. */
function traits(a: Attendee) {
  const out = new Map<string, { kind: PreviewKind; label: string }>();
  const add = (kind: PreviewKind, label: string) => out.set(`${kind}:${normalize(label)}`, { kind, label });
  if (a.work?.area) add("area", a.work.area);
  for (const f of a.facts) {
    if (!f.visible) continue;
    if (f.category === "hobby" || f.category === "tema") add("gusto", f.label);
    else if (f.category === "vivido" || f.category === "evento" || f.category === "viaje") add(f.category, f.label);
  }
  return out;
}

/** Antes de apuntarse (idea de la rama ernesto2604): qué tiene la sala en común contigo, sin nombres ni fotos. */
export function previewRoutes(getDb: () => PeopleDb, save: () => void) {
  const r = Router();
  const read = (code: string) => {
    const room = getDb().attendees.filter((a) => a.eventCode === code && !a.demoMe).map(traits);
    const topics = new Map<string, { key: string; kind: PreviewKind; label: string; n: number }>();
    for (const t of room) for (const [key, v] of t) topics.set(key, { key, ...v, n: (topics.get(key)?.n ?? 0) + 1 });
    const all = [...topics.values()].filter((t) => t.n >= MIN).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
    return { room, shown: KINDS.flatMap((k) => all.filter((t) => t.kind === k).slice(0, TOP)) };
  };

  r.get("/:code/preview", (req, res) => {
    const { room, shown } = read(req.params.code);
    if (!room.length) return res.status(404).json({ error: t("Evento no encontrado", "Event not found") });
    res.json({ people: room.length, topics: shown } satisfies Preview);
  });

  r.post("/:code/preview", (req, res) => {
    const { room, shown } = read(req.params.code);
    const ok = new Set(shown.map((t) => t.key));
    const keys = [...new Set(Array.isArray(req.body?.keys) ? (req.body.keys as unknown[]) : [])].filter((k): k is string => typeof k === "string" && ok.has(k));
    const hits = room.map((t) => keys.filter((k) => t.has(k)).length);
    res.json({ atLeast: atLeast(hits.filter((n) => n > 0).length), twice: atLeast(hits.filter((n) => n > 1).length) });
  });
  // Página de Luma sin apuntarse (de la versión de Sergio): prueba con texto libre.
  const listed = (code: string) => getDb().attendees.filter((a) => a.eventCode === code && !a.demoMe && a.facts.some((f) => f.visible));
  const visible = (a: Attendee) => ({ ...a, facts: a.facts.filter((f) => f.visible) });
  const groups = (code: string) => {
    const map = new Map<string, { category: Category; label: string; n: number }>();
    for (const a of listed(code))
      for (const f of new Map(visible(a).facts.filter((f) => f.category !== "busca" && f.category !== "ofrece").map((f) => [f.category + normalize(f.label), f])).values()) {
        const k = f.category + normalize(f.label);
        map.set(k, { category: f.category, label: map.get(k)?.label ?? f.label, n: (map.get(k)?.n ?? 0) + 1 });
      }
    return [...map.values()].filter((t) => t.n >= MIN).sort((a, b) => b.n - a.n);
  };

  // shortcut: límite en memoria por IP para la llamada a Claude en un endpoint público; con varios servidores, uno compartido.
  const hits = new Map<string, number[]>();
  const aiAllowed = (ip: string) => {
    const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
    hits.set(ip, [...recent, now]);
    return recent.length < 20;
  };
  r.post("/:code/trial", async (req, res) => {
    const raw: unknown = req.body?.facts;
    if (!Array.isArray(raw) || raw.length > 4 || raw.some((f) => !TRIAL.includes(f?.category) || typeof f.label !== "string" || !f.label.trim()))
      return res.status(400).json({ error: t("Marca hasta 4 cosas", "Pick up to 4 things") });
    let facts: Fact[] = raw.map((f, i) => ({ id: `prueba-${i}`, category: f.category, label: f.label.trim().slice(0, 80), year: null, visible: true }));
    if (aiAllowed(req.ip ?? "")) {
      const labels = await matchToRoom(facts, groups(req.params.code));
      facts = facts.map((f, i) => ({ ...f, label: labels[i] ?? f.label }));
    }
    // Solo vuelve la cifra, en tramos: nunca qué tema ha encajado.
    res.json({ atLeast: atLeast(listed(req.params.code).filter((a) => matchFacts(facts, visible(a)).length > 0).length) });
  });

  /** Perfil que sale de la inscripción: el borrador más empresas con años (LinkedIn) y lo que busca y ofrece (formulario). */
  const profile = async (me: Attendee, code: string): Promise<Fact[]> => {
    const reg = me.registration!;
    const draft = await draftFromRegistration(reg, groups(code).map((t) => `${t.label} (${t.category})`));
    const answer = (q: RegExp) => reg.answers.find((x) => q.test(x.q))?.a;
    const extra = [
      ...(reg.linkedin?.experience ?? []).map((e) => ({ category: "trabajo" as const, label: e.company, year: e.from, until: e.to })),
      ...(["busca", "ofrece"] as const).map((category) => ({ category, label: answer(category === "busca" ? /te ayuden/i : /puedes ayudar/i) ?? "" })),
    ].filter((f) => f.label).map((f, i) => ({ ...f, id: `luma-${i}` }));
    return [...me.facts, ...draft, ...extra].map((f) => ({ ...f, visible: true }))
      .filter((f, i, all) => all.findIndex((x) => x.category === f.category && normalize(x.label) === normalize(f.label)) === i);
  };

  // Inscribirse sin formulario. GET: lo que sabemos, sin guardar nada. POST: guarda lo que acepta compartir.
  const registrant = (code: string, id: string) => getDb().attendees.find((x) => x.id === id && x.eventCode === code && x.registration);
  r.get("/:code/demo/:id/join", async (req, res) => {
    const me = registrant(req.params.code, req.params.id);
    if (!me) return res.status(404).json({ error: t("Ese perfil de demo no tiene inscripción", "That demo profile has no registration") });
    try { res.json(await profile(me, req.params.code)); }
    catch (e) { console.error(e); res.status(500).json({ error: t("No he podido leer tu inscripción", "I couldn't read your registration") }); }
  });
  r.post("/:code/demo/:id/join", async (req, res) => {
    const me = registrant(req.params.code, req.params.id);
    if (!me) return res.status(404).json({ error: t("Ese perfil de demo no tiene inscripción", "That demo profile has no registration") });
    const off: unknown[] = Array.isArray(req.body?.off) ? req.body.off : [];
    // Si lo ha cambiado charlando, llegan sus facts; si no, los de la inscripción.
    const edited = Array.isArray(req.body?.facts) ? cleanFacts(req.body.facts) : null;
    try {
      me.facts = edited ?? (await profile(me, req.params.code)).map((f) => ({ ...f, visible: !off.includes(f.id) }));
      me.shareLinkedin = req.body?.linkedin === true;
      save();
      const { registration: _r, work: _w, pin: _p, shareLinkedin: _s, ...pub } = me;
      res.json({ ...pub, facts: pub.facts.filter((f) => f.visible) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: t("No he podido leer tu inscripción", "I couldn't read your registration") });
    }
  });

  // Antes de apuntarse: las tres personas que más te convienen, con el porqué.
  // shortcut: sin auth y con nombres, vale para la demo; con datos reales exige sesión de Luma y permiso de cada persona.
  r.get("/:code/demo/:id/people", async (req, res) => {
    const me = getDb().attendees.find((x) => x.id === req.params.id && x.eventCode === req.params.code && x.registration);
    if (!me) return res.status(404).json({ error: t("Ese perfil de demo no tiene inscripción", "That demo profile has no registration") });
    try {
      const mine = await profile(me, req.params.code);
      const contacts = new Set(KNOWN.filter((p) => p.includes(me.id)).map(([a, b]) => (a === me.id ? b : a)));
      const ranked = rankAttendees(mine, listed(req.params.code).filter((a) => a.id !== me.id).map(visible)).filter((r) => r.matches.length);
      // Una por cada tipo de motivo (te ayuda, le ayudas, pasado en común): tres iguales suenan a genérico.
      const others = ranked.filter((r) => !contacts.has(r.attendee.id));
      const kind = (r: (typeof others)[number]) => (["busca", "ofrece"].includes(r.matches[0].theirs.category) ? r.matches[0].theirs.category : "pasado");
      const firsts = others.filter((r, i) => others.findIndex((x) => kind(x) === kind(r)) === i);
      const picks = [...firsts, ...others.filter((r) => !firsts.includes(r))].slice(0, 3);
      res.json({
        room: listed(req.params.code).filter((a) => a.id !== me.id).length,
        known: listed(req.params.code).filter((a) => contacts.has(a.id)).map((a) => a.name),
        people: picks.map(({ attendee: a, matches }) => ({ id: a.id, name: a.name, photo: a.photo, reasons: matches.slice(0, 2).map((m) => m.text) })),
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: t("No he podido leer tu inscripción", "I couldn't read your registration") });
    }
  });

  // shortcut: sin auth porque son datos inventados de demo; nunca exponer así inscripciones reales.
  r.get("/:code/demo/:id/registration", (req, res) => {
    const a = getDb().attendees.find((x) => x.id === req.params.id && x.eventCode === req.params.code && x.registration);
    if (!a) return res.status(404).json({ error: t("Ese perfil de demo no tiene inscripción", "That demo profile has no registration") });
    res.json({ name: a.name, photo: a.photo, registration: a.registration });
  });

  // "Esto es lo que usaremos": lo que dio al inscribirse (y lo de la prueba) como borrador. No guarda nada.
  r.post("/:code/demo/:id/draft", async (req, res) => {
    const a = getDb().attendees.find((x) => x.id === req.params.id && x.eventCode === req.params.code && x.registration);
    if (!a) return res.status(404).json({ error: t("Ese perfil de demo no tiene inscripción", "That demo profile has no registration") });
    try {
      const draft = await draftFromRegistration(a.registration!, groups(req.params.code).map((t) => `${t.label} (${t.category})`));
      const trial: unknown[] = Array.isArray(req.body?.trial) ? req.body.trial.slice(0, 4) : [];
      for (const f of trial as Fact[]) {
        if (!TRIAL.includes(f?.category) || typeof f.label !== "string" || !f.label.trim()) continue;
        if (draft.some((x) => x.category === f.category && normalize(x.label) === normalize(f.label))) continue;
        draft.push({ id: `prueba-${f.category}`, category: f.category, label: f.label.trim().slice(0, 80), year: null, visible: false, from: "prueba" });
      }
      res.json(draft);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: t("No he podido leer tu inscripción", "I couldn't read your registration") });
    }
  });
  return r;
}
