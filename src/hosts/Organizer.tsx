import { useEffect, useState } from "react";
import { Logo, Switch } from "../components/ui";
import { getPlugin, setPlugin, type PluginState } from "../lib/plugin";
import { CODE, TITLE, type Host } from "./hosts";
import { Results } from "./Results";
import { Scout } from "./Scout";
import { Frame } from "./shared";

const SYNC = ["Reading the guest list", "Listening for new registrations", "Publishing the block on your event"];

export function Organizer({ host }: { host: Host }) {
  const [tab, setTab] = useState<"results" | "scout" | "settings">("results");
  const [plugin, set] = useState<PluginState>(() => getPlugin(host.id));
  const [step, setStep] = useState(-1);
  const [copied, setCopied] = useState(false);
  const update = (p: Partial<PluginState>) => { const n = { ...getPlugin(host.id), ...p }; setPlugin(host.id, n); set(n); };
  const link = `${location.origin}/#/e/${CODE}`;

  useEffect(() => {
    if (step < 0) return;
    const t = setTimeout(() => {
      if (step < SYNC.length - 1) setStep(step + 1);
      else { setStep(-1); update({ active: true, block: true }); }
    }, 800);
    return () => clearTimeout(t);
  }, [step]);

  const copy = () => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});

  return (
    <Frame host={host} view="host">
      <main className="lu-host">
        <h1>{TITLE}</h1>
        <div className="lu-tabs">
          {host.tabs.map((t) => (
            <span key={t} className={t === "Coincide" ? "on" : ""} aria-current={t === "Coincide" ? "page" : undefined}>{t}</span>
          ))}
        </div>

        {!plugin.active ? (
          <section className="lu-card lu-install">
            <Logo size={64} />
            <h2>Let your guests know who to say hello to</h2>
            <p>Coincide shows each attendee who they share concerts, cities or hobbies with. It appears inside your event page.</p>
            {step < 0
              ? <button className="lu-btn" onClick={() => setStep(0)}>Turn on for this event</button>
              : <ul className="lu-sync" aria-live="polite">{SYNC.map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>{s}</li>)}</ul>}
          </section>
        ) : (
          <>
            <div className="lu-between or-top">
              <div className="or-seg" role="group" aria-label="Section">
                <button aria-pressed={tab === "results"} className={tab === "results" ? "on" : ""} onClick={() => setTab("results")}>Results</button>
                <button aria-pressed={tab === "scout"} className={tab === "scout" ? "on" : ""} onClick={() => setTab("scout")}>Participants</button>
                <button aria-pressed={tab === "settings"} className={tab === "settings" ? "on" : ""} onClick={() => setTab("settings")}>Settings</button>
              </div>
              <a href={`#/${host.id}`}>See it on the event page</a>
            </div>
            {tab === "results" ? <Results /> : tab === "scout" ? <Scout /> : <>
            <section className="lu-section">
              <h2>Where it appears</h2>
              <div className="lu-card lu-settings">
                <Setting title="Block on the event page" sub="Seen by guests with a confirmed spot." on={plugin.block} onChange={(block) => update({ block })} />
                <Setting title="Chat to find people" sub="The attendee writes who they're looking for and Coincide suggests people." on={plugin.chat} onChange={(chat) => update({ chat })} />
                <Setting title={host.message} sub="Each guest fills in their profile before arriving." on={plugin.email} onChange={(email) => update({ email })} />
              </div>
              {plugin.email && (
                <div className="lu-email">
                  <small>Preview</small>
                  <b>Your spot is confirmed</b>
                  <p>Before you come, share three things about yourself and we'll tell you who you have in common with in the room.</p>
                  <a className="lu-btn" href={`#/${host.id}/onboarding`}>Create my profile</a>
                </div>
              )}
            </section>

            <section className="lu-section">
              <h2>Direct link</h2>
              <p>Paste it into the event description or a message to your guests.</p>
              <div className="lu-link"><code>{link}</code><button onClick={copy}>{copied ? "Copied" : "Copy"}</button></div>
              <button className="lu-off" onClick={() => update({ active: false })}>Turn off Coincide for this event</button>
            </section>
            </>}
          </>
        )}
      </main>
    </Frame>
  );
}

function Setting({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void }) {
  return <div><div><b>{title}</b><span>{sub}</span></div><Switch on={on} onChange={onChange} label={title} /></div>;
}
