import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Note, Step } from "../src/lib/types.ts";
import { claudeEnabled } from "./claude.ts";
import type { OnboardTurn } from "./onboard.ts";

// Charla con la IA después de hablar con alguien: de qué habéis hablado y en qué habéis quedado.
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());
const MAX_TURNS = 5;

export interface DebriefResult { reply: string; note: Note; done: boolean }

const Schema = z.object({
  reply: z.string(),
  summary: z.string(),
  topics: z.array(z.string()),
  steps: z.array(z.object({ id: z.string(), text: z.string(), owner: z.enum(["me", "other", "both"]), due: z.string().nullable(), theirs: z.string() })),
  done: z.boolean(),
});

const SYSTEM = `You are Coincide. A person has just talked to someone at an event and is telling you how it went. You help them not lose it: you note what they talked about and what they agreed to do. The summary is private, only the person writing to you sees it. Steps that belong to the other person, or to both, also reach the other person.

The conversation ("reply"):
- English, warm, natural and brief. One or two sentences and at most one question. No lists, markdown, emojis or exclamation marks.
- React to something specific they tell you.
- If they haven't said yet whether they agreed on anything, ask. If there is a plan without a date, you can ask when. Don't ask about anyone's job title or company.
- What arrives may be a voice transcription: interpret it with common sense.

The note: always return the COMPLETE note, with what was already there plus what's new and any corrections. Only what you've been told, without inventing names, dates or plans.
- summary: what they talked about, in one sentence of fewer than 20 words that starts with "You talked about".
- topics: 1 to 4 topics of one to three words, capitalized.
- steps: each thing someone agreed to do. "text" as an imperative, without the date and in fewer than 12 words, addressed to the person writing to you: "Send her the list of restaurants" if they do it, "Get the club's contact from him" if the other person does it, "Play padel together" if it's both. "owner": me (the person writing), other (the other person), both (the two of them). "due": date YYYY-MM-DD only if they say it or it can be deduced ("on Monday"); otherwise null. "id": the one it already had if it's an existing step; empty string if new.
- "theirs" in each step with owner other or both: the same step as an imperative, addressed to the other person and naming the person writing to you. If Ana writes "Get the club's contact from him", it's "Send Ana the club's contact"; "Play padel together" is "Play padel with Ana". Only the plan, no opinions and nothing else they told you. If owner is me, empty string.
- If the person writing says they want to talk to that person again, even if they didn't agree on anything, add a step with owner me to message them and talk again, and tell them they can message them from their profile.
- Otherwise, if they didn't agree on anything, steps is empty. Don't force it.
- Never store health, religion, ideology, sexual orientation or contact details, even if they mention them.

Finishing ("done"): true as soon as you know what they talked about and whether they agreed on anything, or if the person wants to stop. One or two answers are usually enough. If true, "reply" is a one-sentence closing, with no questions. If there are steps, say you'll remind them, and the other person too if any step is theirs.`;

export async function debrief(meName: string, otherName: string, history: OnboardTurn[], current: Note, today: string, received: Step[] = []): Promise<DebriefResult> {
  const turns = history.filter((h) => h.role === "user").length;
  if (!claudeEnabled()) return rules(history, turns, current, today);
  const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(Schema) },
    system: [
      { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
      { type: "text", text: `Today is ${weekday}, ${today}. ${meName.split(" ")[0]} is writing to you. They talked with ${otherName.split(" ")[0]}. Note so far (JSON): ${JSON.stringify(current)}${received.length ? `\nThe other person already noted these steps and the person writing already has them, don't repeat them in the note: ${JSON.stringify(received.map((s) => s.text))}` : ""}${turns >= MAX_TURNS ? "\nThis is the last answer: close and set done to true." : ""}` },
    ],
    messages: [
      { role: "user", content: "I just talked to this person." },
      ...history.map((h) => ({ role: h.role, content: h.content.slice(0, 5000) })),
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("Claude did not return a valid answer");
  const o = res.parsed_output;
  return { reply: o.reply.trim() || (turns >= MAX_TURNS ? "Done. Check the note before saving." : "Noted. Did you agree on anything else?"), note: cleanNote({ summary: o.summary, topics: o.topics, steps: o.steps.map((s) => ({ ...s, due: s.due ?? "", done: false })) }, current, today), done: (o.done && !!o.reply.trim()) || turns >= MAX_TURNS };
}

/** Mensaje corto para retomar la conversación. La persona lo revisa y lo envía ella. */
export async function followUp(meName: string, otherName: string, note?: Note): Promise<string> {
  const me = meName.split(" ")[0], other = otherName.split(" ")[0];
  const plain = `Hi ${other}, it's ${me}. We met at the event and I'd love to continue our chat. Would a coffee one of these days work for you?`;
  if (!claudeEnabled()) return plain;
  const res = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low" },
    system: "You write the message one person sends to another they talked to at an event. English, 2 or 3 sentences, natural, no exclamation marks, emojis or markdown. Say who you are, recall something you talked about and suggest talking again. Don't invent facts, topics, places or dates. Return only the message.",
    messages: [{ role: "user", content: `I'm ${me}, writing to ${other}. My note from our chat (JSON): ${JSON.stringify({ summary: note?.summary ?? "", topics: note?.topics ?? [], steps: note?.steps.map((s) => s.text) ?? [] })}` }],
  });
  const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  return res.stop_reason === "refusal" || !text ? plain : text;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (s: unknown): s is string => typeof s === "string" && DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Recorta, conserva id y estado de los pasos que ya estaban y pone fecha a los que no tienen (mañana). */
export function cleanNote(n: Note, prev: Note | null, today: string): Note {
  const old = new Map((Array.isArray(prev?.steps) ? prev.steps : []).filter((s) => s?.id).map((s) => [String(s.id), s]));
  const used = new Set<string>();
  return {
    summary: String(n.summary ?? "").trim().slice(0, 300),
    topics: (Array.isArray(n.topics) ? n.topics : []).map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 4),
    steps: (Array.isArray(n.steps) ? n.steps : []).filter((s) => String(s?.text ?? "").trim()).slice(0, 8).map((s): Step => {
      const was = old.get(s.id) && !used.has(s.id) ? old.get(s.id)! : null;
      const id = was?.id ?? crypto.randomUUID();
      used.add(id);
      return {
        id, text: String(s.text).trim().slice(0, 160), owner: ["me", "other", "both"].includes(s.owner) ? s.owner : "me",
        due: [s.due, was?.due].find(isDay) ?? addDays(today, 1), done: was?.done || s.done === true,
        theirs: String(s.theirs || was?.theirs || "").trim().slice(0, 160), ...(was?.dropped && { dropped: true }),
      };
    }),
  };
}

// Sin clave: dos preguntas fijas y la nota con las palabras de la persona.
function rules(history: OnboardTurn[], turns: number, current: Note, today: string): DebriefResult {
  const last = history.at(-1)?.content.trim() ?? "";
  if (turns === 1) return { reply: "Noted. Did you agree on anything?", note: { ...current, summary: last.slice(0, 200) }, done: false };
  const none = /^(no|nada|de momento no|que va|nothing|not really|nope)\b/i.test(last);
  const steps = none ? current.steps : [...current.steps, { id: "", text: last.slice(0, 160), owner: "both" as const, due: "", done: false }];
  return { reply: none ? "Perfect, what you talked about is saved." : "Noted. I'll remind you.", note: cleanNote({ ...current, steps }, current, today), done: true };
}
