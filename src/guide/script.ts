import type { Stage } from "./stage";

export const ME = "demo-sergio", REMEDIOS = "R026";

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
  /** Llegando desde la anterior con la flecha: en vez de `prep`, empieza arriba de la página y baja hasta su sitio a la vista. */
  enter?: (s: Stage) => Promise<unknown>;
  /** Llegando desde la anterior con la flecha, hace ya su primer paso. */
  auto?: boolean;
  /** Un clic, un paso. Si devuelve `false`, el siguiente clic repite este paso; si devuelve `"next"`, pasa ya a la sección siguiente. */
  beats: Beat[];
  /** El toque que lleva a la sección siguiente. Solo se ve: la siguiente entra desde su escenario. */
  leave?: Beat;
  /** Si se llega desde la anterior, sigue con lo que ha pasado en ella. */
  keep?: boolean;
}

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

const MIC = '[aria-label="Record a voice note"]', SEND = '[aria-label="Send voice note"]';

/**
 * Lo único que hace a mano quien enseña la demo: tocar el micro y hablar (Claude y el dictado son los de verdad).
 * La flecha envía lo dicho y se queda en el chat por si quiere seguir hablando; cuando no hay nada que enviar, termina.
 * Si nadie ha hablado, lo dice la demo con la frase de siempre.
 */
const talk = (text: string, after?: (s: Stage) => Promise<unknown>): Beat => async (s) => {
  const send = async () => { await s.tap(SEND); await s.find(`${MIC}, .ob-end button`, undefined, 45000); return false; };
  if (s.has(SEND)) return send();
  // Nadie ha hablado: la demo dicta la frase y la envía en el mismo toque.
  if (!s.has(".msg-user")) { await s.dictate(MIC, text); await pause(1500); return send(); }
  if (!after) return "next"; // sin nada que enseñar al cerrar: la sección siguiente entra desde su escenario
  if (s.has(".ob-end button")) await s.tap(".ob-end button");
  else await s.tap(".ob-head button", /^Finish now/);
  return after(s);
};

/** Lo que se sabe de él y qué se comparte: la tarjeta entera, un poco por debajo del centro. */
const consent = (smooth: boolean) => async (s: Stage) => {
  (await s.find(".lu-card:has(.lu-consent)")).style.scrollMarginTop = "32px";
  await s.show(".lu-card:has(.lu-consent)", { smooth, block: "center" });
};

const say = async (who: Stage, text: string, ms = 35) => {
  // Si la pantalla se repinta mientras escribe, lo escrito se pierde: se vuelve a escribir una vez.
  await who.type(".find-say input", text, ms);
  if (!who.has(".find-say button")) await who.type(".find-say input", text, ms);
  await who.tap(".find-say button");
};

export const SECTIONS: Section[] = [
  {
    title: "Before signing up", scene: "sala", to: "", ready: ".lu-trial .lu-matches",
    // Empieza ya con la inscripción y quién más va a la vista: la cabecera del evento no hace falta enseñarla.
    prep: async (s) => { (await s.find(".lu-trial")).style.scrollMarginBottom = "16px"; await s.show(".lu-trial", { smooth: false, block: "end" }); },
    beats: [],
    leave: (s) => s.point(".lu-trial .lu-btn"),
  },
  {
    title: "First time in", scene: "sala", to: "", ready: ".lu-consent .lu-mic",
    prep: consent(false), enter: consent(true),
    beats: [
      async (s) => { await s.tap(".lu-mic"); await s.find(MIC); },
      // Con lo dicho ya enviado, la flecha lleva directa a con quién coincide.
      talk("I lived in London for two years and did an Erasmus in Bologna in 2016. I climb, I surf, and I was at San Fermín in 2022."),
    ],
    leave: (s) => s.point(".lu-consent .lu-btn", /^Accept/),
  },
  {
    title: "Who you have in common", scene: "sala", to: "", ready: ".lu-matches",
    prep: (s) => s.show(".lu-between", { text: /^Who you match with/, smooth: false }),
    beats: [
      // Directo a la primera de las tres que recomienda.
      async (s) => {
        await s.tap(".lu-matches button", /Remedios B\./);
        await s.find(".sheet-name", /^Remedios/); // la ficha se enseña desde arriba, con la foto entera
      },
    ],
    // «Find Remedios»: la sección siguiente abre su móvil al lado, con el aviso de que Sergio la busca.
    leave: (s) => s.point("button", /^Find Remedios/),
  },
  {
    title: "Finding Remedios", scene: "dos-remedios", to: `/ver/buscar/${REMEDIOS}`, ready: ".find-pulse",
    pair: { id: REMEDIOS, name: "Remedios", ready: ".incoming[open]" },
    beats: [
      // Un toque y sigue solo: acepta, se dicen dónde están, se juntan, hablan y se confirman con el código hasta los +10 puntos.
      async (s, g) => {
        await g.tap(".incoming-act .yes"); await Promise.all([s.find(".find-say"), g.find(".find-say")]);
        await say(s, "I'm at the coffee bar", 8); await g.find(".find-them", /coffee bar/);
        await say(g, "Coming over. I'm in a blue shirt.", 8); await s.find(".find-them", /blue shirt/);
        await pause(1500); // que dé tiempo a leer la conversación
        await s.tap("button", /^We're together now/); await Promise.all([s.find("button", /^We've talked/), g.find("button", /^We've talked/)]);
        await pause(800);
        await Promise.all([s.tap("button", /^We've talked/), g.tap("button", /^We've talked/)]);
        const code = (await g.find(".meet-mine b", /\d{4}/)).textContent!; // se lo lee Remedios de su pantalla
        await s.find("#pin"); await pause(600);
        await s.type("#pin", code, 200);
        await Promise.all([s.find(".meet-won"), g.find(".meet-won")]);
      },
    ],
    leave: (s) => s.point("a, button", /^Say what we talked about/), // es un enlace, no un botón
  },
  {
    title: "What you talked about", scene: "hablado-remedios", to: `/ver/hablado/${REMEDIOS}`, ready: ".ob-chat .msg-ai",
    // Llegando con la flecha, todo seguido: la nota de voz y la respuesta de Claude.
    auto: true,
    beats: [
      async (s) => {
        await s.dictate(MIC, "We talked about UPV, data analytics and a new project. I'll send Remedios our sales data on Wednesday.");
        await pause(1500);
        await s.tap(SEND); // al enviar va la frase entera
        await s.find(".ob-end button", undefined, 20000);
      },
      // Sin pararse en la nota: se guarda y se ve ya con quién has hablado y lo pendiente.
      async (s) => {
        await s.tap(".ob-end button");
        await s.tap("button", /^Save$/);
        await s.find(".met");
        await s.show(".me-h2", { text: /^Your people/ });
      },
    ],
  },
  {
    title: "The organizer", desktop: true, scene: "recordatorio-remedios", keep: true, to: "/organizador", ready: ".or-hero",
    beats: [
      (s) => s.tap(".or-btn", /^Copy summary/),
      (s) => s.show(".or-map-head"),
    ],
  },
];
