import { today } from "../lib/day";
import { local, type MatchesResponse } from "../api";
import type { Attendee, Fact, Note } from "../lib/types";
import { ME } from "./script";

// Mientras la demo se lleva con las flechas, nada depende del micrófono, de otra persona ni de lo que tarde la IA: se sustituye lo justo
// dentro de los marcos. El resto (coincidencias, código, puntos, encuentros, organizador) es la app de verdad.
// En cuanto alguien toca una pantalla, Claude y el micrófono también son los de verdad, hasta el siguiente paso.

/** Lo último ha sido una mano de verdad y no la demo (sus clics no son `isTrusted`). Lo apaga cada paso. */
const manual = () => !!(window.top as unknown as { guiaManual?: boolean }).guiaManual;
/** Quien enseña la demo ha tocado el micro: lo que diga lo escuchan el dictado y Claude de verdad. */
const voice = () => !!(window.top as unknown as { guiaVoice?: boolean }).guiaVoice;
const VOICE = '[aria-label="Record a voice note"], [aria-label="Send voice note"], .ob-cancel';

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** El próximo miércoles, que es para cuando queda en mandarle el contacto. */
function wednesday() {
  const d = new Date(`${today()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (((3 - d.getUTCDay() + 7) % 7) || 7));
  return d.toISOString().slice(0, 10);
}

const note = (): Note => ({
  summary: "You talked about UPV, data analytics and a new project.",
  topics: ["UPV", "Data analytics", "A new project"],
  steps: [{ id: "guia-1", text: "Send Remedios your sales data", owner: "me", due: wednesday(), done: false }],
});

/** Respuestas de Claude ya escritas, a partir de lo que contesta de verdad a estas mismas frases. */
const CLAUDE: [RegExp, (body: { facts?: Fact[] }) => unknown][] = [
  [/\/onboard$/, ({ facts = [] }) => ({
    reply: "London, Bologna and San Fermín: you won't be short of things to talk about. Have a look before you accept: nobody sees anything until you do.",
    facts: [...facts,
      { id: "guia-londres", category: "vivido", label: "London", year: null, detail: "Two years", visible: true, source: "claude" },
      { id: "guia-bolonia", category: "estudios", label: "Erasmus in Bologna", year: 2016, visible: true, source: "claude" },
      { id: "guia-escalada", category: "hobby", label: "Climbing", year: null, visible: true, source: "claude" },
      { id: "guia-surf", category: "hobby", label: "Surfing", year: null, visible: true, source: "claude" },
      { id: "guia-sanfermin", category: "evento", label: "San Fermín", year: 2022, visible: true, source: "claude", fun: true },
    ],
    skipped: [], closing: false, done: true, via: "guia",
  })],
  [/\/debrief$/, () => ({ reply: "UPV and data analytics: good ground for a project. I'll remind you on Wednesday to send Remedios your sales data.", note: note(), done: true })],
  [/\/icebreaker$/, () => ({ opener: "Hi Remedios! We both studied at UPV. How did you get into data analytics? I'd love a tip or two.", via: "guia" })],
];

/** Dictado simulado: las palabras salen al ritmo de quien habla. Al enviar antes de tiempo, va la frase entera. */
class FakeSpeech {
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  private timer = 0;
  private text = "";
  private emit(n: number, isFinal: boolean) {
    const transcript = this.text.split(" ").slice(0, n).join(" ");
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] });
  }
  start() {
    this.text = (window.top as unknown as { guiaSay?: string }).guiaSay ?? "";
    let n = 0;
    this.timer = window.setInterval(() => { this.emit(++n, false); if (n >= this.text.split(" ").length) clearInterval(this.timer); }, 330);
  }
  stop() { clearInterval(this.timer); this.emit(Infinity, true); this.onend?.(); }
  abort() { clearInterval(this.timer); this.onend?.(); }
}

/** De qué paso es este marco y de quién es el móvil. El panel de Coincide, dentro de la página, lo mira en ella. */
function frame() {
  let w: Window = window;
  while (w.parent !== window.top && w !== window.top) w = w.parent;
  const q = new URLSearchParams(w.location.search);
  return { section: Number(q.get("paso")), as: q.get("as") };
}

/** El segundo móvil: otra persona, sin tocar lo que este navegador guarda de Sergio. */
function become(id: string) {
  let me = (window.top as unknown as { guiaOther?: Attendee }).guiaOther ?? null;
  Object.assign(local, { getMe: () => me, setMe: (_: string, a: Attendee) => { me = a; }, clearMe: () => {}, inside: () => id, getAs: () => id });
}

// Lo que da una inscripción. Lo demás (sitios, aficiones, eventos) lo cuenta después.
const REGISTERED = ["trabajo", "estudios", "busca", "ofrece"];
const kind = (p: MatchesResponse["people"][number]) => (["busca", "ofrece"].includes(p.common[0].category) ? p.common[0].category : "pasado");

export function installGuide() {
  document.documentElement.dataset.guia = "";
  const { section, as } = frame();
  if (as) become(as);
  else Object.assign(local, { getAs: () => ME });
  const real = window.fetch.bind(window);
  const get = async <T>(path: string): Promise<T> => (await real(path)).json();

  window.fetch = async (input, init) => {
    const path = String(input).split("?")[0], code = path.split("/")[3];
    const canned = CLAUDE.find(([re]) => re.test(path));
    if (canned && !manual() && !voice()) { await wait(1300); return json(canned[1](JSON.parse(String(init?.body ?? "{}")))); }
    if (path === "/api/labels" && !manual() && !voice()) return real(input, { ...init, body: JSON.stringify({ labels: [] }) }); // sin traducir nada nuevo
    // Sergio no tiene inscripción de prueba como Pablo: lo que se sabe de él y con quién coincide salen de su perfil de verdad.
    if (path.endsWith(`/demo/${ME}/people`)) {
      const [m, { attendees }] = await Promise.all([get<MatchesResponse>(`/api/events/${code}/matches/${ME}`), get<{ attendees: Attendee[] }>(`/api/events/${code}`)]);
      const people = m.people.map((p) => ({ ...p, common: p.common.filter((c) => REGISTERED.includes(c.category)) })).filter((p) => p.common.length);
      // Como en el servidor: una persona por cada tipo de motivo.
      const firsts = people.filter((p, i) => people.findIndex((x) => kind(x) === kind(p)) === i);
      return json({
        room: attendees.filter((a) => a.id !== ME && a.facts.length).length, known: [],
        people: [...firsts, ...people.filter((p) => !firsts.includes(p))].slice(0, 3).map((p) => ({ id: p.id, name: p.name, photo: p.photo, reasons: p.common.slice(0, 2).map((c) => c.text) })),
      });
    }
    if (path.endsWith(`/demo/${ME}/join`)) {
      const me = (await get<{ attendees: Attendee[] }>(`/api/events/${code}`)).attendees.find((a) => a.id === ME)!;
      if (init?.method !== "POST") return json(me.facts.filter((f) => REGISTERED.includes(f.category)));
      // Aceptar: lo que haya añadido charlando se guarda junto a lo que ya se sabía.
      const added = ((JSON.parse(String(init.body)).facts ?? []) as Fact[]).filter((f) => !me.facts.some((x) => x.id === f.id));
      Object.assign(window.top!, { guiaJoined: true });
      if (!added.length) return json(me);
      return real(`/api/events/${code}/attendees/${ME}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: me.name, photo: me.photo, facts: [...me.facts, ...added] }) });
    }
    // Recién inscrito: hasta que acepta no hay coincidencias.
    if (section <= 1 && !(window.top as unknown as { guiaJoined?: boolean }).guiaJoined && path.endsWith(`/matches/${ME}`)) return json({ ...(await get<MatchesResponse>(path)), total: 0, people: [] });
    return real(input, init);
  };

  // Los dos móviles miran si hay novedades cada dos segundos: aquí, más a menudo, para que no se note la espera.
  const every = window.setInterval.bind(window);
  Object.assign(window, { setInterval: (f: () => void, ms: number) => every(f, ms === 2000 || ms === 2500 ? 500 : ms) });
  const Speech = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  // Un constructor que devuelve un objeto: `new` entrega ese objeto.
  Object.assign(window, { SpeechRecognition: function () { return (manual() || voice()) && Speech ? new Speech() : new FakeSpeech(); } });
  // Abierto desde un móvil por la red local no hay https: ni micrófono, ni portapapeles, ni randomUUID.
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (s: string) => { await window.top?.navigator.clipboard?.writeText(s).catch(() => {}); } } });
  // La demo no pone el foco dentro del marco: no sale el teclado del móvil y las teclas siguen moviéndola.
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { if (manual()) focus.call(this, o); };
  // Tocar el micro no saca de la demo: es lo que se espera que se haga a mano.
  const touched = (e: Event) => { if (e.isTrusted) Object.assign(window.top!, (e.target as Element).closest?.(VOICE) ? { guiaVoice: true } : { guiaManual: true }); };
  window.addEventListener("pointerdown", touched, true);
  window.addEventListener("keydown", (e) => {
    touched(e);
    // Lo que se escribe en un campo es del campo; lo demás mueve la demo.
    if ((e.target as Element).closest?.("input, textarea, select, [contenteditable]")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.top?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, repeat: e.repeat }));
  }, true);
}
