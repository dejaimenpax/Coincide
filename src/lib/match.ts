import type { Attendee, Category, Fact } from "./types";

// Alias para que "Madrid Open" y "Mutua Madrid Open" cuenten como lo mismo.
const ALIASES: Record<string, string> = {
  "madrid open": "mutua madrid open",
  "open de madrid": "mutua madrid open",
  "bologna": "bolonia",
  "erasmus in bologna": "erasmus en bolonia",
  "madrid marathon": "maraton de madrid",
  "valencia marathon": "maraton de valencia",
  "road cycling": "ciclismo de carretera",
  "mutua madrid open de tenis": "mutua madrid open",
  "torneo de tenis de madrid": "mutua madrid open",
  "mwc": "mobile world congress",
  "mobile world congress barcelona": "mobile world congress",
  "mwc barcelona": "mobile world congress",
  "web summit": "web summit lisboa",
  "web summit lisbon": "web summit lisboa",
  "san fermin": "sanfermines",
  "san fermines": "sanfermines",
  "maraton madrid": "maraton de madrid",
  "rock n roll madrid maraton": "maraton de madrid",
  "london": "londres",
  "uk": "reino unido",
  "inglaterra": "reino unido",
  "united kingdom": "reino unido",
  "new york": "nueva york",
  "nyc": "nueva york",
  "usa": "estados unidos",
  "eeuu": "estados unidos",
  "ee uu": "estados unidos",
  "el camino de santiago": "camino de santiago",
  "padel": "padel",
  "correr": "running",
  "salir a correr": "running",
  "bici de carretera": "ciclismo de carretera",
  "ciclismo": "ciclismo de carretera",
  "f1 barcelona": "gran premio de f1 de barcelona",
  "gp de barcelona": "gran premio de f1 de barcelona",
  "gran premio de espana": "gran premio de f1 de barcelona",
};

export function normalize(label: string): string {
  let s = label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(19|20)\d{2}\b/g, "")
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/^(el|la|los|las|en|un|una|the|a|an|in)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return ALIASES[s] ?? s;
}

function art(label: string, prep: "en" | "a"): string {
  return `${prep === "en" ? "at" : "to"} ${label}`;
}

const PLACE: Category[] = ["origen", "vivido", "viaje"];

export interface Match {
  mine: Fact;
  theirs: Fact;
  score: number;
  text: string;
  strong: boolean;
}

function placeText(a: Fact, b: Fact, name: string): string {
  const x = b.label;
  const k = `${a.category}/${b.category}`;
  switch (k) {
    case "origen/origen": return `You're both from ${x}`;
    case "vivido/vivido": return `You've both lived in ${x}`;
    case "viaje/viaje": return `You've both been to ${x}`;
    case "origen/vivido": return `You're from ${x} and ${name} lived there`;
    case "vivido/origen": return `${name} is from ${x}, where you lived`;
    case "origen/viaje": return `${name} has been to ${x}, your hometown`;
    case "viaje/origen": return `${name} is from ${x}, where you traveled`;
    case "vivido/viaje": return `${name} traveled to ${x}, where you lived`;
    case "viaje/vivido": return `${name} lived in ${x}, where you traveled`;
    default: return `Connection with ${x}`;
  }
}

export function matchFacts(myFacts: Fact[], other: Attendee): Match[] {
  const name = other.name.split(" ")[0];
  const out: Match[] = [];
  const used = new Set<string>();
  for (const a of myFacts) {
    if (!a.visible) continue;
    const ka = normalize(a.label);
    if (!ka) continue;
    for (const b of other.facts) {
      if (!b.visible || used.has(b.id)) continue;
      if (normalize(b.label) !== ka) continue;
      const goal = (a.category === "busca" && b.category === "ofrece") || (a.category === "ofrece" && b.category === "busca");
      if (!goal && (a.category === "busca" || a.category === "ofrece")) continue; // buscar lo mismo no os ayuda
      const bothPlace = PLACE.includes(a.category) && PLACE.includes(b.category);
      const talk = (a.category === "tema" || b.category === "tema") && [a, b].every((f) => f.category === "tema" || f.category === "hobby");
      if (!goal && !bothPlace && !talk && a.category !== b.category) continue;

      let score = 1;
      let text = "";
      let strong = false;
      if (goal) {
        const what = b.label.charAt(0).toLowerCase() + b.label.slice(1);
        text = a.category === "busca" ? `${name} can help you with ${what}` : `You can help ${name} with ${what}`;
        score = 6; // por encima de cualquier pasado común
        strong = true;
      } else if (bothPlace) {
        score = a.category === b.category ? 2 : 1.5;
        text = placeText(a, b, name);
        if (a.category === b.category && a.year && a.year === b.year && a.category !== "origen") {
          text = a.category === "vivido"
            ? `You both lived in ${b.label} in ${b.year}`
            : /^camino/i.test(b.label)
              ? `You both did the ${b.label} in ${b.year}`
              : `You were both in ${b.label} in ${b.year}`;
          score = 3;
          strong = true;
        }
      } else if (talk) {
        text = a.category === b.category ? `You could both talk for hours about ${b.label.toLowerCase()}` : `You can talk about ${b.label.toLowerCase()}`;
        score = 2;
      } else if (a.category === "evento") {
        if (a.year && b.year && a.year === b.year) {
          text = `You were both ${art(b.label, "en")} ${b.year}`;
          score = 3;
          strong = true;
        } else if (a.year && b.year) {
          text = `You've both been ${art(b.label, "a")} (you in ${a.year}, ${name} in ${b.year})`;
          score = 2;
        } else {
          text = `You've both been ${art(b.label, "a")}`;
          score = 2;
        }
      } else if (a.category === "hobby") {
        text = `You share a hobby: ${b.label.toLowerCase()}`;
        score = 1.5;
      } else if (a.category === "estudios") {
        text = a.year && a.year === b.year ? `You both did ${b.label} in ${b.year}` : `You both did ${b.label}`;
        score = a.year && a.year === b.year ? 3 : 2.5;
        strong = true;
      } else if (a.category === "trabajo") {
        const now = new Date().getFullYear();
        const from = Math.max(a.year ?? 0, b.year ?? 0), to = Math.min(a.until ?? now, b.until ?? now);
        const together = !!a.year && !!b.year && from <= to;
        text = together ? `You overlapped at ${b.label} (${from === to ? from : `${from}–${to}`})` : `You've both worked at ${b.label}`;
        score = together ? 3.5 : 2.5;
        strong = true;
      } else {
        text = `Both of you: ${b.label}`;
      }
      used.add(b.id);
      out.push({ mine: a, theirs: b, score, text, strong });
      break;
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

/** Cuánta menos gente comparte algo, más dice de vosotros dos. */
const rarity = (n: number) => (n <= 2 ? 1.5 : n <= 5 ? 1.2 : n <= 10 ? 1 : 0.4);
const topic = (f: Fact) => `${f.category}/${normalize(f.label)}`;

export function rankAttendees(myFacts: Fact[], others: Attendee[]) {
  const count = new Map<string, number>();
  for (const a of others)
    for (const k of new Set(a.facts.filter((f) => f.visible).map(topic))) count.set(k, (count.get(k) ?? 0) + 1);
  // Lo de "buscar y ayudar" es el motivo para hablar: no se descuenta aunque lo ofrezcan muchos.
  const weight = (m: Match) => (m.theirs.category === "ofrece" || m.theirs.category === "busca" ? m.score : m.score * rarity(count.get(topic(m.theirs)) ?? 1));
  return others
    .map((a) => {
      const matches = matchFacts(myFacts, a).sort((x, y) => weight(y) - weight(x));
      return { attendee: a, matches, score: matches.reduce((s, m) => s + weight(m), 0) };
    })
    .sort((x, y) => y.score - x.score || x.attendee.name.localeCompare(y.attendee.name));
}
