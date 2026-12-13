import { useEffect, useState } from "react";
import { api, local } from "../api";
import { t } from "../lib/i18n";
import { CatIcon } from "../components/ui";
import { CATEGORIES, type Fact } from "../lib/types";
import { CODE } from "./hosts";
import { By } from "./shared";
import { startChat } from "./Onboarding";

/** Recién inscrito: qué comparte. Hasta que acepta no se guarda nada. */
export function Consent({ id }: { id: string }) {
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [off, setOff] = useState<string[]>([]);
  const [custom, setCustom] = useState(false);
  const [linkedin, setLinkedin] = useState(false);
  const [state, setState] = useState<"" | "saving" | "error">("");
  useEffect(() => {
    api.proposal(CODE, id).then(setFacts).catch(() => setState("error"));
  }, [id]);
  const share = async () => {
    setState("saving");
    try { local.setMe(CODE, await api.join(CODE, id, { off, linkedin })); location.reload(); }
    catch { setState("error"); }
  };
  // Charlando parte de lo mismo: lo que deja marcado y lo que ha elegido.
  const talk = async () => {
    try {
      const me = (await api.event(CODE)).attendees.find((x) => x.id === id);
      startChat(me?.name.split(" ")[0] ?? "", (facts ?? []).filter((f) => !off.includes(f.id)), linkedin);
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
            {custom && <div className="lu-chips">
              {facts.map((f) => (
                <button key={f.id} aria-pressed={!off.includes(f.id)} title={CATEGORIES[f.category].title} onClick={() => setOff(off.includes(f.id) ? off.filter((x) => x !== f.id) : [...off, f.id])}>
                  <CatIcon cat={f.category} size={14} />{f.label}{f.year ? ` · ${f.year}` : ""}
                </button>
              ))}
            </div>}
            <label className="lu-opt"><input type="checkbox" checked={linkedin} onChange={(e) => setLinkedin(e.target.checked)} /><span>{t("Compartir mi LinkedIn con quien yo hable", "Share my LinkedIn with people I talk to")}</span></label>
            {/* Lo principal es ajustarlo hablando; aceptar tal cual y tocar cada dato quedan por debajo. */}
            <button className="lu-btn lu-voice" disabled={state === "saving"} onClick={talk}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              {t("Ajustarlo hablando", "Adjust it by talking")}
            </button>
            <small className="lu-voice-sub">{t("Dime qué cambiar, añadir o quitar. Por voz o escribiendo.", "Tell me what to change, add or remove. By voice or typing.")}</small>
            <button className="lu-btn ghost" disabled={state === "saving"} onClick={share}>{t("Aceptar tal cual", "Accept as is")}</button>
            <button className="lu-talk" aria-expanded={custom} onClick={() => setCustom(!custom)}>{custom ? t("Ocultar mis datos", "Hide my details") : t("Ver y quitar datos uno a uno", "Review and remove items one by one")}</button>
          </>
        )}
      </div>
    </section>
  );
}
