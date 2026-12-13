import { Router } from "express";
import { randomUUID } from "node:crypto";
import type { Attendee, Meeting, Note, Search, Step } from "../src/lib/types.ts";
import { addDays, isDay } from "./debrief.ts";
import type { PeopleDb } from "./people.ts";
import { t } from "./i18n.ts";

/** Lo tuyo, guardado aparte mientras enseñas un escenario. */
export interface Saved { scene: string; me: Attendee; meetings: Meeting[]; searches: Search[]; guest?: Attendee }
export interface SceneDb extends PeopleDb { saved?: Record<string, Saved> }

// Personas de la sala de demo que salen en los escenarios.
const LAURA = "R183", GERARDO = "R081", CLARA = "R056", REMEDIOS = "R026";

/** Escenarios para enseñar la demo (idea de la rama de Jaime). Solo tocan al perfil de demo. */
export function sceneRoutes(getDb: () => SceneDb, save: () => void, seedMe: (code: string) => Attendee | undefined, pub: (a: Attendee) => Attendee) {
  const r = Router();

  r.get("/:code/scene", (req, res) => res.json({ active: getDb().saved?.[req.params.code]?.scene ?? null }));

  r.post("/:code/scene/:scene", (req, res) => {
    const { code, scene } = req.params;
    const db = getDb(), seed = seedMe(code);
    const i = db.attendees.findIndex((a) => a.id === seed?.id && a.eventCode === code);
    if (!seed || i < 0) return res.status(404).json({ error: t("Este evento no tiene perfil de demo", "This event has no demo profile") });
    const id = seed.id, saved = db.saved?.[code];
    const myMeeting = (m: Meeting) => m.eventCode === code && m.ids.includes(id);
    const mySearch = (s: Search) => s.eventCode === code && [s.from, s.to].includes(id);
    // Con dos móviles, a Clara (o a Gerardo, en la demo guiada) lo lleva una persona. Al cambiar de escenario vuelve a quedar como estaba.
    const freeGuest = () => {
      const g = saved?.guest, k = db.attendees.findIndex((a) => a.id === g?.id && a.eventCode === code);
      if (!g || k < 0) return;
      db.attendees[k] = { ...g, pin: db.attendees[k].pin };
      db.meetings = (db.meetings ?? []).filter((m) => !(m.eventCode === code && m.ids.includes(g.id)));
      db.searches = (db.searches ?? []).filter((s) => !(s.eventCode === code && [s.from, s.to].includes(g.id)));
    };
    const put = (me: Attendee, meetings: Meeting[], searches: Search[]) => {
      db.attendees[i] = me;
      db.meetings = [...(db.meetings ?? []).filter((m) => !myMeeting(m)), ...meetings];
      db.searches = [...(db.searches ?? []).filter((s) => !mySearch(s)), ...searches];
    };

    if (scene === "mio") {
      if (saved) { freeGuest(); put(saved.me, saved.meetings, saved.searches); delete db.saved![code]; save(); }
      return res.json({ me: pub(db.attendees[i]), active: null });
    }

    const today: string = isDay(req.body?.today) ? req.body.today : new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const step = (s: Pick<Step, "text" | "owner" | "due" | "theirs">): Step => ({ id: randomUUID(), done: false, ...s });
    const met = (at: string, note?: Note, who = LAURA): Meeting => ({ eventCode: code, ids: [id, who], at, notes: note ? { [id]: note } : {} });
    const yesterday = () => met(`${addDays(today, -1)}T12:00:00.000Z`, {
      summary: t("Hablasteis de Singularu y de la campaña en redes que estáis preparando.", "You talked about Singularu and the social media campaign you're preparing."), topics: ["Singularu", "Marketing"],
      steps: [
        step({ text: t("Mandarle ideas para la campaña", "Send her ideas for the campaign"), owner: "me", due: today }),
        step({ text: t("Pasarte su calendario de contenidos", "She sends you her content calendar"), owner: "other", due: today, theirs: t("Pasarle a Sergio tu calendario de contenidos", "Send Sergio your content calendar") }),
      ],
    });
    // En la demo guiada se habla con Gerardo: el recordatorio es lo que se acaba de acordar con él.
    const withGerardo = () => met(`${addDays(today, -1)}T12:00:00.000Z`, {
      summary: t("Hablasteis del Erasmus en Bolonia, de pádel y de un proyecto nuevo.", "You talked about the Erasmus in Bologna, padel and a new project."), topics: [t("Erasmus en Bolonia", "Erasmus in Bologna"), t("Pádel", "Padel")],
      steps: [step({ text: t("Mandarle a Gerardo el contacto de tu socio", "Send Gerardo your partner's contact"), owner: "me", due: today })],
    }, GERARDO);
    // En la demo guiada se busca a Remedios: el recordatorio es lo que se acaba de acordar con ella.
    const withRemedios = () => met(`${addDays(today, -1)}T12:00:00.000Z`, {
      summary: t("Hablasteis de la UPV, de análisis de datos y de un proyecto nuevo.", "You talked about UPV, data analytics and a new project."), topics: ["UPV", t("Análisis de datos", "Data analytics")],
      steps: [step({ text: t("Mandarle a Remedios vuestros datos de ventas", "Send Remedios your sales data"), owner: "me", due: today })],
    }, REMEDIOS);
    const search = (from: string, to: string, status: Search["status"], messages: Search["messages"] = []): Search => ({ eventCode: code, from, to, at: now, status, messages });

    const SCENES: Record<string, () => { facts?: Attendee["facts"]; meetings?: Meeting[]; searches?: Search[] }> = {
      antes: () => ({ facts: [] }),
      nuevo: () => ({ facts: [] }),
      sala: () => ({}),
      persona: () => ({}),
      "te-buscan": () => ({ searches: [search(CLARA, id, "pending")] }),
      encontraros: () => ({ searches: [search(id, GERARDO, "accepted", [{ from: GERARDO, at: now, simulated: true, text: t("Hola, Sergio. Estoy al lado de la entrada. ¿Dónde estás tú?", "Hi Sergio. I'm by the entrance. Where are you?") }])] }),
      dos: () => ({}),
      "dos-gerardo": () => ({ searches: [search(id, GERARDO, "pending")] }),
      hablado: () => ({ meetings: [met(now)] }),
      recordatorio: () => ({ meetings: [yesterday()] }),
      "hablado-gerardo": () => ({ meetings: [met(now, undefined, GERARDO)] }),
      "recordatorio-gerardo": () => ({ meetings: [withGerardo()] }),
      "dos-remedios": () => ({ searches: [search(id, REMEDIOS, "pending")] }),
      "hablado-remedios": () => ({ meetings: [met(now, undefined, REMEDIOS)] }),
      "recordatorio-remedios": () => ({ meetings: [withRemedios()] }),
      "otra-persona": () => ({ meetings: [yesterday()] }),
    };
    if (!Object.hasOwn(SCENES, scene)) return res.status(404).json({ error: t("No conozco ese escenario", "I don't know that scenario") });
    const s = SCENES[scene]();
    freeGuest();
    const mine = db.attendees[i];
    (db.saved ??= {})[code] = saved ? { ...saved, scene } : { scene, me: mine, meetings: (db.meetings ?? []).filter(myMeeting), searches: (db.searches ?? []).filter(mySearch) };
    const guest = scene === "dos" ? CLARA : scene === "dos-gerardo" ? GERARDO : scene === "dos-remedios" ? REMEDIOS : null;
    db.saved[code].guest = guest ? structuredClone(db.attendees.find((a) => a.id === guest && a.eventCode === code)) : undefined;
    const { noFind: _, ...clean } = seed;
    put({ ...clean, pin: mine.pin, facts: s.facts ?? seed.facts }, s.meetings ?? [], s.searches ?? []);
    save();
    res.json({ me: pub(db.attendees[i]), active: scene });
  });
  return r;
}
