import { lang, t } from "./i18n";
import type { Category } from "./types";

/** Lo que cada persona permite compartir antes de empezar. Lo apagado ni se pregunta ni se guarda. */
export type Share = Record<"pro" | "gustos" | "sitios", boolean>;
export const SHARE: { k: keyof Share; icon: Category; title: string; sub: string; facets: string[]; hello: string }[] = [
  { k: "pro", icon: "trabajo", title: t("Estudios y trabajo", "Studies and work"), sub: t("Dónde has estudiado, dónde trabajas y dónde has trabajado. En qué buscas ayuda y en qué puedes ayudar. Tu cargo no se enseña nunca.", "Where you studied, where you work and have worked. What you want help with and what you can help with. Your job title is never shown."), facets: ["estudios", "trabajo", "busca", "ofrece"], hello: t("dónde has estudiado, dónde trabajas o has trabajado", "where you studied, where you work or have worked") },
  { k: "gustos", icon: "hobby", title: t("Intereses, hobbies y fun facts", "Interests, hobbies and fun facts"), sub: t("Lo que te gusta y lo que sorprende de ti, para tener de qué hablar al saludar.", "What you like and what's surprising about you, so there's something to talk about when you say hi."), facets: ["hobby", "tema", "fun"], hello: t("qué te gusta hacer", "what you like doing") },
  { k: "sitios", icon: "vivido", title: t("Sitios y eventos", "Places and events"), sub: t("De dónde eres, dónde has vivido, tus viajes y los conciertos o festivales a los que has ido.", "Where you're from, where you've lived, your trips and the concerts or festivals you've been to."), facets: ["origen", "vivido", "viaje", "evento"], hello: t("en qué sitios has vivido", "where you've lived") },
];
export const ALL: Share = { pro: true, gustos: true, sitios: true };
export const offFacets = (s: Share) => SHARE.filter((g) => !s[g.k]).flatMap((g) => g.facets);
/** Primera pregunta del onboarding, solo con lo que se ha permitido. */
export const hello = (first: string, s: Share) => t(`Hola, ${first}. Cuéntame un poco de ti, por donde quieras: `, `Hi, ${first}. Tell me a bit about yourself, wherever you like: `) + `${new Intl.ListFormat(lang(), { type: "disjunction" }).format(SHARE.filter((g) => s[g.k]).map((g) => g.hello))}.`;
