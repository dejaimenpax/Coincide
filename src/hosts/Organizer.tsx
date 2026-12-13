import { useEffect, useState } from "react";
import { Logo, Switch } from "../components/ui";
import { t } from "../lib/i18n";
import { getPlugin, setPlugin, type PluginState } from "../lib/plugin";
import { CODE, TITLE, type Host } from "./hosts";
import { Results } from "./Results";
import { Scout } from "./Scout";
import { Frame } from "./shared";

const SYNC = [t("Leyendo la lista de invitados", "Reading the guest list"), t("Escuchando nuevas inscripciones", "Listening for new registrations"), t("Publicando el bloque en tu evento", "Publishing the block on your event")];

export function Organizer({ host }: { host: Host }) {
  const [settings, setSettings] = useState(false);
  // Candidatos se buscan antes del evento; resultados hay durante y después. El cambio es de la maqueta.
  const [before, setBefore] = useState(() => sessionStorage.getItem("coincide:fase") === "antes");
  const phase = (b: boolean) => { sessionStorage.setItem("coincide:fase", b ? "antes" : ""); setBefore(b); setSettings(false); };
  const [plugin, set] = useState<PluginState>(() => getPlugin(host.id));
  const [step, setStep] = useState(-1);
  const [copied, setCopied] = useState(false);
  const update = (p: Partial<PluginState>) => { const n = { ...getPlugin(host.id), ...p }; setPlugin(host.id, n); set(n); };
  const link = `${location.origin}/#/e/${CODE}`;

  useEffect(() => {
    if (step < 0) return;
    const tm = setTimeout(() => {
      if (step < SYNC.length - 1) setStep(step + 1);
      else { setStep(-1); update({ active: true, block: true }); }
    }, 800);
    return () => clearTimeout(tm);
  }, [step]);

  const copy = () => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});

  return (
    <Frame host={host} view="host">
      <main className="lu-host">
        <h1>{TITLE}</h1>
        <div className="lu-tabs">
          {host.tabs.map((tab) => (
            <span key={tab} className={tab === "Coincide" ? "on" : ""} aria-current={tab === "Coincide" ? "page" : undefined}>{tab}</span>
          ))}
        </div>

        {!plugin.active ? (
          <section className="lu-card lu-install">
            <Logo size={64} />
            <h2>{t("Que tus invitados sepan a quién saludar", "Let your guests know who to say hi to")}</h2>
            <p>{t("Coincide enseña a cada asistente con quién comparte conciertos, ciudades o aficiones. Aparece dentro de la página de tu evento.", "Coincide shows each attendee who they share concerts, cities or hobbies with. It appears inside your event page.")}</p>
            {step < 0
              ? <button className="lu-btn" onClick={() => setStep(0)}>{t("Activar en este evento", "Turn on for this event")}</button>
              : <ul className="lu-sync" aria-live="polite">{SYNC.map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>{s}</li>)}</ul>}
          </section>
        ) : (
          <>
            <div className="lu-between or-top">
              <div className="or-seg" role="group" aria-label={t("Sección", "Section")}>
                <button aria-pressed={!settings} className={!settings ? "on" : ""} onClick={() => setSettings(false)}>{before ? t("Candidatos", "Candidates") : t("Resultados", "Results")}</button>
                <button aria-pressed={settings} className={settings ? "on" : ""} onClick={() => setSettings(true)}>{t("Ajustes", "Settings")}</button>
              </div>
              <a href={`#/${host.id}`}>{t("Ver en la página del evento", "View on the event page")}</a>
            </div>
            {!settings ? (before ? <Scout /> : <Results />) : <>
            <section className="lu-section">
              <h2>{t("Dónde aparece", "Where it appears")}</h2>
              <div className="lu-card lu-settings">
                <Setting title={t("Bloque en la página del evento", "Block on the event page")} sub={t("Lo ven los invitados con plaza confirmada.", "Guests with a confirmed spot see it.")} on={plugin.block} onChange={(block) => update({ block })} />
                <Setting title={t("Chat para encontrar gente", "Chat to find people")} sub={t("El asistente escribe a quién busca y Coincide le propone personas.", "Attendees type who they're looking for and Coincide suggests people.")} on={plugin.chat} onChange={(chat) => update({ chat })} />
                <Setting title={host.message} sub={t("Cada invitado rellena su perfil antes de llegar.", "Each guest fills in their profile before arriving.")} on={plugin.email} onChange={(email) => update({ email })} />
              </div>
              {plugin.email && (
                <div className="lu-email">
                  <small>{t("Vista previa", "Preview")}</small>
                  <b>{t("Tu plaza está confirmada", "Your spot is confirmed")}</b>
                  <p>{t("Antes de venir, cuenta tres cosas tuyas y te diremos con quién coincides en la sala.", "Before you come, share three things about yourself and we'll tell you who you match with in the room.")}</p>
                  <a className="lu-btn" href={`#/${host.id}/onboarding`}>{t("Crear mi perfil", "Create my profile")}</a>
                </div>
              )}
            </section>

            <section className="lu-section">
              <h2>{t("Enlace directo", "Direct link")}</h2>
              <p>{t("Pégalo en la descripción del evento o en un mensaje a tus invitados.", "Paste it in the event description or in a message to your guests.")}</p>
              <div className="lu-link"><code>{link}</code><button onClick={copy}>{copied ? t("Copiado", "Copied") : t("Copiar", "Copy")}</button></div>
              <button className="lu-off" onClick={() => update({ active: false })}>{t("Desactivar Coincide en este evento", "Turn off Coincide for this event")}</button>
            </section>
            </>}
            <p className="or-sim">{t("Maqueta: estás", "Mockup: you're")} {before ? t("antes del evento", "before the event") : t("durante o después del evento", "during or after the event")}. <button className="or-phase" onClick={() => phase(!before)}>{before ? t("Ver durante y después", "See during and after") : t("Ver antes del evento", "See before the event")}</button></p>
          </>
        )}
      </main>
    </Frame>
  );
}

function Setting({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void }) {
  return <div><div><b>{title}</b><span>{sub}</span></div><Switch on={on} onChange={onChange} label={title} /></div>;
}
