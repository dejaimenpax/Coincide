import type { Stage } from "./stage";

export const ME = "demo-sergio", GERARDO = "R081";

type Beat = (s: Stage, other: Stage) => Promise<unknown>;

export interface Section {
  title: string;
  /** Con un segundo móvil al lado: el de esta persona, llevado igual que el de Sergio. */
  pair?: { id: string; name: string; ready: string };
  /** En una ventana de ordenador en vez de en un móvil. */
  desktop?: boolean;
  scene: string;
  /** Lo que se abre detrás de #/luma. */
  to: string;
  /** Hasta que esto no está en pantalla no se enseña la sección. */
  ready: string;
  /** Coloca la pantalla antes de enseñarla. */
  prep?: (s: Stage) => Promise<unknown>;
  /** Un clic, un paso. */
  beats: Beat[];
  /** El toque que lleva a la sección siguiente. Solo se ve: la siguiente entra desde su escenario. */
  leave?: Beat;
  /** Si se llega desde la anterior, sigue con lo que ha pasado en ella. */
  keep?: boolean;
}

const MIC = '[aria-label="Record a voice note"]', SEND = '[aria-label="Send voice note"]';

const say = async (who: Stage, text: string) => { await who.type(".find-say input", text, 35); await who.tap(".find-say button"); };

export const SECTIONS: Section[] = [
  {
    title: "Before signing up", scene: "sala", to: "", ready: ".lu-trial .lu-matches",
    beats: [(s) => s.show(".lu-between", { text: /^Who else is going/ })],
    leave: (s) => s.point(".lu-trial .lu-btn"),
  },
  {
    title: "First time in", scene: "sala", to: "", ready: ".lu-consent .lu-complete",
    prep: (s) => s.show(".lu-between", { text: /^Before showing you/, smooth: false }),
    beats: [
      async (s) => { await s.tap(".lu-complete"); await s.find(MIC); },
      (s) => s.dictate(MIC, "I lived in London for two years and did an Erasmus in Bologna in 2016. I climb, I surf, and I was at San Fermín in 2022."),
      async (s) => { await s.tap(SEND); await s.find(".ob-end button"); },
      async (s) => {
        await s.tap(".ob-end button");
        await s.find(".lu-known.new");
        await s.show(".lu-between", { text: /^Before showing you/, smooth: false });
      },
    ],
    leave: (s) => s.point(".lu-consent .lu-btn", /^Accept/),
  },
  {
    title: "Who you have in common", scene: "sala", to: "", ready: ".lu-matches",
    prep: (s) => s.show(".lu-between", { text: /^Who you match with/, smooth: false }),
    beats: [
      async (s) => { await s.tap("button", /^See everyone/); await s.find(".people .person"); await s.show(".hero-card"); },
      async (s) => {
        await s.tap(".people > button", /^See \d+ more/);
        await s.tap(".person", /Laura O\./);
        await s.find(".sheet-name", /^Laura/);
        await s.show(".sheet .group", { block: "nearest" }); // en pantallas bajas, lo que compartís queda debajo
      },
      async (s) => { await s.tap("button", /^How do I say hi/); await s.show(".opener", { block: "center" }); },
    ],
  },
  {
    title: "Saying no is easy", scene: "te-buscan", to: "", ready: ".incoming[open]",
    prep: (s) => s.show(".lu-between", { text: /^Who you match with/, smooth: false }),
    beats: [(s) => s.tap(".incoming-act button", /^Not now/)],
  },
  {
    title: "Finding Gerardo", scene: "dos-gerardo", to: `/ver/buscar/${GERARDO}`, ready: ".find-pulse",
    pair: { id: GERARDO, name: "Gerardo", ready: ".incoming[open]" },
    beats: [
      async (s, g) => { await g.tap(".incoming-act .yes"); await Promise.all([s.find(".find-say"), g.find(".find-say")]); },
      async (s, g) => {
        await say(s, "I'm at the coffee bar"); await g.find(".find-them", /coffee bar/);
        await say(g, "Coming over. I'm in a blue shirt."); await s.find(".find-them", /blue shirt/);
      },
      async (s, g) => { await s.tap("button", /^We're together now/); await Promise.all([s.find("button", /^We've talked/), g.find("button", /^We've talked/)]); },
      async (s, g) => { await Promise.all([s.tap("button", /^We've talked/), g.tap("button", /^We've talked/)]); await Promise.all([s.find("#pin"), g.find(".meet-mine b", /\d{4}/)]); },
      async (s, g) => {
        const code = (await g.find(".meet-mine b", /\d{4}/)).textContent!; // se lo lee Gerardo de su pantalla
        await s.type("#pin", code, 260);
        await Promise.all([s.find(".meet-won"), g.find(".meet-won")]);
      },
    ],
  },
  {
    title: "What you talked about", scene: "hablado-gerardo", to: `/ver/hablado/${GERARDO}`, ready: ".ob-chat .msg-ai",
    beats: [
      (s) => s.dictate(MIC, "We talked about the Erasmus in Bologna, padel and a new project. I'll send Gerardo my partner's contact on Wednesday."),
      async (s) => { await s.tap(SEND); await s.find(".ob-end button"); },
      async (s) => { await s.tap(".ob-end button"); await s.find(".ob-summary"); },
    ],
  },
  {
    title: "Was it useful?", scene: "recordatorio-gerardo", to: "", ready: ".host-reminder",
    prep: (s) => s.show(".lu-between", { text: /^Who you match with/, smooth: false }),
    beats: [
      async (s) => { await s.tap("button", /^My Coincide/); await s.find(".useful"); await s.show(".met"); },
      (s) => s.tap(".useful button", /^Yes/),
    ],
  },
  {
    title: "The organizer", desktop: true, scene: "recordatorio-gerardo", keep: true, to: "/organizador", ready: ".or-hero",
    beats: [
      (s) => s.tap(".or-btn", /^Copy summary/),
      (s) => s.show(".or-map-head"),
    ],
  },
];
