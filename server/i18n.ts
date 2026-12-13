import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { lang, setLangSource, type Lang } from "../src/lib/i18n.ts";

// Cada petición trae su idioma en la cookie "lang"; t() lo lee de aquí.
const store = new AsyncLocalStorage<Lang>();
setLangSource(() => store.getStore() ?? "en");

export const langMiddleware: RequestHandler = (req, _res, next) =>
  store.run(/(?:^|;\s*)lang=es\b/.test(req.headers.cookie ?? "") ? "es" : "en", next);

/** Los prompts están en español; en inglés, Claude debe contestar en inglés. */
export const sys = (prompt: string) =>
  lang() === "en" ? `${prompt}\n\nIMPORTANT: these instructions are in Spanish, but the person uses the app in English. Write every text the person will read (replies, summaries, topics, steps, messages, details) in natural English. Fact labels too, except when one is the same thing as a label from the event's list: then use that label exactly, as given.` : prompt;

export { t, lang, locale } from "../src/lib/i18n.ts";
