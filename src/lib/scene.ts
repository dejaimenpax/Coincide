import { api, local } from "../api";
import { setDemoDay } from "./day";

/** Entra en un escenario y deja este navegador como si acabara de pasar. "mio" devuelve lo tuyo. */
export async function enterScene(code: string, id: string) {
  setDemoDay(null);
  const r = await api.enterScene(code, id);
  // Los chats a medias son de la situación anterior.
  Object.keys(sessionStorage).filter((k) => k.startsWith("coincide:")).forEach((k) => sessionStorage.removeItem(k));
  if (id === "mio") local.unstash(code, r.me);
  else { local.stash(code); local.setMe(code, r.me); }
  return r;
}
