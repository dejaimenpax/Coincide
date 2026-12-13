import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Category, Fact } from "../src/lib/types.ts";
import { sys, t } from "./i18n.ts";
import { normalize } from "../src/lib/match.ts";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

let client: Anthropic | null = null;
export function claudeEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

const CATS = ["evento", "origen", "vivido", "viaje", "hobby", "estudios", "trabajo", "tema", "busca", "ofrece", "otro"] as const;

const ExtractSchema = z.object({
  facts: z.array(
    z.object({
      category: z.enum(CATS),
      label: z.string(),
      year: z.number().int().nullable(),
    }),
  ),
});

const EXTRACT_SYSTEM = `Eres el asistente de onboarding de Coincide, una app para eventos profesionales que ayuda a la gente a encontrarse por cosas personales que tienen en común (no por su puesto de trabajo).

Del texto de la persona, saca "facts": hechos concretos y personales que puedan coincidir con los de otra persona. Reglas:
- Categorías: evento (un evento concreto al que fue: torneo, festival, congreso, maratón...), origen (de dónde es), vivido (ciudad o país donde vivió), viaje (sitio que visitó), hobby (afición o deporte), estudios (Erasmus, intercambio, colegio o programa concreto), trabajo (empresa u organización donde trabaja o ha trabajado, nunca el puesto), tema (algo de lo que le encanta hablar y no practica como afición), otro.
- label corto y canónico, en español, con mayúscula inicial y sin año: "Mutua Madrid Open", "Londres", "Pádel", "Erasmus en Bolonia".
- year solo si la persona lo dice o se deduce sin duda; si no, null.
- Si un fact equivale a uno de la lista de facts que ya existen en el evento, usa exactamente ese label para que coincidan.
- No incluyas el puesto, el sueldo ni si busca trabajo. Nada que la persona no haya dicho.
- Máximo 10 facts.`;

export async function extractFacts(text: string, known: string[]) {
  if (!claudeEnabled()) return { facts: ruleExtract(text), via: "reglas" };
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(ExtractSchema) },
    system: sys(EXTRACT_SYSTEM),
    messages: [
      {
        role: "user",
        content: `Facts que ya existen en el evento: ${known.slice(0, 200).join(" · ") || "(ninguno)"}\n\nTexto de la persona:\n"""${text.slice(0, 4000)}"""`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return { facts: ruleExtract(text), via: "reglas" };
  return { facts: res.parsed_output.facts.map(toFact("claude")), via: "claude" };
}

const IceSchema = z.object({ why: z.string(), opener: z.string() });

export async function icebreaker(body: { myName?: string; otherName: string; shared: string[] }) {
  const { otherName, shared } = body;
  if (!shared?.length) return { opener: t(`¡Hola ${otherName}! ¿Qué te ha traído a este evento?`, `Hi ${otherName}! What brought you to this event?`), via: "reglas" };
  if (!claudeEnabled()) return { opener: ruleOpener(otherName, shared[0]), via: "reglas" };
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(IceSchema) },
    system: sys(
      "En español de España. why: en una frase, por qué os interesa hablar; si uno puede ayudar al otro, empieza por eso. No inventes nada. opener: UNA frase, natural y cercana, para empezar una conversación en persona en un evento profesional, a partir de lo que dos personas tienen en común. Tutea. Máximo 25 palabras. Nada de puestos de trabajo ni frases de LinkedIn. Termina con una pregunta abierta."),
    messages: [{ role: "user", content: `Me acerco a ${otherName}. Lo que tenemos en común:\n- ${shared.join("\n- ")}` }],
  });
  return { opener: res.parsed_output?.opener ?? ruleOpener(otherName, shared[0]), why: res.parsed_output?.why, via: "claude" };
}

function ruleOpener(name: string, shared: string) {
  const s = shared.charAt(0).toLowerCase() + shared.slice(1);
  return t(`¡Hola ${name}! He visto en Coincide que ${s}. ¿Cómo fue tu experiencia?`, `Hi ${name}! I saw on Coincide that ${s}. How was it for you?`);
}

const toFact = (source: Fact["source"]) => (f: { category: Category; label: string; year: number | null }, i: number): Fact => ({
  id: `${Date.now().toString(36)}-${i}`,
  category: f.category,
  label: f.label,
  year: f.year,
  visible: true,
  source,
});

// Modo sin clave: patrones simples en español.
export function ruleExtract(text: string): Fact[] {
  const out: { category: Category; label: string; year: number | null }[] = [];
  const sentences = text.split(/[.\n;]+|(?:,|\s+y)\s+(?=(?:estuve|fui|viv[ií]|he vivido|he corrido|los domingos|soy|me gusta|me encanta|juego|hago|hice|he estado|nac[ií]|practico)\b)/i);
  const cap = (s: string) => s.trim().replace(/^(el|la|los|las)\s+/i, "").replace(/^\w/, (c) => c.toUpperCase());
  const yearOf = (s: string) => {
    const m = s.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
    return m ? Number(m[1]) : null;
  };
  const clean = (s: string) => cap(s.replace(/\b(en|el año)?\s*(19|20)\d{2}\b/g, "").replace(/\s+/g, " ").trim());
  for (const raw of sentences) {
    const s = raw.trim();
    let m;
    if ((m = s.match(/\b(?:soy de|nac[ií] en)\s+(.+)/i))) out.push({ category: "origen", label: clean(m[1]), year: null });
    else if ((m = s.match(/\b(?:viv[ií]|he vivido|estuve viviendo)\s+(?:\w+\s+a[ñn]os\s+)?en\s+(.+)/i))) out.push({ category: "vivido", label: clean(m[1]), year: yearOf(s) });
    else if ((m = s.match(/\berasmus\s+(?:en\s+)?(.+)/i))) out.push({ category: "estudios", label: `Erasmus en ${clean(m[1])}`, year: yearOf(s) });
    else if ((m = s.match(/\b(?:estuve en|fui a|fui al|he ido a|he estado en)\s+(.+)/i))) {
      const label = clean(m[1].replace(/^l\s+/, ""));
      const isEvent = /open|festival|summit|congreso|marat[oó]n|final|concierto|mundial|cool|sound|f1|gran premio|feria|world/i.test(label);
      out.push({ category: isEvent ? "evento" : "viaje", label, year: yearOf(s) });
    } else if ((m = s.match(/\b(?:me gusta(?:n)?|me encanta(?:n)?|juego al?|practico|hago)\s+(.+)/i)))
      for (const h of m[1].split(/\s+y\s+|,/)) if (h.trim()) out.push({ category: "hobby", label: clean(h), year: null });
  }
  return out.filter((f) => f.label.length > 1).slice(0, 10).map(toFact("usuario"));
}

// Prueba sin apuntarse: tarea corta y de alto volumen, así que va con el modelo barato.
const FAST_MODEL = process.env.CLAUDE_FAST_MODEL || "claude-haiku-5-5";
const PLACE: Category[] = ["origen", "vivido", "viaje"];
const MatchSchema = z.object({ matches: z.array(z.object({ i: z.number().int(), label: z.string().nullable() })) });
const matchCache = new Map<string, (string | null)[]>();

/**
 * Empareja lo que escribe alguien ("MadCool", "corro") con un tema que ya existe en la sala ("Mad Cool", "Running").
 * Solo puede devolver uno de los candidatos que se le dan (o null). Si falla, devuelve null y se usan las reglas.
 */
export async function matchToRoom(inputs: { category: Category; label: string }[], room: { category: Category; label: string }[]) {
  const cands = inputs.map((f) => room.filter((t) => (PLACE.includes(f.category) ? PLACE.includes(t.category) : t.category === f.category)).map((t) => t.label));
  const key = JSON.stringify([inputs, cands]);
  if (matchCache.has(key)) return matchCache.get(key)!;
  const none = inputs.map(() => null);
  if (!claudeEnabled() || cands.every((c) => !c.length)) return none;
  try {
    const res = await getClient().messages.parse({
      model: FAST_MODEL,
      max_tokens: 1000,
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: zodOutputFormat(MatchSchema) },
      system: "Emparejas lo que escribe una persona con temas que ya existen en un evento. Para cada entrada, devuelve exactamente uno de sus candidatos si es lo mismo (erratas, sinónimos, otro idioma, con o sin artículo, nombre más corto o más largo del mismo sitio, evento o afición), o null si ninguno lo es. Una ciudad no es su país ni su región, y un evento no es otro parecido.",
      messages: [{ role: "user", content: JSON.stringify(inputs.map((f, i) => ({ i, texto: f.label, candidatos: cands[i] }))) }],
    }, { timeout: 8000, maxRetries: 1 });
    const out = inputs.map((_, i) => {
      const l = res.parsed_output?.matches.find((m) => m.i === i)?.label;
      return l && cands[i].includes(l) ? l : null; // nunca algo que no esté en la lista
    });
    if (matchCache.size > 500) matchCache.clear();
    matchCache.set(key, out);
    return out;
  } catch (e) {
    console.error("matchToRoom", (e as Error).message);
    return none;
  }
}

const NEAR_OK: Record<string, Category[]> = {
  origen: PLACE, vivido: PLACE, viaje: PLACE, evento: ["evento"], hobby: ["hobby", "tema"], tema: ["hobby", "tema"],
  estudios: ["estudios"], busca: ["ofrece"], ofrece: ["busca"], // sin empresas: Claude no sabe el sector de casi ninguna
};
const NearSchema = z.object({ near: z.array(z.object({ i: z.number().int(), c: z.number().int(), es: z.string(), en: z.string() })) });
const nearCache = new Map<string, Fact["near"][]>();

/**
 * Para cada dato de la persona, qué temas de la sala se le parecen sin ser lo mismo (Berlín ~ Múnich, Primavera Sound ~ Mad Cool,
 * busca analítica ~ ofrece IA). Claude solo puede elegir candidatos de la lista. Sin clave o si falla, devuelve los facts como estaban.
 */
export async function addNear(facts: Fact[], room: Fact[]): Promise<Fact[]> {
  const cands = [...new Map(room.map((f) => [`${f.category}/${f.label}`, { category: f.category, label: f.label }])).values()];
  const mine = facts.map((f, i) => ({ i, f })).filter(({ f }) => f.visible && NEAR_OK[f.category]);
  if (!claudeEnabled() || !mine.length) return facts;
  const key = JSON.stringify([mine.map(({ i, f }) => [i, f.category, f.label, f.year]), cands]);
  let near = nearCache.get(key);
  if (!near) {
    // A cada dato, solo los candidatos de su familia y que no sean idénticos.
    const datos = mine.map(({ i, f }) => ({ i, categoria: f.category, label: f.label,
      candidatos: cands.flatMap((c, k) => NEAR_OK[f.category].includes(c.category) && normalize(c.label) !== normalize(f.label) ? [{ c: k, categoria: c.category, label: c.label }] : []) }))
      .filter((d) => d.candidatos.length);
    try {
      const res = await getClient().messages.parse({
        model: MODEL, // con el rápido salían parecidos forzados (escalada ~ pádel "por el agarre")
        max_tokens: 3000,
        output_config: { effort: "low", format: zodOutputFormat(NearSchema) },
        system: `Coincide junta a gente en un evento por lo que tiene en común. Los temas idénticos ya se emparejan solos; tú buscas PARECIDOS que alguien reconocería al momento como buena excusa para hablar.
Cada dato trae sus candidatos de la sala. Elige hasta 3 por dato, solo si el parecido es evidente y concreto:
- sitios: la misma ciudad con otro nombre no cuenta (ya se empareja); sí una ciudad y el país o la región donde está (Berlín y Alemania). Dos ciudades distintas NO, aunque estén cerca o compartan costa.
- eventos: del mismo tipo exacto (dos festivales de música, dos maratones, dos finales de fútbol). Una fiesta popular no es un festival.
- aficiones y temas: el mismo deporte en otra versión (pádel y tenis) o el mismo campo (marketing y marca y contenido).
- estudios: universidades o escuelas de la misma ciudad.
- busca/ofrece: lo que uno ofrece responde a lo que el otro busca (ofrecer marketing digital a quien busca marca y contenido; ofrecer inteligencia artificial a quien busca analítica de datos). Si son campos distintos, NO (marketing no sirve a quien busca inteligencia artificial). Prioriza estos: son lo más útil.
Categorías: origen es de donde es, vivido donde vivió, viaje un sitio que ya visitó, evento uno al que ya fue; busca y ofrece son de hoy. No cambies los tiempos.
Si dudas, no lo incluyas. Mejor dos parecidos claros que diez forzados.
es: una frase en español de España, tuteando, de 8 a 16 palabras, que nombre los dos datos y por qué encajan. Usa {nombre} para la otra persona. Ejemplos: "Tú viviste en Berlín y {nombre} es de Alemania"; "Tú fuiste al Primavera Sound y {nombre} al Mad Cool: los dos sois de festivales"; "{nombre} busca marca y contenido, y tú sabes de marketing digital".
en: la misma frase en inglés natural, también con {nombre}.`,
        messages: [{ role: "user", content: JSON.stringify(datos) }],
      }, { timeout: 15000, maxRetries: 1 });
      near = facts.map(() => undefined);
      for (const n of res.parsed_output?.near ?? []) {
        const f = facts[n.i], c = cands[n.c];
        // Nunca algo fuera de la lista, de otra familia de categorías o idéntico (eso ya lo emparejan las reglas).
        if (!f || !c || !NEAR_OK[f.category]?.includes(c.category) || normalize(c.label) === normalize(f.label) || !n.es.includes("{nombre}")) continue;
        if ((near[n.i] ??= []).length < 3) near[n.i]!.push({ category: c.category, label: c.label, es: n.es, en: n.en });
      }
      if (nearCache.size > 200) nearCache.clear();
      nearCache.set(key, near);
    } catch (e) {
      console.error("addNear", (e as Error).message);
      return facts;
    }
  }
  return facts.map((f, i) => ({ ...f, near: near![i] }));
}

const ScoutSchema = z.object({ events: z.array(z.string()), areas: z.array(z.string()) });

/** Del texto del organizador, qué eventos anteriores y sectores de la lista encajan con su evento. Sin clave: null. */
export async function pickForEvent(description: string, events: string[], areas: string[]) {
  if (!claudeEnabled()) return null;
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(ScoutSchema) },
    system: "Ayudas a quien organiza un evento a encontrar participantes. A partir de la descripción, elige de las listas los eventos anteriores del mismo estilo (su público encajaría) y los sectores profesionales afines. Usa solo nombres exactos de las listas.",
    messages: [{ role: "user", content: `Eventos: ${events.join(" · ")}\nSectores: ${areas.join(" · ")}\n\nDescripción:\n"""${description}"""` }],
  });
  return res.parsed_output ?? null;
}

const EditSearchSchema = z.object({
  reply: z.string(), events: z.array(z.string()), areas: z.array(z.string()), onlyAreas: z.array(z.string()), noAreas: z.array(z.string()),
  onlyCities: z.array(z.string()), noCities: z.array(z.string()), removed: z.array(z.string()),
});

/** Lo que pide el organizador por chat, convertido en los nuevos filtros de la búsqueda. Sin clave: null. */
export async function editSearch(message: string, current: object, lists: { events: string[]; areas: string[]; cities: string[] }, shown: { id: string; name: string; area: string; city: string }[]) {
  if (!claudeEnabled()) return null;
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(EditSearchSchema) },
    system: sys("Ayudas a quien organiza un evento a ajustar la lista de personas recomendadas. Devuelve todos los filtros tal y como deben quedar: parte de los actuales y cambia solo lo que pida. events: eventos anteriores que cuentan; areas: sectores a priorizar (si pide priorizar un sector, deja solo ese); onlyAreas y onlyCities: limitar a esos; noAreas y noCities: excluir; removed: id de personas quitadas. Usa solo valores exactos de las listas. En reply di en una frase corta, en español, qué has cambiado, o por qué no puedes: no se puede filtrar por nada que no esté en las listas, ni puedes enviar invitaciones."),
    messages: [{ role: "user", content: `Eventos: ${lists.events.join(" · ")}\nSectores: ${lists.areas.join(" · ")}\nCiudades: ${lists.cities.join(" · ")}\n\nFiltros actuales: ${JSON.stringify(current)}\nPersonas que ve: ${shown.map((p) => `${p.id} ${p.name} (${p.area}, ${p.city})`).join(" · ")}\n\nPetición:\n"""${message}"""` }],
  });
  return res.parsed_output ?? null;
}

const LabelsSchema = z.object({ items: z.array(z.object({ es: z.string(), en: z.string() })) });

/** Traduce etiquetas cortas al inglés. Los nombres propios (empresas, universidades, eventos, ciudades con nombre igual en inglés) se quedan igual. */
export async function translateLabels(labels: string[]): Promise<Record<string, string>> {
  const res = await getClient().messages.parse({
    model: process.env.CLAUDE_LABELS_MODEL || "claude-haiku-5-5",
    max_tokens: 8000,
    output_config: { format: zodOutputFormat(LabelsSchema) },
    system: "Translate each short profile label from Spanish to natural English, as it would appear on an English event app. Keep proper nouns (companies, universities, event names, brands) unchanged; use the English name of places when there is one (Londres → London, Sevilla → Seville). Use sentence case: capitalize only the first word and proper nouns (Product design, Data analytics, Trail running, University of Valencia). If a label is already English or doesn't need translation, return it unchanged. Return one item per input label, with es exactly as given.",
    messages: [{ role: "user", content: JSON.stringify(labels) }],
  });
  return Object.fromEntries((res.parsed_output?.items ?? []).filter((x) => labels.includes(x.es)).map((x) => [x.es, x.en]));
}
