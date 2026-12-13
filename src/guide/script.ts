import type { Stage } from "./stage";

export const ME = "demo-sergio", GERARDO = "R081", LAURA = "R183";

export interface Section {
  title: string;
  scene: string;
  /** Lo que se abre detrás de #/luma. */
  to: string;
  /** Hasta que esto no está en pantalla no se enseña la sección. */
  ready: string;
  /** Coloca la pantalla antes de enseñarla. */
  prep?: (s: Stage) => Promise<unknown>;
  /** Un clic, un paso. */
  beats: ((s: Stage) => Promise<unknown>)[];
  /** El toque que lleva a la sección siguiente. Solo se ve: la siguiente entra desde su escenario. */
  leave?: (s: Stage) => Promise<unknown>;
  /** Si se llega desde la anterior, sigue con lo que ha pasado en ella. */
  keep?: boolean;
}

const MIC = '[aria-label="Record a voice note"]', SEND = '[aria-label="Send voice note"]';

export const SECTIONS: Section[] = [
  {
    title: "Before signing up", scene: "antes", to: "/antes", ready: ".before-row",
    beats: [
      (s) => s.show(".before"),
      async (s) => {
        await s.tap(".before-row button", /^Marketing/);
        await s.tap(".before-row button", /^Singularu/);
        await s.show(".before");
      },
    ],
    leave: (s) => s.point(".before-end button"),
  },
  {
    title: "First time in", scene: "nuevo", to: "/onboarding", ready: ".ob-consent",
    beats: [
      async (s) => { await s.tap("button", /^Accept and start/); await s.find(MIC); },
      (s) => s.dictate(MIC, "I lived in London for two years and did an Erasmus in Bologna in 2016."),
      async (s) => { await s.tap(SEND); await s.find(".ob-end button"); },
      async (s) => { await s.tap(".ob-end button"); await s.find(".ob-summary"); },
    ],
    leave: (s) => s.point(".ob-actions .btn"),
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
    title: "Finding Gerardo", scene: "encontraros", to: `/ver/buscar/${GERARDO}`, ready: ".find-say",
    beats: [
      async (s) => { await s.type(".find-say input", "I'm at the coffee bar"); await s.tap(".find-say button"); },
      async (s) => { await s.tap("button", /^We're together now/); await s.find("button", /^We've talked/); },
      async (s) => { await s.tap("button", /^We've talked/); await s.find(".mock-note", /\d{4}/); },
      async (s) => {
        const code = (await s.find(".mock-note", /\d{4}/)).textContent!.match(/\d{4}/)![0];
        await s.type("#pin", code, 260);
        await s.find(".meet-won");
      },
    ],
  },
  {
    title: "What you talked about", scene: "hablado", to: `/ver/hablado/${LAURA}`, ready: ".ob-chat .msg-ai",
    beats: [
      (s) => s.dictate(MIC, "We talked about the Erasmus in Bologna, padel and her next project. I'll send her my partner's contact on Wednesday."),
      async (s) => { await s.tap(SEND); await s.find(".ob-end button"); },
      async (s) => { await s.tap(".ob-end button"); await s.find(".ob-summary"); },
    ],
  },
  {
    title: "Was it useful?", scene: "recordatorio", to: "", ready: ".host-reminder",
    prep: (s) => s.show(".lu-between", { text: /^Who you match with/, smooth: false }),
    beats: [
      async (s) => { await s.tap("button", /^My Coincide/); await s.find(".useful"); await s.show(".met"); },
      (s) => s.tap(".useful button", /^Yes/),
    ],
  },
  {
    title: "The organizer", scene: "recordatorio", keep: true, to: "/organizador", ready: ".or-hero",
    beats: [
      (s) => s.tap(".or-btn", /^Copy summary/),
      (s) => s.show(".or-map-head"),
    ],
  },
];
