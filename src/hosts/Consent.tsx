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
      <div className="lu-card-head lu-between"><span>Antes de enseñarte con quién coincides</span><By /></div>
      <div className="lu-card-body lu-consent">
        {state === "error" && <p role="alert">No he podido leer tu inscripción. Recarga la página.</p>}
        {!facts ? state !== "error" && <p aria-busy="true">Leyendo tu inscripción…</p> : (
          <>
            <h3>Esto es lo que sabemos de ti</h3>
            <p>{facts.length} datos de tu inscripción: estudios, trabajo, sitios, gustos y en qué puedes ayudar o quieres ayuda. Tu cargo no se enseña nunca.</p>
            {custom && <div className="lu-chips">
              {facts.map((f) => (
                <button key={f.id} aria-pressed={!off.includes(f.id)} title={CATEGORIES[f.category].title} onClick={() => setOff(off.includes(f.id) ? off.filter((x) => x !== f.id) : [...off, f.id])}>
                  <CatIcon cat={f.category} size={14} />{f.label}{f.year ? ` · ${f.year}` : ""}
                </button>
              ))}
            </div>}
            <label className="lu-opt"><input type="checkbox" checked={linkedin} onChange={(e) => setLinkedin(e.target.checked)} /><span>Compartir mi LinkedIn con quien yo hable</span></label>
            <button className="lu-btn" disabled={state === "saving"} onClick={share}>Aceptar y ver coincidencias</button>
            <button className="lu-btn ghost" aria-expanded={custom} onClick={() => setCustom(!custom)}>{custom ? "Ocultar mis datos" : "Personalizar"}</button>
            <button className="lu-talk" onClick={talk}>Prefiero contarlo charlando</button>
          </>
        )}
      </div>
    </section>
  );
}
