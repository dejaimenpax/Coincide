import { today } from "../lib/day";
import type { Finding, Note } from "../lib/types";
import { GERARDO, ME } from "./script";

// En la demo guiada nada depende del micrófono, de otra persona ni de lo que tarde la IA: se sustituye lo justo
// dentro de los marcos. El resto (coincidencias, código, puntos, encuentros, organizador) es la app de verdad.

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** El próximo miércoles, que es para cuando queda en mandarle el contacto. */
function wednesday() {
  const d = new Date(`${today()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (((3 - d.getUTCDay() + 7) % 7) || 7));
  return d.toISOString().slice(0, 10);
}

const note = (): Note => ({
  summary: "You talked about the Erasmus in Bologna, padel and her next project.",
  topics: ["Erasmus in Bologna", "Padel", "Her next project"],
  steps: [{ id: "guia-1", text: "Send Laura your partner's contact", owner: "me", due: wednesday(), done: false }],
});

/** Respuestas de Claude ya escritas, a partir de lo que contesta de verdad a estas mismas frases. */
const CLAUDE: [RegExp, () => unknown][] = [
  [/\/onboard$/, () => ({
    reply: "London and then Bologna, that's quite a combo. I've noted both. Have a look and choose what you want to show: nobody sees anything until you approve it.",
    facts: [
      { id: "guia-londres", category: "vivido", label: "London", year: null, detail: "Two years", visible: true, source: "claude" },
      { id: "guia-bolonia", category: "estudios", label: "Erasmus in Bologna", year: 2016, visible: true, source: "claude" },
    ],
    skipped: [], closing: false, done: true, via: "guia",
  })],
  [/\/debrief$/, () => ({ reply: "Bologna and padel sound like a good mix. I'll remind you on Wednesday to send Laura your partner's contact.", note: note(), done: true })],
  [/\/icebreaker$/, () => ({ opener: "Hi Laura! We were both at Singularu in 2022. Which campaign from back then would you do again?", via: "guia" })],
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

export function installGuide() {
  document.documentElement.dataset.guia = "";
  const real = window.fetch.bind(window);
  const said: Finding["messages"] = [];
  let typing = false;

  window.fetch = async (input, init) => {
    const url = String(input), path = url.split("?")[0];
    const canned = CLAUDE.find(([re]) => re.test(path));
    if (canned) { await wait(1300); return json(canned[1]()); }
    if (!path.includes(`/find/${ME}`)) return real(input, init);
    // Gerardo: lo que le escribes y lo que contesta se quedan en este marco.
    let res: Response;
    if (path.endsWith(`/${GERARDO}/messages`)) {
      said.push({ mine: true, at: new Date().toISOString(), text: JSON.parse(String(init?.body)).text });
      typing = true;
      setTimeout(() => { typing = false; said.push({ mine: false, simulated: true, at: new Date().toISOString(), text: "Perfect, I'm coming over. I'm wearing a blue shirt." }); }, 1900);
      res = await real(path.replace(`/${GERARDO}/messages`, ""));
    } else res = await real(input, init);
    if (!res.ok || !said.length) return res;
    const list: Finding[] = await res.json();
    return json(list.map((f) => (f.person.id === GERARDO && f.status === "accepted" ? { ...f, typing, messages: [...f.messages, ...said] } : f)));
  };

  Object.assign(window, { SpeechRecognition: FakeSpeech });
  // Abierto desde un móvil por la red local no hay https: ni micrófono, ni portapapeles, ni randomUUID.
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (s: string) => { await window.top?.navigator.clipboard?.writeText(s).catch(() => {}); } } });
  // Sin foco dentro del marco: no sale el teclado del móvil y las teclas siguen moviendo la demo.
  HTMLElement.prototype.focus = () => {};
  window.addEventListener("keydown", (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    window.top?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, repeat: e.repeat }));
  }, true);
}
