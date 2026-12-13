import { tl } from "./labels.ts";
import { t } from "./i18n.ts";
import { normalize } from "./match.ts";
import type { Category, Fact } from "./types";

// Textos con getter: el servidor los lee en cada petición, en el idioma de esa petición.
/** Qué hace completo un perfil, en el orden en que se sugiere; el año cuenta porque une a quien estuvo a la vez. */
interface Facet { id: string; points: number; label: string; more?: string; ask: string; is: (f: Fact) => boolean; want: number; year?: boolean }
const cat = (c: Category) => (f: Fact) => f.category === c;

export const FACETS: Facet[] = [
  { id: "estudios", points: 15, want: 1, is: cat("estudios"), get label() { return t("dónde has estudiado", "where you studied"); }, get ask() { return t("¿Dónde has estudiado? También cuentan un Erasmus o un intercambio.", "Where did you study? An Erasmus or an exchange counts too."); } },
  { id: "trabajo", points: 15, want: 2, is: cat("trabajo"), get label() { return t("dónde trabajas y has trabajado", "where you work and have worked"); }, get more() { return t("en qué otros sitios has trabajado", "other places you've worked"); }, get ask() { return t("¿Dónde trabajas, y en qué sitios has trabajado antes?", "Where do you work, and where have you worked before?"); } },
  { id: "fun", points: 15, want: 3, is: cat("otro"), get label() { return t("fun facts sobre ti", "fun facts about you"); }, get more() { return t("más fun facts sobre ti", "more fun facts about you"); }, get ask() { return t("¿Qué cosa tuya sorprende a la gente cuando la cuentas?", "What about you surprises people when you tell them?"); } },
  { id: "hobby", points: 15, want: 2, is: cat("hobby"), get label() { return t("tus hobbies", "your hobbies"); }, get more() { return t("algún otro hobby", "another hobby"); }, get ask() { return t("¿Qué haces en tu tiempo libre? Hobbies, deportes, lo que sea.", "What do you do in your free time? Hobbies, sports, anything."); } },
  { id: "tema", points: 10, want: 1, is: cat("tema"), get label() { return t("qué temas te interesan", "topics you're into"); }, get ask() { return t("¿Qué tema te interesa tanto que podrías hablar horas de él?", "What topic could you talk about for hours?"); } },
  { id: "evento", points: 10, want: 2, year: true, is: cat("evento"), get label() { return t("un concierto o un festival que recuerdes", "a concert or festival you remember"); }, get more() { return t("otro evento que recuerdes", "another event you remember"); }, get ask() { return t("¿Qué concierto, torneo o festival recuerdas bien? Si te acuerdas del año, mejor.", "Which concert, tournament or festival do you remember well? Even better if you know the year."); } },
  { id: "vivido", points: 10, want: 1, year: true, is: cat("vivido"), get label() { return t("en qué ciudades has vivido", "cities you've lived in"); }, get ask() { return t("¿En qué sitios has vivido, y en qué años?", "Where have you lived, and in which years?"); } },
  { id: "viaje", points: 5, want: 1, year: true, is: cat("viaje"), get label() { return t("un viaje que repetirías", "a trip you'd do again"); }, get ask() { return t("¿Qué viaje volverías a hacer mañana, y cuándo fue?", "Which trip would you take again tomorrow, and when was it?"); } },
  { id: "origen", points: 5, want: 1, is: cat("origen"), get label() { return t("de dónde eres", "where you're from"); }, get ask() { return t("¿De dónde eres?", "Where are you from?"); } },
];

/** Cuánto lleva cada faceta (0 a 1) y qué le falta. Lo que la persona prefiere no contar ("skipped") no se le vuelve a pedir. Los facts ocultos también cuentan: ocultar no penaliza. */
export function completeness(facts: Fact[], skipped: string[] = []) {
  // Quien vive donde nació no tiene un año que dar.
  const home = new Set(facts.filter(cat("origen")).map((f) => normalize(f.label)));
  const parts = FACETS.map((facet) => {
    const mine = facts.filter(facet.is);
    // Sin año, un sitio o un evento vale dos tercios.
    const worth = mine.map((f) => (facet.year && !f.year && !home.has(normalize(f.label)) ? 2 / 3 : 1)).sort((a, b) => b - a).slice(0, facet.want);
    const ratio = worth.reduce((a, b) => a + b, 0) / facet.want;
    const noYear = facet.year && mine.length >= facet.want ? mine.find((f) => !f.year && !home.has(normalize(f.label))) : undefined;
    return { ...facet, ratio, missing: ratio >= 1 ? "" : noYear ? t(`en qué año fue lo de ${noYear.label}`, `what year ${tl(noYear.label)} was`) : mine.length && facet.more ? facet.more : facet.label };
  });
  return {
    percent: Math.round(parts.reduce((n, p) => n + p.points * p.ratio, 0)),
    parts,
    missing: parts.filter((p) => p.missing && !skipped.includes(p.id)).sort((a, b) => b.points * (1 - b.ratio) - a.points * (1 - a.ratio)),
  };
}
