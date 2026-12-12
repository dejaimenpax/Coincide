import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { Avatar } from "../components/ui";
import { CODE, DESCRIPTION, TITLE } from "./hosts";

type Result = Awaited<ReturnType<typeof api.scout>>;
type Line = { mine: boolean; text: string };
// Para no perder los ajustes al cambiar de pestaña.
let saved: { res: Result; chat: Line[]; invited: string[] } | null = null;

/** Para quien organiza: gente de la base de Coincide recomendada para su evento, ajustable por chat. */
export function Scout() {
  const [res, setRes] = useState<Result | null>(saved?.res ?? null);
  const [chat, setChat] = useState<Line[]>(saved?.chat ?? []);
  const [invited, setInvited] = useState<string[]>(saved?.invited ?? []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (res) saved = { res, chat, invited }; }, [res, chat, invited]);
  const load = () => { setError(""); api.scout(CODE, { description: `${TITLE}. ${DESCRIPTION}` }).then(setRes).catch((e) => setError(e.message)); };
  useEffect(() => { if (!res) load(); }, []);

  const ask = (e: FormEvent) => {
    e.preventDefault();
    const message = text.trim();
    if (!message || !res || busy) return;
    setBusy(true); setError("");
    api.scout(CODE, { message, criteria: res.criteria })
      .then((r) => { setRes(r); setChat((c) => [...c, { mine: true, text: message }, { mine: false, text: r.reply }]); setText(""); })
      .catch((x) => setError(x.message))
      .finally(() => setBusy(false));
  };

  if (!res) return (
    <section className="lu-section">
      <h2>Perfiles recomendados</h2>
      {error ? <><p role="alert">{error}</p><button className="or-btn" onClick={load}>Reintentar</button></> : <p role="status">Buscando perfiles para tu evento…</p>}
    </section>
  );

  const c = res.criteria;
  const filters = [
    c.onlyAreas.length && `solo ${c.onlyAreas.join(", ")}`, c.onlyCities.length && `solo de ${c.onlyCities.join(", ")}`,
    c.noAreas.length && `sin ${c.noAreas.join(", ")}`, c.noCities.length && `nadie de ${c.noCities.join(", ")}`,
    c.removed.length && `${c.removed.length} ${c.removed.length === 1 ? "quitada" : "quitadas"} a mano`,
  ].filter(Boolean).join(" · ");

  return (
    <section className="sc">
      <div className="sc-head">
        <h2>{res.total === 1 ? "La persona que mejor encaja" : `Los ${res.people.length} que mejor encajan`}</h2>
        <p>Elegidos entre {res.pool} perfiles según la descripción de tu evento: eventos parecidos a los que han ido y sector afín.{filters && ` Filtros: ${filters}.`}</p>
        <div className="sc-chat" aria-live="polite">
          {chat.map((l, i) => <p key={i} className={l.mine ? "mine" : ""}>{l.text}</p>)}
        </div>
        <form className="lu-link" onSubmit={ask}>
          <input aria-label="Pide cambios en la lista" maxLength={500} placeholder="Solo gente de Madrid, más perfiles de finanzas, quita a…" value={text} onChange={(e) => setText(e.target.value)} />
          <button disabled={busy || !text.trim()}>{busy ? "Ajustando…" : "Enviar"}</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      <ul className="sc-grid">
        {res.people.map((p, i) => (
          <li key={p.id}>
            <div className="sc-who">
              <Avatar src={p.photo} name={p.name} size={52} />
              <div><b>{p.name}</b><span>{p.area} · {p.city}</span></div>
              <em aria-label={`Puesto ${i + 1}`}>{i + 1}</em>
            </div>
            <p>{p.hits.length === 1 ? "1 evento parecido" : `${p.hits.length} eventos parecidos`}{c.areas.includes(p.area) && <i>Sector afín</i>}</p>
            <div className="sc-tags">{p.hits.map((h) => <span key={h.label + h.year}>{h.label} · {h.year}</span>)}</div>
            <button className="or-btn" disabled={invited.includes(p.id)} onClick={() => setInvited([...invited, p.id])}>{invited.includes(p.id) ? "✓ Invitado" : "Invitar"}</button>
          </li>
        ))}
      </ul>
      {invited.length > 0 && <p className="lu-note" role="status">{invited.length === 1 ? "1 invitación marcada" : `${invited.length} invitaciones marcadas`}. En la demo no se envían.</p>}
    </section>
  );
}
