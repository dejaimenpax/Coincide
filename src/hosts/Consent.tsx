import { loadLabels, useLabels } from "../lib/labels";
import { useEffect, useState } from "react";
import { api, local } from "../api";
import { CatIcon, Switch } from "../components/ui";
import { t } from "../lib/i18n";
import { CATEGORIES, type Fact } from "../lib/types";
import { CODE } from "./hosts";
import { By } from "./shared";
import { cardDraft, clearCardDraft, startChat } from "./Onboarding";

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
      startChat(me?.name.split(" ")[0] ?? "", facts ?? [], linkedin);
    } catch { setState("error"); }
  };
  return (
    <section className="lu-card">
      <div className="lu-card-head lu-between"><span>{t("Antes de enseñarte con quién coincides", "Before showing you who you match with")}</span><By /></div>
      <div className="lu-card-body lu-consent">
        {state === "error" && <p role="alert">{t("No he podido leer tu inscripción. Recarga la página.", "I couldn't read your registration. Reload the page.")}</p>}
        {!facts ? state !== "error" && <p aria-busy="true">{t("Leyendo tu inscripción…", "Reading your registration…")}</p> : (
          <>
            <h3>{t("Esto es lo que sabemos de ti", "This is what we know about you")}</h3>
            <p>{t(`${facts.length} datos de tu inscripción: estudios, trabajo, sitios, gustos y en qué puedes ayudar o quieres ayuda. Tu cargo no se enseña nunca.`, `${facts.length} items from your registration: studies, work, places, interests and what you can help with or want help with. Your job title is never shown.`)}</p>
            <button className="lu-more" aria-expanded={seeing} onClick={() => setSeeing(!seeing)}>{seeing ? t("Ocultar", "Hide") : t(`Ver los ${facts.length} datos`, `See the ${facts.length} items`)}</button>
            {seeing && <ul className="lu-chips lu-facts">
              {facts.map((f) => <li key={f.id} title={CATEGORIES[f.category].title}><CatIcon cat={f.category} size={14} />{tl(f.label)}{f.year ? ` · ${f.year}` : ""}</li>)}
            </ul>}
            <div className="lu-opt"><span>{t("Compartir mi LinkedIn con quien yo hable", "Share my LinkedIn with people I talk to")}</span><Switch on={linkedin} onChange={setLinkedin} label={t("Compartir mi LinkedIn con quien yo hable", "Share my LinkedIn with people I talk to")} /></div>
            {/* Aceptar es lo rápido; para cambiar algo, el micro al lado. */}
            <div className="lu-accept">
              <button className="lu-btn" disabled={state === "saving"} onClick={share}>{t("Aceptar y ver coincidencias", "Accept and see matches")}</button>
              <button className="lu-btn ghost lu-mic" disabled={state === "saving"} onClick={talk} aria-label={t("Cambiar algo hablando", "Change something by talking")} title={t("Cambiar algo hablando", "Change something by talking")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
            </div>
            <small className="lu-voice-sub">{t("¿Algo no está bien? Toca el micro y dilo.", "Something wrong? Tap the mic and say it.")}</small>
          </>
        )}
      </div>
    </section>
  );
}
