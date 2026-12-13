import { normalize } from "./match.ts";
import type { Category, Fact } from "./types";

/** Qué hace completo un perfil, en el orden en que se sugiere; el año cuenta porque une a quien estuvo a la vez. */
interface Facet { id: string; points: number; label: string; more?: string; ask: string; is: (f: Fact) => boolean; want: number; year?: boolean }
const cat = (c: Category) => (f: Fact) => f.category === c;

export const FACETS: Facet[] = [
  { id: "estudios", points: 15, want: 1, is: cat("estudios"), label: "where you studied", ask: "Where did you study? An Erasmus or an exchange counts too." },
  { id: "trabajo", points: 15, want: 2, is: cat("trabajo"), label: "where you work and have worked", more: "other places you've worked", ask: "Where do you work, and where have you worked before?" },
  { id: "fun", points: 15, want: 3, is: cat("otro"), label: "fun facts about you", more: "more fun facts about you", ask: "What about you surprises people when you tell them?" },
  { id: "hobby", points: 15, want: 2, is: cat("hobby"), label: "your hobbies", more: "another hobby", ask: "What do you do in your free time? Hobbies, sports, anything." },
  { id: "tema", points: 10, want: 1, is: cat("tema"), label: "topics you're into", ask: "What topic are you so into that you could talk about it for hours?" },
  { id: "evento", points: 10, want: 2, year: true, is: cat("evento"), label: "a concert or festival you remember", more: "another event you remember", ask: "Which concert, tournament or festival do you remember well? Even better if you remember the year." },
  { id: "vivido", points: 10, want: 1, year: true, is: cat("vivido"), label: "cities you've lived in", ask: "Where have you lived, and in which years?" },
  { id: "viaje", points: 5, want: 1, year: true, is: cat("viaje"), label: "a trip you'd do again", ask: "Which trip would you do again tomorrow, and when was it?" },
  { id: "origen", points: 5, want: 1, is: cat("origen"), label: "where you're from", ask: "Where are you from?" },
];

/** Cuánto lleva cada faceta (0 a 1) y qué le falta. Lo que la persona prefiere no contar ("skipped") no se le vuelve a pedir. Los facts ocultos también cuentan: ocultar no penaliza. */
export function completeness(facts: Fact[], skipped: string[] = []) {
  // Quien vive donde nació no tiene un año que dar.
  const home = new Set(facts.filter(cat("origen")).map((f) => normalize(f.label)));
  const parts = FACETS.map((t) => {
    const mine = facts.filter(t.is);
    // Sin año, un sitio o un evento vale dos tercios.
    const worth = mine.map((f) => (t.year && !f.year && !home.has(normalize(f.label)) ? 2 / 3 : 1)).sort((a, b) => b - a).slice(0, t.want);
    const ratio = worth.reduce((a, b) => a + b, 0) / t.want;
    const noYear = t.year && mine.length >= t.want ? mine.find((f) => !f.year && !home.has(normalize(f.label))) : undefined;
    return { ...t, ratio, missing: ratio >= 1 ? "" : noYear ? `what year ${noYear.label} was` : mine.length && t.more ? t.more : t.label };
  });
  return {
    percent: Math.round(parts.reduce((n, p) => n + p.points * p.ratio, 0)),
    parts,
    missing: parts.filter((p) => p.missing && !skipped.includes(p.id)).sort((a, b) => b.points * (1 - b.ratio) - a.points * (1 - a.ratio)),
  };
}
