import { Router } from "express";
import { randomInt } from "node:crypto";
import { matchFacts } from "../src/lib/match.ts";
import { POINTS, type Attendee, type Meeting, type Note, type PeopleResponse, type Search, type Step } from "../src/lib/types.ts";
import { addDays, cleanNote, debrief, followUp, isDay } from "./debrief.ts";
import { t } from "./i18n.ts";

export interface PeopleDb { attendees: Attendee[]; meetings?: Meeting[]; searches?: Search[]; saved?: Record<string, { guest?: Attendee }> }

/** Con dos móviles, un asistente de demo lo lleva una persona: ni contesta solo ni enseña su código a los demás. */
export const isGuest = (db: PeopleDb, code: string, id: string) => db.saved?.[code]?.guest?.id === id;

// shortcut: los asistentes de demo (seed) cuentan como que sí; con personas reales solo vale su permiso.
const shares = (a: Attendee) => a.shareLinkedin ?? !!a.seed;

const EMPTY: Note = { summary: "", topics: [], steps: [] };

/** Pasos que ha apuntado la otra persona y le tocan a esta, vistos desde su lado. */
const receivedFrom = (n?: Note): Step[] => (n?.steps ?? []).filter((s) => s.owner !== "me" && !s.dropped)
  .map((s) => ({ id: s.id, text: s.theirs || s.text, owner: s.owner === "other" ? "me" : "both", due: s.theirDue ?? s.due, done: s.done }));

export const metIds = (db: PeopleDb, code: string, id: string) =>
  new Set((db.meetings ?? []).filter((m) => m.eventCode === code && m.ids.includes(id)).map((m) => m.ids.find((x) => x !== id)!));

const findReceived = (m: Meeting | undefined, from: string, id: string) =>
  m?.notes[from]?.steps.find((s) => s.id === id && s.owner !== "me" && !s.dropped);

/** Con quién has hablado: código, notas, próximos pasos y puntos. Las notas son de quien las escribe. */
// Pasos que se cumplen al escribirle por aquí, en los dos idiomas.
const CONTACT = /escrib|mensaje|volver a hablar|contactar|\b(write (to|him|her|them)|contact (him|her|them)|message|get in touch|reach out|talk again|follow up)\b/i;

export function peopleRoutes(getDb: () => PeopleDb, save: () => void) {
  const r = Router();
  const tries = new Map<string, { n: number; until: number }>(); // frena a quien prueba códigos a ciegas

  const find = (code: string, id: unknown) => getDb().attendees.find((a) => a.eventCode === code && a.id === id);
  const all = () => (getDb().meetings ??= []);
  const meeting = (code: string, a: string, b: string) => all().find((m) => m.eventCode === code && m.ids.includes(a) && m.ids.includes(b));
  const pinOf = (a: Attendee) => {
    if (!a.pin) { a.pin = String(randomInt(1000, 10000)); save(); }
    return a.pin;
  };
  const day = (v: unknown) => (isDay(v) ? v : new Date().toISOString().slice(0, 10));

  function view(code: string, me: Attendee, today: string): PeopleResponse {
    const people = all().filter((m) => m.eventCode === code && m.ids.includes(me.id)).flatMap((m) => {
      const other = find(code, m.ids.find((x) => x !== me.id));
      if (!other) return [];
      const facts = other.facts.filter((f) => f.visible);
      const mine = m.notes[me.id];
      const note = mine ? { ...mine, steps: mine.steps.map(({ theirDue: _, ...s }) => s) } : null;
      return [{ id: other.id, name: other.name, photo: other.photo, at: m.at, common: matchFacts(me.facts, { ...other, facts })[0]?.text ?? "", note, received: receivedFrom(m.notes[other.id]), linkedin: shares(other), useful: m.useful?.[me.id], messages: (m.messages ?? []).map((x) => ({ mine: x.from === me.id, day: x.day, text: x.text })) }];
    }).sort((a, b) => b.at.localeCompare(a.at));
    const reminders = people.flatMap((p) => [...(p.note?.steps ?? []).filter((s) => !s.dropped).map((s) => ({ ...s, received: false })), ...p.received.map((s) => ({ ...s, received: true }))]
      .filter((s) => !s.done && s.due <= today).map((s) => ({ ...s, personId: p.id, name: p.name, photo: p.photo, late: s.due < today })))
      .sort((a, b) => a.due.localeCompare(b.due));
    const points = people.reduce((n, p) => n + POINTS.meet + (p.note ? POINTS.note : 0) + ([...(p.note?.steps ?? []), ...p.received].some((s) => s.done) ? POINTS.step : 0), 0);
    return { pin: pinOf(me), points, people, reminders };
  }

  r.get("/:code/people/:meId", (req, res) => {
    const me = find(req.params.code, req.params.meId);
    if (!me) return res.status(404).json({ error: t("No te encuentro en este evento", "I can't find you in this event") });
    res.json(view(req.params.code, me, day(req.query.today)));
  });

  // "Ya hemos hablado": hace falta el código que la otra persona tiene en su perfil.
  r.post("/:code/people/:meId/:otherId", (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), other = find(code, otherId);
    if (!me || !other || me === other) return res.status(404).json({ error: t("No encuentro a esa persona en este evento", "I can't find that person in this event") });
    const first = other.name.split(" ")[0];
    if (!meeting(code, meId, otherId)) {
      const k = `${code}/${meId}/${otherId}`, tr = tries.get(k);
      if (tr && tr.until > Date.now()) return res.status(429).json({ error: t("Demasiados intentos. Espera un minuto y vuelve a probar.", "Too many attempts. Wait a minute and try again.") });
      if (String(req.body?.pin ?? "") !== pinOf(other)) {
        const n = (tr?.n ?? 0) + 1;
        tries.set(k, n >= 5 ? { n: 0, until: Date.now() + 60_000 } : { n, until: 0 });
        return res.status(400).json({ error: t(`Ese no es el código de ${first}. Pídeselo otra vez.`, `That's not ${first}'s code. Ask them again.`) });
      }
      tries.delete(k);
      all().push({ eventCode: code, ids: [meId, otherId], at: new Date().toISOString(), notes: {} });
      save();
    }
    res.json(view(code, me, day(req.body?.today)));
  });

  // Borrador del primer mensaje para retomar la charla.
  r.post("/:code/people/:meId/:otherId/message", async (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), other = find(code, otherId), m = meeting(code, meId, otherId);
    if (!me || !other || !m) return res.status(404).json({ error: t("No puedes escribir a esa persona", "You can't message that person") });
    try { res.json({ text: await followUp(me.name, other.name, m.notes[meId]) }); }
    catch (e) { console.error(e); res.status(500).json({ error: t("No he podido escribirlo", "I couldn't write it") }); }
  });

  // Mensajes dentro de Coincide, solo entre personas que han confirmado que han hablado.
  // shortcut: sin avisos ni bloqueo; con usuarios reales hacen falta las dos cosas.
  r.post("/:code/people/:meId/:otherId/chat", (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), m = meeting(code, meId, otherId);
    const text = String(req.body?.text ?? "").trim().slice(0, 1000);
    if (!me || !m) return res.status(404).json({ error: t("Primero confirma con su código que habéis hablado", "First confirm with their code that you've talked") });
    if (!text) return res.status(400).json({ error: t("El mensaje está vacío", "The message is empty") });
    (m.messages ??= []).push({ from: meId, day: day(req.body?.today), text });
    // Lo que quedaste en escribirle ya está hecho.
    for (const s of m.notes[meId]?.steps ?? []) if (s.owner === "me" && CONTACT.test(s.text)) s.done = true;
    save();
    res.json(view(code, me, day(req.body?.today)));
  });

  // Solo para la maqueta: la persona de demo contesta.
  r.post("/:code/people/:meId/:otherId/demo-reply", (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), other = find(code, otherId), m = meeting(code, meId, otherId);
    if (!me || !other?.seed || !m || isGuest(getDb(), code, otherId)) return res.status(404).json({ error: t("No es una persona de demo", "Not a demo person") });
    (m.messages ??= []).push({ from: otherId, day: day(req.body?.today), text: t("Me alegra que escribas. La semana que viene me viene bien, ¿te va un café?", "Glad you wrote. Next week works for me, fancy a coffee?") });
    save();
    res.json(view(code, me, day(req.body?.today)));
  });

  r.post("/:code/people/:meId/:otherId/useful", (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), m = meeting(code, meId, otherId);
    if (!me || !m) return res.status(404).json({ error: t("Primero confirma con su código que habéis hablado", "First confirm with their code that you've talked") });
    if (typeof req.body?.yes !== "boolean") return res.status(400).json({ error: t("Falta tu respuesta", "Your answer is missing") });
    (m.useful ??= {})[meId] = req.body.yes;
    save();
    res.json(view(code, me, day(req.body?.today)));
  });

  // Un turno de la charla. No guarda nada hasta que la persona lo confirma.
  r.post("/:code/people/:meId/:otherId/debrief", async (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), other = find(code, otherId);
    const m = meeting(code, meId, otherId);
    if (!me || !other || !m) return res.status(404).json({ error: t("Primero confirma con su código que habéis hablado", "First confirm with their code that you've talked") });
    const { history, note, today } = req.body ?? {};
    if (!Array.isArray(history) || history.at(-1)?.role !== "user" || !String(history.at(-1)?.content ?? "").trim()) return res.status(400).json({ error: t("Falta tu respuesta", "Your answer is missing") });
    try {
      res.json(await debrief(me.name, other.name, history.slice(-12), cleanNote(note ?? EMPTY, note ?? EMPTY, day(today)), day(today), receivedFrom(m.notes[otherId])));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: t("No he podido responder. Inténtalo otra vez.", "I couldn't answer. Please try again.") });
    }
  });

  r.put("/:code/people/:meId/:otherId/note", (req, res) => {
    const { code, meId, otherId } = req.params;
    const me = find(code, meId), m = meeting(code, meId, otherId);
    if (!me || !m) return res.status(404).json({ error: t("Primero confirma con su código que habéis hablado", "First confirm with their code that you've talked") });
    const today = day(req.body?.today);
    const sent = req.body?.note ?? EMPTY;
    const n = cleanNote(sent, sent, today); // los pasos llegan ya con su id
    if (!n.summary && !n.steps.length) return res.status(400).json({ error: t("No hay nada que guardar todavía", "There's nothing to save yet") });
    // Lo que haya hecho la otra persona con un paso (hecho, eliminado, otro día) manda sobre el borrador.
    const stored = new Map((m.notes[meId]?.steps ?? []).map((s) => [s.id, s]));
    n.steps = n.steps.map(({ dropped: _, ...s }) => {
      const was = stored.get(s.id);
      return { ...s, done: was?.done ?? s.done, ...(was?.dropped && { dropped: true }), ...(was?.theirDue && was.due === s.due && { theirDue: was.theirDue }) };
    });
    m.notes[meId] = n;
    save();
    res.json(view(code, me, today));
  });

  // Marcar un paso como hecho o dejarlo para mañana.
  r.patch("/:code/people/:meId/:otherId/steps/:stepId", (req, res) => {
    const { code, meId, otherId, stepId } = req.params;
    const me = find(code, meId);
    const m = meeting(code, meId, otherId);
    const own = m?.notes[meId]?.steps.find((s) => s.id === stepId);
    const step = own ?? findReceived(m, otherId, stepId);
    if (!me || !step) return res.status(404).json({ error: t("No encuentro ese paso", "I can't find that step") });
    const today = day(req.body?.today);
    if (typeof req.body?.done === "boolean") step.done = req.body.done;
    if (req.body?.snooze) step[own ? "due" : "theirDue"] = addDays(today, 1);
    save();
    res.json(view(code, me, today));
  });

  // "No es verdad": quita de mi perfil un paso que apuntó la otra persona. A ella le sale como eliminado.
  r.delete("/:code/people/:meId/:otherId/steps/:stepId", (req, res) => {
    const { code, meId, otherId, stepId } = req.params;
    const me = find(code, meId), step = findReceived(meeting(code, meId, otherId), otherId, stepId);
    if (!me || !step) return res.status(404).json({ error: t("No encuentro ese paso", "I can't find that step") });
    step.dropped = true;
    save();
    res.json(view(code, me, day(req.query.today)));
  });

  // --- Solo para la maqueta: los asistentes de demo no tienen móvil donde enseñar su código.
  r.get("/:code/demo-pin/:id", (req, res) => {
    const a = find(req.params.code, req.params.id);
    if (!a?.seed || isGuest(getDb(), req.params.code, a.id)) return res.status(404).json({ error: t("No es una persona de demo", "Not a demo person") });
    res.json({ pin: pinOf(a) });
  });
  r.delete("/:code/people/:meId", (req, res) => {
    const { code, meId } = req.params;
    const me = find(code, meId);
    if (!me?.demoMe) return res.status(404).json({ error: t("Solo se puede con el perfil de demo", "Only available with the demo profile") });
    getDb().meetings = all().filter((m) => !(m.eventCode === code && m.ids.includes(meId)));
    getDb().searches = (getDb().searches ?? []).filter((s) => !(s.eventCode === code && [s.from, s.to].includes(meId)));
    save();
    res.json(view(code, me, day(req.query.today)));
  });
  return r;
}
