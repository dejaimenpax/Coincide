import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Category, Fact } from "../src/lib/types.ts";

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

const EXTRACT_SYSTEM = `You are the onboarding assistant of Coincide, an app for professional events that helps people find each other through personal things they have in common (not through their job).

From the person's text, extract "facts": concrete, personal facts that could match another person's. Rules:
- Categories (use these exact keys): evento (a specific event they went to: tournament, festival, conference, marathon...), origen (where they are from), vivido (city or country where they lived), viaje (place they visited), hobby (hobby or sport), estudios (Erasmus, exchange, a specific school or program), trabajo (company or organization where they work or have worked, never the job title), tema (something they love talking about but don't practice as a hobby), otro.
- label: short and canonical, in English, capitalized and without the year: "Mutua Madrid Open", "London", "Padel", "Erasmus in Bologna".
- year only if the person says it or it can be deduced without doubt; otherwise null.
- If a fact is equivalent to one in the list of facts that already exist at the event, use exactly that label so they match.
- Don't include the job title, salary or whether they are looking for a job. Nothing the person hasn't said.
- At most 10 facts.`;

export async function extractFacts(text: string, known: string[]) {
  if (!claudeEnabled()) return { facts: ruleExtract(text), via: "reglas" };
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(ExtractSchema) },
    system: EXTRACT_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Facts that already exist at the event: ${known.slice(0, 200).join(" · ") || "(none)"}\n\nThe person's text:\n"""${text.slice(0, 4000)}"""`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return { facts: ruleExtract(text), via: "reglas" };
  return { facts: res.parsed_output.facts.map(toFact("claude")), via: "claude" };
}

const IceSchema = z.object({ why: z.string(), opener: z.string() });

export async function icebreaker(body: { myName?: string; otherName: string; shared: string[] }) {
  const { otherName, shared } = body;
  if (!shared?.length) return { opener: `Hi ${otherName}! What brings you to this event?`, via: "reglas" };
  if (!claudeEnabled()) return { opener: ruleOpener(otherName, shared[0]), via: "reglas" };
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(IceSchema) },
    system:
      "In English. why: in one sentence, why it's worth you two talking; if one can help the other, start with that. Don't invent anything. opener: ONE sentence, natural and friendly, to start an in-person conversation at a professional event, based on what two people have in common. At most 25 words. No job titles and no LinkedIn-speak. End with an open question.",
    messages: [{ role: "user", content: `I am walking up to ${otherName}. What we have in common:\n- ${shared.join("\n- ")}` }],
  });
  return { opener: res.parsed_output?.opener ?? ruleOpener(otherName, shared[0]), why: res.parsed_output?.why, via: "claude" };
}

function ruleOpener(name: string, shared: string) {
  return `Hi ${name}! I saw on Coincide that ${shared.charAt(0).toLowerCase() + shared.slice(1)}. How was it for you?`;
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
  const cap = (s: string) => s.trim().replace(/^(el|la|los|las|the)\s+/i, "").replace(/^\w/, (c) => c.toUpperCase());
  const yearOf = (s: string) => {
    const m = s.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
    return m ? Number(m[1]) : null;
  };
  const clean = (s: string) => cap(s.replace(/\b(en|el año|in)?\s*(19|20)\d{2}\b/g, "").replace(/\s+/g, " ").trim());
  for (const raw of sentences) {
    const s = raw.trim();
    let m;
    if ((m = s.match(/\b(?:soy de|nac[ií] en|i'm from|i am from|born in)\s+(.+)/i))) out.push({ category: "origen", label: clean(m[1]), year: null });
    else if ((m = s.match(/\b(?:viv[ií]|he vivido|estuve viviendo|lived|have lived|used to live)\s+(?:(?:\w+\s+)?(?:a[ñn]os|years?)\s+)?(?:en|in)\s+(.+)/i))) out.push({ category: "vivido", label: clean(m[1]), year: yearOf(s) });
    else if ((m = s.match(/\berasmus\s+(?:en\s+|in\s+)?(.+)/i))) out.push({ category: "estudios", label: `Erasmus in ${clean(m[1])}`, year: yearOf(s) });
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
      system: "You match what a person writes with topics that already exist at an event. For each entry, return exactly one of its candidates if it is the same thing (typos, synonyms, another language, with or without an article, shorter or longer name of the same place, event or hobby), or null if none is. A city is not its country or region, and an event is not a similar one.",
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

const ScoutSchema = z.object({ events: z.array(z.string()), areas: z.array(z.string()) });

/** Del texto del organizador, qué eventos anteriores y sectores de la lista encajan con su evento. Sin clave: null. */
export async function pickForEvent(description: string, events: string[], areas: string[]) {
  if (!claudeEnabled()) return null;
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(ScoutSchema) },
    system: "You help an event organizer find participants. From the description, pick from the lists the past events of the same style (their audience would fit) and the related professional sectors. Only use exact names from the lists.",
    messages: [{ role: "user", content: `Events: ${events.join(" · ")}\nSectors: ${areas.join(" · ")}\n\nDescription:\n"""${description}"""` }],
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
    system: "You help an event organizer adjust the list of recommended people. Return all the filters as they should end up: start from the current ones and change only what they ask. events: past events that count; areas: sectors to prioritize (if they ask to prioritize one sector, leave only that one); onlyAreas and onlyCities: limit to those; noAreas and noCities: exclude; removed: ids of people removed. Only use exact values from the lists. In reply, say in one short sentence, in English, what you changed, or why you can't: you can't filter by anything that isn't in the lists, and you can't send invitations.",
    messages: [{ role: "user", content: `Events: ${lists.events.join(" · ")}\nSectors: ${lists.areas.join(" · ")}\nCities: ${lists.cities.join(" · ")}\n\nCurrent filters: ${JSON.stringify(current)}\nPeople they see: ${shown.map((p) => `${p.id} ${p.name} (${p.area}, ${p.city})`).join(" · ")}\n\nRequest:\n"""${message}"""` }],
  });
  return res.parsed_output ?? null;
}
