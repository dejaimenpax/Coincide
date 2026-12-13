import { useEffect, useState } from "react";
import { api, local } from "../api";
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
      <div className="lu-card-head lu-between"><span>Before we show you who you have in common with</span><By /></div>
      <div className="lu-card-body lu-consent">
        {state === "error" && <p role="alert">I couldn't read your registration. Reload the page.</p>}
        {!facts ? state !== "error" && <p aria-busy="true">Reading your registration…</p> : (
          <>
            <h3>This is what we know about you</h3>
            <p>{facts.length} items from your registration: studies, work, places, interests and what you can help with or want help with. Your job title is never shown.</p>
            {custom && <div className="lu-chips">
              {facts.map((f) => (
                <button key={f.id} aria-pressed={!off.includes(f.id)} title={CATEGORIES[f.category].title} onClick={() => setOff(off.includes(f.id) ? off.filter((x) => x !== f.id) : [...off, f.id])}>
                  <CatIcon cat={f.category} size={14} />{f.label}{f.year ? ` · ${f.year}` : ""}
                </button>
              ))}
            </div>}
            <label className="lu-opt"><input type="checkbox" checked={linkedin} onChange={(e) => setLinkedin(e.target.checked)} /><span>Share my LinkedIn with people I talk to</span></label>
            <button className="lu-btn" disabled={state === "saving"} onClick={share}>Accept and see matches</button>
            <button className="lu-btn ghost" aria-expanded={custom} onClick={() => setCustom(!custom)}>{custom ? "Hide my items" : "Customize"}</button>
            <button className="lu-talk" onClick={talk}>I'd rather tell it in a chat</button>
          </>
        )}
      </div>
    </section>
  );
}
