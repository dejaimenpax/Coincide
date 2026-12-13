import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { matchFacts } from "../src/lib/match.ts";
import type { Attendee } from "../src/lib/types.ts";
import { claudeEnabled } from "./claude.ts";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export interface AskTurn { role: "user" | "assistant"; content: string }
export interface AskResult { reply: string; people: { id: string; reason: string }[]; via: string }

const AskSchema = z.object({
  reply: z.string(),
  people: z.array(z.object({ id: z.string(), reason: z.string() })),
});

const SYSTEM = `You are Coincide's assistant inside a networking event. You help the person find, among the attendees, who to approach.

You receive the list of attendees with internal data about their work (sector, role, career, what they are looking for, whether they are hiring) and the personal matches we have already calculated with the person writing to you.

How to answer:
- Pick at most 3 people who meet the request. Among those who do, prioritize whoever has the most in common with the person (the matches are the hook to approach them).
- "reply": 1 or 2 sentences in English, warm and direct. No lists or markdown. If nobody fits, say so and suggest the closest option.
- "people[].reason": a short sentence that combines why they fit the request and what you have in common. E.g.: "Works in pharma and, like you, lived in London in 2019."
- Only talk about the sector in general (for example "works in the pharmaceutical industry"). Never mention their job title, position, level or company: the app doesn't show job titles so people don't feel intimidated. Don't invent anything that isn't in the data.
- Only use ids from the list.`;

function candidates(me: Attendee, others: Attendee[]) {
  return others.map((a) => ({
    id: a.id,
    nombre: a.name,
    trabajo: a.work ?? null,
    facts: a.facts.filter((f) => f.visible).map((f) => `${f.label}${f.year ? ` (${f.year})` : ""}`),
    en_comun_contigo: matchFacts(me.facts, a).map((m) => m.text),
  }));
}

export async function ask(me: Attendee, others: Attendee[], history: AskTurn[]): Promise<AskResult> {
  const last = history.filter((h) => h.role === "user").at(-1)?.content ?? "";
  if (!claudeEnabled()) return ruleAsk(me, others, last);

  const ctx = JSON.stringify(candidates(me, others));
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(AskSchema) },
    system: [
      { type: "text", text: SYSTEM },
      { type: "text", text: `Event attendees (JSON):\n${ctx}`, cache_control: { type: "ephemeral" } },
    ],
    messages: [
      { role: "user", content: `My name is ${me.name.split(" ")[0]}.` },
      { role: "assistant", content: "Hi! Tell me who you are looking for." },
      ...history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return ruleAsk(me, others, last);
  const ids = new Set(others.map((o) => o.id));
  return { ...res.parsed_output, people: res.parsed_output.people.filter((p) => ids.has(p.id)).slice(0, 3), via: "claude" };
}

// ---- Sin clave: búsqueda por palabras clave + sinónimos ----
const SYN: Record<string, string[]> = {
  farma: ["farmac", "pharma", "msl", "medical", "laborator", "biotec", "biosimilar", "ensayo", "cro", "clinic"],
  salud: ["salud", "hospital", "medic", "clinic", "sanit"],
  tecnologia: ["tecnolog", "software", "desarroll", "ingenier", "datos", "cto", "startup"],
  finanzas: ["banca", "banco", "finanz", "fintech", "inversion", "private equity", "fondo"],
  legal: ["abogad", "despacho", "legal", "compliance", "derecho"],
  marketing: ["marketing", "comunicacion", "marca"],
  ventas: ["ventas", "comercial", "account", "sdr", "bdr"],
  construccion: ["construc", "obra", "arquitect", "ingenieria"],
  contratando: ["contrat", "busca gente", "equipo"],
};
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function ruleAsk(me: Attendee, others: Attendee[], q: string): AskResult {
  const nq = norm(q);
  let terms: string[] = [];
  for (const [k, list] of Object.entries(SYN)) if (nq.includes(k) || list.some((t) => nq.includes(t))) terms.push(...list);
  if (!terms.length) terms = nq.split(/\W+/).filter((w) => w.length > 4);
  const scored = others
    .map((a) => {
      const w = a.work;
      const txt = norm(w ? `${w.sector} ${w.area} ${w.rol} ${w.trayectoria} ${nq.includes("contrat") ? w.contratando : ""}` : "");
      const fit = terms.filter((t) => txt.includes(t)).length;
      const matches = matchFacts(me.facts, a);
      return { a, fit, matches };
    })
    .filter((x) => x.fit > 0)
    .sort((x, y) => y.matches.length - x.matches.length || y.fit - x.fit)
    .slice(0, 3);
  if (!scored.length)
    return { reply: "I couldn't find anyone who fits that at this event. Try saying it another way.", people: [], via: "reglas" };
  const top = scored[0];
  const first = top.a.name.split(" ")[0];
  return {
    reply: top.matches.length
      ? `I found ${scored.length === 1 ? "one person" : `${scored.length} people`}. Start with ${first}: you have ${top.matches.length} ${top.matches.length === 1 ? "thing" : "things"} in common.`
      : `I found ${scored.length === 1 ? "one person" : `${scored.length} people`} who fit.`,
    people: scored.map(({ a, matches }) => ({
      id: a.id,
      reason: `${a.work?.sector ? `Works in ${a.work.sector.toLowerCase()}` : "Fits what you are looking for"}${matches.length ? ` and ${matches[0].text.charAt(0).toLowerCase()}${matches[0].text.slice(1)}` : ""}.`,
    })),
    via: "reglas",
  };
}
