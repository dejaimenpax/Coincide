import { t } from "./i18n.ts";
import { tl } from "./labels.ts";
import type { Attendee, Category, Fact } from "./types";

// Alias para que "Madrid Open" y "Mutua Madrid Open" cuenten como lo mismo.
const ALIASES: Record<string, string> = {
  "madrid open": "mutua madrid open",
  "open de madrid": "mutua madrid open",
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
    .replace(/^(el|la|los|las|en|un|una)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return ALIASES[s] ?? s;
}

function art(label: string, prep: "en" | "a"): string {
  const n = normalize(label);
  const fem = /^(final|behobia|feria|semana|noche|copa|vuelta|carrera|bienal|cumbre|conferencia|gala|fiesta)/.test(n);
  const plural = /^(sanfermines|juegos|fallas|mundiales|premios)/.test(n) || /s$/.test(n.split(" ")[0]) && n.split(" ").length === 1;
  const a = plural ? "los" : fem ? "la" : "el";
  if (prep === "a" && a === "el") return `al ${label}`;
  return `${prep} ${a} ${label}`;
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
  const x = tl(b.label);
  const k = `${a.category}/${b.category}`;
  switch (k) {
    case "origen/origen": return t(`Los dos sois de ${x}`, `You're both from ${x}`);
    case "vivido/vivido": return t(`Los dos habéis vivido en ${x}`, `You've both lived in ${x}`);
    case "viaje/viaje": return t(`Los dos habéis viajado a ${x}`, `You've both travelled to ${x}`);
    case "origen/vivido": return t(`Tú eres de ${x} y ${name} vivió allí`, `You're from ${x} and ${name} lived there`);
    case "vivido/origen": return t(`${name} es de ${x}, donde tú viviste`, `${name} is from ${x}, where you lived`);
    case "origen/viaje": return t(`${name} ha estado en ${x}, tu tierra`, `${name} has been to ${x}, your hometown`);
    case "viaje/origen": return t(`${name} es de ${x}, donde estuviste de viaje`, `${name} is from ${x}, where you travelled`);
    case "vivido/viaje": return t(`${name} viajó a ${x}, donde tú viviste`, `${name} travelled to ${x}, where you lived`);
    case "viaje/vivido": return t(`${name} vivió en ${x}, donde tú estuviste de viaje`, `${name} lived in ${x}, where you travelled`);
    default: return t(`Conexión con ${x}`, `Connection with ${x}`);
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
        const what = tl(b.label).charAt(0).toLowerCase() + tl(b.label).slice(1);
        text = a.category === "busca" ? t(`${name} puede ayudarte con ${what}`, `${name} can help you with ${what}`) : t(`Puedes ayudar a ${name} con ${what}`, `You can help ${name} with ${what}`);
        score = 6; // por encima de cualquier pasado común
        strong = true;
      } else if (bothPlace) {
        score = a.category === b.category ? 2 : 1.5;
        text = placeText(a, b, name);
        if (a.category === b.category && a.year && a.year === b.year && a.category !== "origen") {
          text = a.category === "vivido"
            ? t(`Los dos vivisteis en ${tl(b.label)} en ${b.year}`, `You both lived in ${tl(b.label)} in ${b.year}`)
            : /^camino/i.test(b.label)
              ? t(`Los dos hicisteis el ${tl(b.label)} en ${b.year}`, `You both did the ${tl(b.label)} in ${b.year}`)
              : t(`Los dos estuvisteis en ${tl(b.label)} en ${b.year}`, `You were both in ${tl(b.label)} in ${b.year}`);
          score = 3;
          strong = true;
        }
      } else if (talk) {
        text = a.category === b.category ? t(`Los dos hablaríais horas de ${tl(b.label).toLowerCase()}`, `You could both talk for hours about ${tl(b.label).toLowerCase()}`) : t(`Podéis hablar de ${tl(b.label).toLowerCase()}`, `You can talk about ${tl(b.label).toLowerCase()}`);
        score = 2;
      } else if (a.category === "evento") {
        if (a.year && b.year && a.year === b.year) {
          text = t(`Los dos estuvisteis ${art(b.label, "en")} ${b.year}`, `You were both at ${tl(b.label)} in ${b.year}`);
          score = 3;
          strong = true;
        } else if (a.year && b.year) {
          text = t(`Los dos habéis ido ${art(b.label, "a")} (tú en ${a.year}, ${name} en ${b.year})`, `You've both been to ${tl(b.label)} (you in ${a.year}, ${name} in ${b.year})`);
          score = 2;
        } else {
          text = t(`Los dos habéis ido ${art(b.label, "a")}`, `You've both been to ${tl(b.label)}`);
          score = 2;
        }
      } else if (a.category === "hobby") {
        text = t(`Compartís afición: ${tl(b.label).toLowerCase()}`, `You share a hobby: ${tl(b.label).toLowerCase()}`);
        score = 1.5;
      } else if (a.category === "estudios") {
        text = a.year && a.year === b.year ? t(`Los dos hicisteis ${tl(b.label)} en ${b.year}`, `You both did ${tl(b.label)} in ${b.year}`) : t(`Los dos hicisteis ${tl(b.label)}`, `You both did ${tl(b.label)}`);
        score = a.year && a.year === b.year ? 3 : 2.5;
        strong = true;
      } else if (a.category === "trabajo") {
        const now = new Date().getFullYear();
        const from = Math.max(a.year ?? 0, b.year ?? 0), to = Math.min(a.until ?? now, b.until ?? now);
        const together = !!a.year && !!b.year && from <= to;
        text = together ? t(`Coincidisteis en ${tl(b.label)} (${from === to ? from : `${from}–${to}`})`, `You overlapped at ${tl(b.label)} (${from === to ? from : `${from}–${to}`})`) : t(`Los dos habéis trabajado en ${tl(b.label)}`, `You've both worked at ${tl(b.label)}`);
        score = together ? 3.5 : 2.5;
        strong = true;
      } else {
        text = t(`Los dos: ${tl(b.label)}`, `You both: ${tl(b.label)}`);
      }
      used.add(b.id);
      out.push({ mine: a, theirs: b, score, text, strong });
      break;
    }
  }
  // Parecidos que encontró Claude al guardar el perfil (Primavera Sound ~ Mad Cool), solo si ese dato no coincidió tal cual.
  for (const a of myFacts) {
    if (!a.visible || !a.near?.length || out.some((m) => m.mine === a)) continue;
    for (const n of a.near) {
      const b = other.facts.find((f) => f.visible && !used.has(f.id) && f.category === n.category && normalize(f.label) === normalize(n.label));
      if (!b) continue;
      const goal = a.category === "busca" || a.category === "ofrece";
      used.add(b.id);
      out.push({ mine: a, theirs: b, score: goal ? 4 : 1, text: t(n.es, n.en).replaceAll("{nombre}", name), strong: goal });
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
