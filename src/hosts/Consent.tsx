import { loadLabels, useLabels } from "../lib/labels";
import { useEffect, useState } from "react";
import { api, local } from "../api";
import { CatIcon, Switch } from "../components/ui";
import { t } from "../lib/i18n";
import { CATEGORIES, type Category, type Fact } from "../lib/types";
import { CODE } from "./hosts";
import { By } from "./shared";
import { cardDraft, clearCardDraft, key, startChat } from "./Onboarding";

// Lo que se enseña de entrada: trabajo y estudios. Lo demás que se sepa, al desplegar.
const MAIN: { title: string; cats: Category[] }[] = [
  { title: t("Trabajo", "Work"), cats: ["trabajo"] }, { title: t("Estudios", "Studies"), cats: ["estudios"] },
  { title: t("Puedes ayudar con", "You can help with"), cats: ["ofrece"] }, { title: t("Buscas ayuda con", "You want help with"), cats: ["busca"] },
];

/** Recién inscrito: qué comparte. Hasta que acepta no se guarda nada. */
export function Consent({ id }: { id: string }) {
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [seeing, setSeeing] = useState(false);
  const tl = useLabels();
  const [draft] = useState(() => cardDraft(id)); // vuelve del chat con cambios
  const [linkedin, setLinkedin] = useState(draft?.linkedin ?? false);
  const [state, setState] = useState<"" | "saving" | "error">("");
  useEffect(() => {
    (draft ? Promise.resolve(draft.facts) : api.proposal(CODE, id)).then(async (f) => { await loadLabels(f.map((x) => x.label)); setFacts(f); }).catch(() => setState("error"));
  }, [id]);
  const share = async () => {
    setState("saving");
    try { local.setMe(CODE, await api.join(CODE, id, { off: [], linkedin, ...(draft && { facts: facts ?? [] }) })); clearCardDraft(id); location.reload(); }
    catch { setState("error"); }
  };
  // Charlando parte de lo mismo: lo que deja marcado y lo que ha elegido.
  const talk = async () => {
    try {
      const me = (await api.event(CODE)).attendees.find((x) => x.id === id);
      startChat(me?.name.split(" ")[0] ?? "", facts ?? [], linkedin, draft?.base);
    } catch { setState("error"); }
  };
  const added = draft?.base ? (facts ?? []).filter((f) => !draft.base!.includes(key(f))) : [];
  const known = (facts ?? []).filter((f) => !added.includes(f)), main = MAIN.map((g) => ({ ...g, facts: known.filter((f) => g.cats.includes(f.category)) })).filter((g) => g.facts.length);
  const rest = known.filter((f) => !main.some((g) => g.facts.includes(f)));
  const chips = (list: Fact[]) => <ul className="lu-chips lu-facts">{list.map((f) => <li key={f.id} title={CATEGORIES[f.category].title}><CatIcon cat={f.category} size={14} />{tl(f.label)}{f.year ? ` · ${f.year}${f.until && f.until !== f.year ? `–${f.until}` : ""}` : ""}</li>)}</ul>;
  const accept = <button className={`lu-btn ${added.length ? "" : "ghost"}`} disabled={state === "saving"} onClick={share}>{t("Aceptar y ver coincidencias", "Accept and see matches")}</button>;
  return (
    <section className="lu-card">
      <div className="lu-card-head lu-between"><span>{t("Antes de enseñarte con quién coincides", "Before showing you who you match with")}</span><By /></div>
      <div className="lu-card-body lu-consent">
        {state === "error" && <p role="alert">{t("No he podido leer tu inscripción. Recarga la página.", "I couldn't read your registration. Reload the page.")}</p>}
        {!facts ? state !== "error" && <p aria-busy="true">{t("Leyendo tu inscripción…", "Reading your registration…")}</p> : (
          <>
            <h3>{t("Esto es lo que sabemos de ti", "This is what we know about you")}</h3>
            <p>{t("Sale de tu inscripción. Tu cargo no se enseña nunca.", "It comes from your registration. Your job title is never shown.")}</p>
            {main.map((g) => <div className="lu-known" key={g.title}><b>{g.title}</b>{chips(g.facts)}</div>)}
            {added.length > 0 && <div className="lu-known new"><b>{t("Lo que has añadido", "What you've added")}</b>{chips(added)}</div>}
            {rest.length > 0 && <button className="lu-more" aria-expanded={seeing} onClick={() => setSeeing(!seeing)}>{seeing ? t("Ocultar", "Hide") : t(`Ver ${rest.length} ${rest.length === 1 ? "dato" : "datos"} más`, `See ${rest.length} more ${rest.length === 1 ? "item" : "items"}`)}</button>}
            {seeing && chips(rest)}
            <div className="lu-opt"><span>{t("Compartir mi LinkedIn con quien yo hable", "Share my LinkedIn with people I talk to")}</span><Switch on={linkedin} onChange={setLinkedin} label={t("Compartir mi LinkedIn con quien yo hable", "Share my LinkedIn with people I talk to")} /></div>
            {/* Primero, completar hablando con lo que no sale en una inscripción. Cuando ya lo ha hecho, lo principal es aceptar. */}
            {added.length > 0 && accept}
            <button className={`lu-btn lu-complete ${added.length ? "ghost" : ""}`} disabled={state === "saving"} onClick={talk}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              {added.length ? t("Añadir algo más", "Add something else") : t("Completar información", "Complete your information")}
            </button>
            {!added.length && <small className="lu-voice-sub">{t("Dónde has vivido, aficiones, algo curioso. Por voz o escribiendo.", "Where you've lived, hobbies, something surprising. By voice or typing.")}</small>}
            {!added.length && accept}
          </>
        )}
      </div>
    </section>
  );
}
