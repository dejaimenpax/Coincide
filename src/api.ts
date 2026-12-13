import type { Attendee, Category, EventInfo, Fact, Finding, Insights, Note, PeopleResponse, Preview, Registration } from "./lib/types";
import { today } from "./lib/day";

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
  return res.json();
}

export interface MatchesResponse {
  event: { code: string; name: string };
  attendee: { id: string; name: string; photo: string };
  total: number;
  people: { id: string; name: string; photo: string; talked: boolean; common: { text: string; category: Category; detail?: string }[] }[];
}

const send = (method: string, body: unknown) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const finding = (code: string, meId: string, rest = "") => `/api/events/${code}/find/${meId}${rest}`;
const people = (code: string, meId: string) => `/api/events/${code}/people/${meId}`;

export const api = {
  people: (code: string, meId: string) => fetch(`${people(code, meId)}?today=${today()}`).then((r) => j<PeopleResponse>(r)),
  meet: (code: string, meId: string, otherId: string, pin: string) =>
    fetch(`${people(code, meId)}/${otherId}`, send("POST", { pin, today: today() })).then((r) => j<PeopleResponse>(r)),
  debrief: (code: string, meId: string, otherId: string, body: { history: { role: "user" | "assistant"; content: string }[]; note: Note }) =>
    fetch(`${people(code, meId)}/${otherId}/debrief`, send("POST", { ...body, today: today() })).then((r) => j<{ reply: string; note: Note; done: boolean }>(r)),
  followUp: (code: string, meId: string, otherId: string) =>
    fetch(`${people(code, meId)}/${otherId}/message`, send("POST", {})).then((r) => j<{ text: string }>(r)),
  sendChat: (code: string, meId: string, otherId: string, text: string) =>
    fetch(`${people(code, meId)}/${otherId}/chat`, send("POST", { text, today: today() })).then((r) => j<PeopleResponse>(r)),
  demoReply: (code: string, meId: string, otherId: string) =>
    fetch(`${people(code, meId)}/${otherId}/demo-reply`, send("POST", { today: today() })).then((r) => j<PeopleResponse>(r)),
  useful: (code: string, meId: string, otherId: string, yes: boolean) =>
    fetch(`${people(code, meId)}/${otherId}/useful`, send("POST", { yes, today: today() })).then((r) => j<PeopleResponse>(r)),
  saveNote: (code: string, meId: string, otherId: string, note: Note) =>
    fetch(`${people(code, meId)}/${otherId}/note`, send("PUT", { note, today: today() })).then((r) => j<PeopleResponse>(r)),
  step: (code: string, meId: string, otherId: string, stepId: string, change: { done?: boolean; snooze?: boolean }) =>
    fetch(`${people(code, meId)}/${otherId}/steps/${stepId}`, send("PATCH", { ...change, today: today() })).then((r) => j<PeopleResponse>(r)),
  dropStep: (code: string, meId: string, otherId: string, stepId: string) =>
    fetch(`${people(code, meId)}/${otherId}/steps/${stepId}?today=${today()}`, { method: "DELETE" }).then((r) => j<PeopleResponse>(r)),
  demoPin: (code: string, id: string) => fetch(`/api/events/${code}/demo-pin/${id}`).then((r) => j<{ pin: string }>(r)),
  demoClearPeople: (code: string, meId: string) => fetch(`${people(code, meId)}?today=${today()}`, { method: "DELETE" }).then((r) => j<PeopleResponse>(r)),
  find: (code: string, meId: string) => fetch(finding(code, meId)).then((r) => j<Finding[]>(r)),
  findStart: (code: string, meId: string, otherId: string) => fetch(finding(code, meId, `/${otherId}`), send("POST", {})).then((r) => j<Finding[]>(r)),
  findAnswer: (code: string, meId: string, otherId: string, accept: boolean) => fetch(finding(code, meId, `/${otherId}/answer`), send("POST", { accept })).then((r) => j<Finding[]>(r)),
  findSay: (code: string, meId: string, otherId: string, text: string) => fetch(finding(code, meId, `/${otherId}/messages`), send("POST", { text })).then((r) => j<Finding[]>(r)),
  findTogether: (code: string, meId: string, otherId: string, on: boolean) => fetch(finding(code, meId, `/${otherId}/together`), send("POST", { on })).then((r) => j<Finding[]>(r)),
  findStop: (code: string, meId: string, otherId: string) => fetch(finding(code, meId, `/${otherId}`), { method: "DELETE" }).then((r) => j<Finding[]>(r)),
  demoFind: (code: string, meId: string) => fetch(`/api/events/${code}/demo-find/${meId}`, { method: "POST" }).then((r) => j<Finding[]>(r)),
  insights: (code: string) => fetch(`/api/events/${code}/insights`).then((r) => j<Insights>(r)),
  preview: (code: string) => fetch(`/api/events/${code}/preview`).then((r) => j<Preview>(r)),
  previewMatch: (code: string, keys: string[]) => fetch(`/api/events/${code}/preview`, send("POST", { keys })).then((r) => j<{ atLeast: number; twice: number }>(r)),
  scene: (code: string) => fetch(`/api/events/${code}/scene`).then((r) => j<{ active: string | null }>(r)),
  enterScene: (code: string, id: string) => fetch(`/api/events/${code}/scene/${id}`, send("POST", { today: today() })).then((r) => j<{ me: Attendee; active: string | null }>(r)),
  matches: (code: string, id: string) => fetch(`/api/events/${code}/matches/${id}`).then((r) => j<MatchesResponse>(r)),

  trial: (code: string, facts: Fact[]) => fetch(`/api/events/${code}/trial`, send("POST", { facts })).then((r) => j<{ atLeast: number }>(r)),
  registration: (code: string, id: string) =>
    fetch(`/api/events/${code}/demo/${id}/registration`).then((r) => j<{ name: string; photo: string; registration: Registration }>(r)),
  draft: (code: string, id: string, trial: Fact[]) => fetch(`/api/events/${code}/demo/${id}/draft`, send("POST", { trial })).then((r) => j<Fact[]>(r)),
  proposal: (code: string, id: string) => fetch(`/api/events/${code}/demo/${id}/join`).then((r) => j<Fact[]>(r)),
  join: (code: string, id: string, body: { off: string[]; linkedin: boolean; facts?: Fact[] }) =>
    fetch(`/api/events/${code}/demo/${id}/join`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => j<Attendee>(r)),
  before: (code: string, id: string) => fetch(`/api/events/${code}/demo/${id}/people`).then((r) => j<{ room: number; known: string[]; people: { id: string; name: string; photo: string; reasons: string[] }[] }>(r)),
  scout: (code: string, body: { description?: string; message?: string; criteria?: Record<string, string[]> }) => fetch(`/api/events/${code}/scout`, send("POST", body))
    .then((r) => j<{ criteria: Record<string, string[]>; via: string; reply: string; pool: number; total: number; people: { id: string; name: string; photo: string; area: string; city: string; hits: { label: string; year: number }[] }[] }>(r)),
  resetDemo: () => fetch("/api/reset-demo", { method: "POST" }).then((r) => j<{ ok: true }>(r)),
  health: () => fetch("/api/health").then((r) => j<{ claude: boolean }>(r)),
  event: (code: string) => fetch(`/api/events/${code}`).then((r) => j<{ event: EventInfo; attendees: Attendee[] }>(r)),
  createEvent: (body: Partial<EventInfo>) =>
    fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => j<EventInfo>(r)),
  saveMe: (code: string, id: string | undefined, body: { name: string; photo: string; facts: Fact[]; noFind?: boolean; shareLinkedin?: boolean; consent?: Attendee["consent"] }) =>
    fetch(`/api/events/${code}/attendees${id ? "/" + id : ""}`, {
      method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }).then((r) => j<Attendee>(r)),
  extract: (text: string, known: string[]) =>
    fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, known }) })
      .then((r) => j<{ facts: Fact[]; via: string }>(r)),
  ask: (code: string, meId: string, history: { role: "user" | "assistant"; content: string }[]) =>
    fetch(`/api/events/${code}/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ meId, history }) })
      .then((r) => j<{ reply: string; people: { id: string; reason: string }[]; via: string }>(r)),
  onboard: (code: string, body: { name: string; history: { role: "user" | "assistant"; content: string }[]; facts: Fact[]; skipped?: string[]; off?: string[]; edit?: boolean | "fill" }) =>
    fetch(`/api/events/${code}/onboard`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => j<{ reply: string; facts: Fact[]; skipped: string[]; closing: boolean; done: boolean; via: string }>(r)),
  restoreDemoMe: (code: string) => fetch(`/api/events/${code}/restore-demo-me`, { method: "POST" }).then((r) => j<Attendee>(r)),
  icebreaker: (otherName: string, shared: string[]) =>
    fetch("/api/icebreaker", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ otherName, shared }) })
      .then((r) => j<{ opener: string; why?: string; via: string }>(r)),
};

// Mi perfil por evento se recuerda en este dispositivo.
const KEY = (code: string) => `coincide:me:${code}`;
export const local = {
  /** Maqueta de Luma: quién está inscrito en este navegador (null: aún sin apuntar) y con qué perfil se mira. */
  inside: () => localStorage.getItem("coincide:luma-inscrito"),
  setInside: (id: string) => localStorage.setItem("coincide:luma-inscrito", id),
  getAs: () => localStorage.getItem("coincide:as") ?? "demo-pablo",
  setAs: (id: string) => localStorage.setItem("coincide:as", id),
  /** Lo escrito en la prueba de Luma: solo en este navegador. */
  trial: (): Fact[] => { try { return JSON.parse(localStorage.getItem("coincide:prueba") ?? "[]"); } catch { return []; } },
  setTrial: (facts: Fact[]) => localStorage.setItem("coincide:prueba", JSON.stringify(facts)),
  /** Reiniciar la demo en este navegador. */
  wipe: () => [localStorage, sessionStorage].forEach((s) => Object.keys(s).filter((k) => k.startsWith("coincide:")).forEach((k) => s.removeItem(k))),
  /** Pone al día tu copia con lo que hay en el servidor. Los facts ocultos no viajan: se conservan los de aquí. */
  sync: (code: string, pub: Attendee): Attendee => {
    const ids = new Set(pub.facts.map((f) => f.id));
    const hidden = (local.getMe(code)?.facts ?? []).filter((f) => !f.visible && !ids.has(f.id));
    const me = { ...pub, facts: [...pub.facts, ...hidden] };
    local.setMe(code, me);
    return me;
  },
  getMe: (code: string): Attendee | null => {
    try { return JSON.parse(localStorage.getItem(KEY(code)) ?? "null"); } catch { return null; }
  },
  setMe: (code: string, me: Attendee) => {
    localStorage.setItem(KEY(code), JSON.stringify(me));
    localStorage.removeItem(KEY(code) + ":out");
  },
  clearMe: (code: string) => {
    localStorage.removeItem(KEY(code));
    localStorage.setItem(KEY(code) + ":out", "1");
  },
  /** Al enseñar un escenario, tu copia (con los facts ocultos) se aparta y luego vuelve. */
  stash: (code: string) => { const v = localStorage.getItem(KEY(code)); if (v && !localStorage.getItem(KEY(code) + ":mio")) localStorage.setItem(KEY(code) + ":mio", v); },
  unstash: (code: string, pub: Attendee) => {
    const v = localStorage.getItem(KEY(code) + ":mio");
    localStorage.removeItem(KEY(code) + ":mio");
    if (v) localStorage.setItem(KEY(code), v); else localStorage.removeItem(KEY(code));
    local.sync(code, pub);
  },
  /** Lo que prefieres no contar. Se queda en este dispositivo: solo sirve para no volver a preguntarlo. */
  getSkipped: (code: string): string[] => {
    try { return JSON.parse(localStorage.getItem(KEY(code) + ":skip") ?? "[]"); } catch { return []; }
  },
  setSkipped: (code: string, ids: string[]) => localStorage.setItem(KEY(code) + ":skip", JSON.stringify(ids)),
  loggedOut: (code: string) => localStorage.getItem(KEY(code) + ":out") === "1",
};
