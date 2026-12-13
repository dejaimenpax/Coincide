import type { Category } from "./types";

/** Lo que cada persona permite compartir antes de empezar. Lo apagado ni se pregunta ni se guarda. */
export type Share = Record<"pro" | "gustos" | "sitios", boolean>;
export const SHARE: { k: keyof Share; icon: Category; title: string; sub: string; facets: string[]; hello: string }[] = [
  { k: "pro", icon: "trabajo", title: "Studies and work", sub: "Where you studied, where you work and where you have worked. What you want help with and what you can help with. Your job title is never shown.", facets: ["estudios", "trabajo", "busca", "ofrece"], hello: "where you studied, where you work or have worked" },
  { k: "gustos", icon: "hobby", title: "Interests, hobbies and fun facts", sub: "What you like and what surprises people about you, so there's something to talk about when you say hello.", facets: ["hobby", "tema", "fun"], hello: "what you like to do" },
  { k: "sitios", icon: "vivido", title: "Places and events", sub: "Where you're from, where you've lived, your trips and the concerts or festivals you've been to.", facets: ["origen", "vivido", "viaje", "evento"], hello: "where you've lived" },
];
export const ALL: Share = { pro: true, gustos: true, sitios: true };
export const offFacets = (s: Share) => SHARE.filter((g) => !s[g.k]).flatMap((g) => g.facets);
/** Primera pregunta del onboarding, solo con lo que se ha permitido. */
export const hello = (first: string, s: Share) => `Hi, ${first}. Tell me a bit about yourself, wherever you like to start: ${new Intl.ListFormat("en", { type: "disjunction" }).format(SHARE.filter((g) => s[g.k]).map((g) => g.hello))}.`;
