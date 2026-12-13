import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { rankAttendees } from "../src/lib/match.ts";
import type { Attendee, EventInfo, Fact, Meeting, Search } from "../src/lib/types.ts";
import { addNear, claudeEnabled, extractFacts, icebreaker } from "./claude.ts";
import { ask, type AskTurn } from "./ask.ts";
import { onboard, type OnboardTurn } from "./onboard.ts";
import { findRoutes } from "./find.ts";
import { insightRoutes } from "./insights.ts";
import { metIds, peopleRoutes } from "./people.ts";
import { previewRoutes } from "./preview.ts";
import { scoutRoutes } from "./scout.ts";
import { sceneRoutes, type Saved } from "./scenes.ts";
import { langMiddleware, t } from "./i18n.ts";
import { collect, labelRoutes, translate } from "./labels.ts";
import { GOALS } from "../src/lib/types.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const SEED = path.join(here, "data", "seed.json");
const DB = path.join(here, "data", "db.json");

interface Db {
  events: Record<string, EventInfo>;
  attendees: Attendee[];
  meetings?: Meeting[];
  searches?: Search[];
  saved?: Record<string, Saved>;
}

function load(): Db {
  // Si los datos de demo cambian (seedVersion), la base local se regenera desde seed.json.
  const seed = JSON.parse(fs.readFileSync(SEED, "utf8"));
  if (fs.existsSync(DB)) {
    const cur = JSON.parse(fs.readFileSync(DB, "utf8"));
    if (cur.seedVersion === seed.seedVersion) return cur;
  }
  fs.writeFileSync(DB, JSON.stringify(seed, null, 2));
  return seed;
}
let db = load();
const save = () => fs.writeFileSync(DB, JSON.stringify(db, null, 2));
// Al arrancar, en segundo plano: traducir las etiquetas de la base y de la bolsa de perfiles que aún no lo estén.
translate([...collect(db), ...collect(JSON.parse(fs.readFileSync(path.join(here, "data", "pool.json"), "utf8"))), ...GOALS]);

// Nunca enviamos facts ocultos a otros asistentes.
const publicView = ({ work: _w, consent: _c, pin: _p, registration: _r, shareLinkedin: _s, ...a }: Attendee): Attendee => ({ ...a, facts: a.facts.filter((f) => f.visible) });

// Los parecidos de cada perfil los busca Claude con lo que hay en la sala (ver addNear).
const roomFacts = (me: Attendee) => db.attendees.filter((a) => a.eventCode === me.eventCode && a.id !== me.id).flatMap((a) => a.facts.filter((f) => f.visible));
const withNear = async (me: Attendee): Promise<Attendee> => ({ ...me, facts: await addNear(me.facts, roomFacts(me)) });

// Parecidos del perfil de demo tal como viene en seed.json, para que los escenarios y "restaurar" no los pierdan.
const demoNear = new Map<string, Fact[]>();
const seedMe = (code: string) => {
  const me = (JSON.parse(fs.readFileSync(SEED, "utf8")) as Db).attendees.find((a) => a.demoMe && a.eventCode === code);
  return me && demoNear.has(code) ? { ...me, facts: demoNear.get(code)! } : me;
};
// Al arrancar, en segundo plano: calcular los parecidos del perfil de demo (si aún tiene los datos de seed.json, también en la base).
for (const me of db.attendees.filter((a) => a.demoMe))
  withNear(seedMe(me.eventCode)!).then((n) => {
    demoNear.set(me.eventCode, n.facts);
    const i = db.attendees.findIndex((a) => a.id === me.id && a.eventCode === me.eventCode);
    if (i >= 0 && JSON.stringify(db.attendees[i].facts.map((f) => f.label)) === JSON.stringify(n.facts.map((f) => f.label))) { db.attendees[i] = { ...db.attendees[i], facts: n.facts }; save(); }
  });

const app = express();
app.use(express.json({ limit: "4mb" }));
app.use(langMiddleware);

app.use("/api", labelRoutes());
app.use("/api/events", peopleRoutes(() => db, save));
app.use("/api/events", findRoutes(() => db, save));
app.use("/api/events", insightRoutes(() => db));
app.use("/api/events", previewRoutes(() => db, save));
app.use("/api/events", scoutRoutes());
app.use("/api/events", sceneRoutes(() => db, save, seedMe, publicView));

app.get("/api/health", (_req, res) => res.json({ ok: true, claude: claudeEnabled() }));

app.get("/api/events/:code", (req, res) => {
  const ev = db.events[req.params.code];
  if (!ev) return res.status(404).json({ error: t("Evento no encontrado", "Event not found") });
  const attendees = db.attendees.filter((a) => a.eventCode === ev.code).map(publicView);
  res.json({ event: ev, attendees });
});

// API headless: las coincidencias de una persona, listas para pintar en cualquier plataforma.
app.get("/api/events/:code/matches/:id", (req, res) => {
  const ev = db.events[req.params.code];
  const all = db.attendees.filter((a) => a.eventCode === req.params.code);
  const me = all.find((a) => a.id === req.params.id);
  if (!ev || !me) return res.status(404).json({ error: t("No te encuentro en este evento", "I can't find you in this event") });
  const met = metIds(db, ev.code, me.id);
  const people = rankAttendees(me.facts, all.filter((a) => a.id !== me.id).map(publicView))
    .filter((r) => r.matches.length)
    .map(({ attendee: a, matches }) => ({
      id: a.id, name: a.name, photo: a.photo, talked: met.has(a.id),
      common: matches.map((m) => ({ text: m.text, category: m.theirs.category, detail: m.theirs.detail })),
    }))
    .sort((a, b) => Number(a.talked) - Number(b.talked)); // primero, con quien aún no has hablado
  res.json({ event: { code: ev.code, name: ev.name }, attendee: { id: me.id, name: me.name, photo: me.photo }, total: people.length, people });
});

app.post("/api/events", (req, res) => {
  const { name, organizer, date, venue, city } = req.body ?? {};
  if (!name) return res.status(400).json({ error: t("Falta el nombre", "Name is missing") });
  let code = String(name).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "evento";
  while (db.events[code]) code += "-" + Math.floor(Math.random() * 90 + 10);
  db.events[code] = { code, name, organizer: organizer ?? "", date: date ?? "", venue: venue ?? "", city };
  save();
  res.json(db.events[code]);
});

// Crear o actualizar mi perfil en un evento
app.put("/api/events/:code/attendees{/:id}", async (req, res) => {
  const ev = db.events[req.params.code];
  if (!ev) return res.status(404).json({ error: t("Evento no encontrado", "Event not found") });
  const { name, photo, facts, consent, noFind, shareLinkedin } = req.body as { name: string; photo: string; facts: Fact[]; noFind?: boolean; shareLinkedin?: boolean; consent?: Attendee["consent"] };
  if (!name?.trim()) return res.status(400).json({ error: t("Falta el nombre", "Name is missing") });
  const id = req.params.id ?? randomUUID();
  const i = db.attendees.findIndex((a) => a.id === id && a.eventCode === ev.code);
  const me: Attendee = await withNear({ ...db.attendees[i], id, eventCode: ev.code, name: name.trim(), photo: photo ?? "", facts: facts ?? [], ...(consent && { consent }), ...(typeof noFind === "boolean" && { noFind }), ...(typeof shareLinkedin === "boolean" && { shareLinkedin }) });
  const k = db.attendees.findIndex((a) => a.id === id && a.eventCode === ev.code); // puede haber cambiado mientras pensaba Claude
  if (k >= 0) db.attendees[k] = me; else db.attendees.push(me);
  save();
  res.json(me);
});

app.post("/api/extract", async (req, res) => {
  const { text, known } = req.body as { text: string; known?: string[] };
  if (!text?.trim()) return res.json({ facts: [], via: "none" });
  try {
    res.json(await extractFacts(text, known ?? []));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: t("No se pudo analizar el texto", "Couldn't read the text") });
  }
});

app.post("/api/icebreaker", async (req, res) => {
  try {
    res.json(await icebreaker(req.body));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: t("No se pudo generar", "Couldn't generate it") });
  }
});

app.post("/api/events/:code/ask", async (req, res) => {
  const { meId, history } = req.body as { meId: string; history: AskTurn[] };
  const all = db.attendees.filter((a) => a.eventCode === req.params.code);
  const me = all.find((a) => a.id === meId);
  if (!me) return res.status(404).json({ error: t("No te encuentro en este evento", "I can't find you in this event") });
  try {
    const out = await ask(me, all.filter((a) => a.id !== meId).map((a) => ({ ...a, facts: a.facts.filter((f) => f.visible) })), history ?? []);
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: t("No he podido buscar ahora mismo", "I couldn't search right now") });
  }
});

// Un turno del onboarding por chat. No guarda nada: el perfil se guarda cuando la persona lo confirma.
app.post("/api/events/:code/onboard", async (req, res) => {
  const { name, history, facts } = req.body as { name?: string; history?: OnboardTurn[]; facts?: Fact[] };
  if (!name || history?.at(-1)?.role !== "user" || !history.at(-1)?.content.trim()) return res.status(400).json({ error: t("Falta tu respuesta", "Your answer is missing") });
  const known = new Set(db.attendees.filter((a) => a.eventCode === req.params.code && !a.demoMe).flatMap((a) => a.facts.filter((f) => f.visible).map((f) => f.label)));
  try {
    res.json(await onboard(name, history.slice(-24), facts ?? [], [...known], req.body.edit === "fill" ? "fill" : req.body.edit === true, Array.isArray(req.body.skipped) ? req.body.skipped : [], Array.isArray(req.body.off) ? req.body.off : []));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: t("No he podido responder. Inténtalo otra vez.", "I couldn't answer. Please try again.") });
  }
});

// Devuelve el perfil de demo a como venía, sin tocar al resto de la sala.
app.post("/api/events/:code/restore-demo-me", (req, res) => {
  const orig = seedMe(req.params.code);
  const i = db.attendees.findIndex((a) => a.id === orig?.id);
  if (!orig || i < 0) return res.status(404).json({ error: t("Este evento no tiene perfil de demo", "This event has no demo profile") });
  db.attendees[i] = orig;
  save();
  res.json(publicView(orig));
});

app.post("/api/reset-demo", (_req, res) => {
  fs.copyFileSync(SEED, DB);
  db = load();
  res.json({ ok: true });
});

if (process.env.NODE_ENV === "production") {
  const dist = path.join(here, "..", "dist");
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => console.log(`Coincide API en http://localhost:${port} · Claude: ${claudeEnabled() ? "sí" : "no (modo reglas)"}`));
