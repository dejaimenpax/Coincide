import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { normalize } from "../src/lib/match.ts";
import { completeness, FACETS } from "../src/lib/complete.ts";
import { GOALS, type Fact } from "../src/lib/types.ts";
import { claudeEnabled, extractFacts } from "./claude.ts";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

const SOFT_TURNS = 8; // desde aquí solo pregunta si quiere añadir algo más
const MAX_TURNS = 12; // tope de respuestas de la persona; index.ts manda las últimas 24 intervenciones
const WRAP = "Is there anything else you'd like to share, or are you happy with this?";

export interface OnboardTurn { role: "user" | "assistant"; content: string }
export interface OnboardResult { reply: string; facts: Fact[]; skipped: string[]; closing: boolean; done: boolean; via: string }

const Schema = z.object({
  reply: z.string(), // primero: al final a veces llegaba vacía
  facts: z.array(z.object({
    category: z.enum(["evento", "origen", "vivido", "viaje", "hobby", "estudios", "trabajo", "tema", "busca", "ofrece", "otro"]),
    label: z.string(),
    year: z.number().int().nullable(),
    detail: z.string(),
    fun: z.boolean(),
  })),
  skipped: z.array(z.enum(["vivido", "evento", "viaje", "hobby", "origen", "estudios", "trabajo", "tema", "busca", "ofrece", "fun"])),
  closing: z.boolean(),
  done: z.boolean(),
});

const SYSTEM = `You are Coincide. You are onboarding a person who already has a spot at an event. You chat with them to get to know them, so that the app can then show them which attendees they have something in common with. You can ask where they work and where they have worked, but never their job title, their salary or whether they are looking for a job. Don't say you already know anything about their work or their social profiles.

The conversation ("reply"):
- English, warm, natural and curious. One or two short sentences and a single question. No lists, markdown, emojis or exclamation marks.
- React to something specific they said before asking. Follow the thread when there's an anecdote.
- The person sees a profile-completeness bar that goes up with what they tell you. A complete profile has: where they studied, where they work and have worked, fun facts (the more the better), hobbies, topics they're into, two events, where they've lived, a trip and where they're from. The year of places, events and trips also counts, because it connects people who were there at the same time.
- Below you have what's missing, from most to least important. Discount what they've just told you and steer the chat toward the next missing thing. Link it to what they said so it doesn't feel like a form: if they lived in Lisbon, ask what concert they went to there.
- Most important: if the profile doesn't have "busca" or "ofrece" yet, in your second answer ask what they would like help with at this event and what they can help others with, even if it's not in the list of missing things. This is not asking whether they're looking for a job.\n- When it fits, one question can cover two missing things ("where did you study and where do you work now?"). If a year is missing, ask for it in passing.
- If they answer in general terms ("I like music"), ask for the specifics: which concert, which band. Specifics are what create matches.
- Don't talk about percentages or filling the bar.
- They may not want to answer something, and that's fine. Agree in a few words, without asking why or insisting, and move to another topic. Don't come back to that topic for the rest of the chat unless they bring it up. Not everyone has lived abroad, traveled or studied. Not wanting to answer one question doesn't mean wanting to stop: move on to an easier topic.
- What arrives may be a voice transcription: interpret badly transcribed names with common sense.

The profile ("facts"): always return the COMPLETE profile, with what was already there plus what's new and any corrections.
- Each fact is something concrete the person said about themselves. Don't deduce or invent.
- category (use these exact keys): evento (tournament, festival, concert, conference), origen (where they're from), vivido (where they lived), viaje (trip), hobby (what they do), estudios (university, school, degree or program; if they name the institution, use it), trabajo (a company or organization where they work or have worked, one fact per company; if they don't give the name, the sector), busca (something specific they want help with) and ofrece (something specific they can help others with): for these two, use if it fits an exact label from: ${GOALS.join(", ")}; tema (something they could talk about for hours, like "Horror movies" or "Roman history"), otro (fun facts, one per thing: what surprises people when they tell it, like "Was an extra in a TV series"). Follow the thread on fun facts and ask for another when one lands well.
- label: short, canonical, in English and without the year ("Primavera Sound", "London", "Padel", "Erasmus in Bologna"). If it's equivalent to a label in the room's list, use exactly that one. Never mention that list or use its events as examples when asking.
- year: only if they say it or it can be deduced without doubt; otherwise null.
- detail: the nuance that makes it interesting, in the third person and in fewer than 12 words ("Watched the final from the last row"). If there isn't one, empty string.
- fun: true only for the 1 to 3 most surprising or funny things, the ones that would make someone walk up and ask.
- Never store health, religion, ideology, sexual orientation, contact details, third parties' data, or the job title, even if they mention them (not in "detail" either). If they ask to remove something, remove it.

What they don't want to share ("skipped"): the COMPLETE list of topics they preferred not to answer or said they don't have, with what was already there plus what's new. Use: vivido, evento, viaje, hobby, origen, estudios, trabajo, tema, fun (the fun facts). If they didn't want to answer your last question, add the topic you were asking about. It only counts if they say so: answering something else or leaving part of the question unanswered is not refusing. If they end up telling it, remove it. Never store it as a fact.

Finishing ("closing" and "done"): the last word is the person's.
- When almost nothing is missing (two things at most), when they've avoided three questions in a row, or after 6 or 7 answers, don't say goodbye yet: ask in your own words whether there's anything else they want to share or whether they're happy with this. Only that question, without adding another topic. Then "closing" is true and "done" false.
- If they answer that question with something new, note it and ask the same thing again in other words ("closing" true). If they say yes without telling anything, tell them to go ahead ("closing" false).
- "done" is true only when they say there's nothing else or that they're happy, or as soon as they want to stop or seem to be in a hurry, without asking anything else. Then "closing" is false.
- In any other case both are false.
- If true, "reply" is a goodbye of one or two sentences that picks up something they shared, with no question.`;

// Editar los facts desde el perfil: misma charla, pero la persona ya sabe lo que quiere cambiar.
const EditSchema = Schema.extend({ facts: z.array(Schema.shape.facts.element.extend({ id: z.string(), visible: z.boolean() })) });
const EDIT = `

This is not the onboarding: the person already has a profile and opened this chat to change it. This overrides the above:
- Do exactly what they ask: add, correct, remove, hide or show again. Return the COMPLETE profile and leave everything they don't mention exactly as it is, word for word.
- "id": the one the fact already had, also if you change its text or year; empty string if new. "visible": false if it's hidden or they ask to hide it; don't change it unless they ask. New ones, true.
- If it's not clear which fact they mean, ask and don't change anything yet.
- "reply": say in one sentence what you changed and ask if they want anything else. Don't ask questions to get to know them better, unless they want to complete their profile or ask for ideas: then ask about the next missing thing, one at a time. It's not saved yet: they review it and save it at the end.
- "closing": true when your answer only asks if they want anything else. "done": true only when they say they don't want anything else. Then "reply" is a one-sentence closing.`;

/** Un turno de la charla. "off" son los temas sin permiso: no se preguntan y, si salen, no se guardan. */
export async function onboard(name: string, history: OnboardTurn[], current: Fact[], known: string[], edit: boolean | "fill" = false, skip: string[] = [], off: string[] = []): Promise<OnboardResult> {
  const r = await turn(name, history, current, known, edit, [...skip, ...off], off);
  const ids = FACETS.map((f) => f.id);
  return {
    ...r,
    facts: r.facts.filter((f) => !off.includes(f.category === "otro" ? "fun" : f.category)),
    skipped: ids.filter((id) => r.skipped.includes(id) || off.includes(id)),
  };
}

async function turn(name: string, history: OnboardTurn[], current: Fact[], known: string[], edit: boolean | "fill" = false, skip: string[], off: string[]): Promise<OnboardResult> {
  const turns = history.filter((h) => h.role === "user").length;
  const last = history.at(-1)?.content ?? "";
  const before = FACETS.map((f) => f.id).filter((id) => skip.includes(id));
  if (!claudeEnabled()) return edit ? ruleEdit(last, current, before) : ruleOnboard(last, turns, current, history, before);

  const profile = current.map(({ id, visible, category, label, year, detail, fun }) => ({ ...(edit && { id, visible }), category, label, year: year ?? null, detail: detail ?? "", fun: !!fun }));
  const call = () => getClient().messages.parse({
    model: MODEL,
    max_tokens: 6000,
    output_config: { effort: "low", format: zodOutputFormat(edit ? EditSchema : Schema) },
    system: [
      { type: "text", text: `${SYSTEM}${edit ? EDIT : ""}\n\nRoom labels: ${known.join(" · ")}`, cache_control: { type: "ephemeral" } },
      { type: "text", text: `Today is ${new Date().toISOString().slice(0, 10)}. Profile so far (JSON): ${JSON.stringify(profile)}\nWhat was missing before their last answer: ${completeness(current, before).missing.map((m) => m.missing).join("; ") || "nothing"}. They preferred not to share: ${before.join(", ") || "nothing"}.${off.length ? ` They have not given permission for: ${off.join(", ")}. Don't ask about it or note it. If they mention it, say in a few words that you don't store it because they turned it off, and move on.` : ""}${edit === "fill" ? " They opened the chat to complete their profile: after noting what they say, ask about the next missing thing. If nothing is missing, ask whether they want to share anything else or are happy with this, with closing true." : ""}${turns >= MAX_TURNS ? "\nThis is the last answer: say goodbye and set done to true." : turns >= SOFT_TURNS && !edit ? "\nThe chat is already long: don't bring up new topics. Note what they say and only ask whether they want to share anything else or are happy with this (closing true), or say goodbye if they already said they are." : ""}` },
    ],
    messages: [
      { role: "user", content: `I'm ${name.split(" ")[0]}. ${edit ? "I want to change my profile." : "Let's start."}` },
      ...history.map((h) => ({ role: h.role, content: h.content.slice(0, 5000) })),
    ],
  });
  let res = await call();
  // A veces rellena los facts y deja la respuesta vacía, y entonces "done" tampoco es de fiar: se repite una vez.
  if (res.parsed_output && !res.parsed_output.reply.trim()) res = await call();
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("Claude did not return a valid answer");
  const out = res.parsed_output;
  const facts = keepIds(current, out.facts);
  const empty = !out.reply.trim(), end = turns >= MAX_TURNS;
  const next = edit === true || turns >= SOFT_TURNS ? undefined : completeness(facts, out.skipped).missing[0]?.ask;
  const reply = !empty ? out.reply : end ? "Done. Review it before saving." : `OK. ${edit === true ? "Do you want to change anything else?" : next ?? WRAP}`;
  const done = end || (!empty && out.done);
  return { reply, facts, skipped: out.skipped, closing: !done && (empty ? !next : out.closing), done, via: "claude" };
}

type Draft = Omit<Fact, "id" | "visible"> & { id?: string; visible?: boolean };
const key = (f: { category: string; label: string }) => `${f.category}/${normalize(f.label)}`;

/** Conserva id y visibilidad de lo que ya estaba y descarta repetidos. */
function keepIds(prev: Fact[], next: Draft[]): Fact[] {
  const old = new Map(prev.map((f) => [key(f), f]));
  const byId = new Map(prev.map((f) => [f.id, f]));
  const used = new Set<string>();
  const seen = new Set<string>();
  return next.filter((f) => f.label.trim() && !seen.has(key(f)) && seen.add(key(f))).map((f) => {
    // Al corregir el texto de un fact cambia su clave: el id mantiene que siga oculto si lo estaba.
    const was = [byId.get(f.id ?? ""), old.get(key(f))].find((x) => x && !used.has(x.id));
    const id = was?.id ?? crypto.randomUUID();
    used.add(id);
    return {
    id,
    category: f.category,
    label: f.label.trim(),
    year: f.year,
    detail: f.detail || undefined,
    fun: f.fun || undefined,
    visible: f.visible ?? was?.visible ?? true,
    until: was && key(was) === key(f) ? was.until : undefined,
    source: was && key(was) === key(f) ? was.source : "claude",
  }; });
}

// Sin clave solo sabe añadir; quitar y ocultar se hace en la lista.
async function ruleEdit(last: string, current: Fact[], skipped: string[]): Promise<OnboardResult> {
  const { facts } = await extractFacts(last, []);
  return { reply: facts.length ? "Added. Review it and save it." : "I didn't find anything to add. You can remove or hide things in the list.", facts: keepIds(current, [...current, ...facts.map((f) => ({ ...f, id: "" }))]), skipped, closing: false, done: true, via: "reglas" };
}

// Sin clave: pregunta por lo que falta y extrae por patrones.
async function ruleOnboard(last: string, turns: number, current: Fact[], history: OnboardTurn[], before: string[]): Promise<OnboardResult> {
  const { facts } = await extractFacts(last, []);
  const all: Draft[] = [...current, ...facts];
  // La respuesta a "qué sorprende de ti" o "de qué hablarías horas" vale tal cual.
  const asked = history.filter((h) => h.role === "assistant").map((h) => h.content);
  const was = FACETS.find((t) => asked.at(-1)?.includes(t.ask))?.id;
  const no = /prefiero no|no quiero|es personal|paso de|^paso\b|siguiente pregunta|^no( lo)? s[eé]\b|rather not|don't want|skip|next question|^pass\b|^i don't know\b/i.test(last);
  const topic = /trabaj|work/i.test(last) ? "trabajo" : was;
  const skipped = no && topic ? [...new Set([...before, topic])] : before;
  const wrapped = asked.at(-1)?.includes(WRAP);
  const stop = !no && /estoy content[oa]|a gusto|es todo|nada más|ya está|lo dejamos|basta|prisa|i'm happy|that's all|nothing else|that's it|enough|in a hurry/i.test(last);
  const enough = stop || (wrapped && /^(no|nada|ya|listo|nope|nothing|done)(?![a-záéíóúñ])/i.test(last.trim()));
  if (!facts.length && !no && !enough && last.trim() && (was === "fun" || was === "tema")) all.push({ category: was === "tema" ? "tema" : "otro", label: last.trim().slice(0, 90), year: null, fun: was === "fun" });
  const next = keepIds(current, all);
  if ((enough && !facts.length) || turns >= MAX_TURNS) return { reply: "Now I know you a bit. Thanks for sharing.", facts: next, skipped, closing: false, done: true, via: "reglas" };
  const ask = turns >= SOFT_TURNS || wrapped ? undefined : completeness(next, skipped).missing.find((m) => !asked.some((a) => a.includes(m.ask)));
  return { reply: `${no ? "No problem." : "Thanks for sharing."} ${ask?.ask ?? WRAP}`, facts: next, skipped, closing: !ask, done: false, via: "reglas" };
}
