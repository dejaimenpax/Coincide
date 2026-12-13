// Dos idiomas: español e inglés. t("texto", "text") devuelve el del idioma activo.
// En el navegador el idioma se guarda en localStorage y en una cookie, para que el servidor (y Claude) contesten igual.
// En el servidor, server/i18n.ts cambia de dónde se lee (la cookie de cada petición).
import { guided } from "../guide/guided.ts";

export type Lang = "es" | "en";

const browser = typeof window !== "undefined";
const stored = browser ? localStorage.getItem("coincide:lang") : null;
const initial: Lang = stored === "es" && !guided() ? "es" : "en"; // inglés por defecto, y siempre en la demo guiada
if (browser) {
  document.cookie = `lang=${initial};path=/;max-age=31536000;samesite=lax`;
  document.documentElement.lang = initial;
}

let current = (): Lang => initial;
export const setLangSource = (f: () => Lang) => { current = f; };
export const lang = () => current();
export const t = (es: string, en: string) => (current() === "en" ? en : es);
/** Locale para fechas y números. */
export const locale = () => (current() === "en" ? "en-GB" : "es-ES");

export function setLang(l: Lang) {
  localStorage.setItem("coincide:lang", l);
  location.reload();
}
