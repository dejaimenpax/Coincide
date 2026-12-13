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
      <h2>Recommended profiles</h2>
      {error ? <><p role="alert">{error}</p><button className="or-btn" onClick={load}>Retry</button></> : <p role="status">Looking for profiles for your event…</p>}
    </section>
  );

  const c = res.criteria;
  const filters = [
    c.onlyAreas.length && `only ${c.onlyAreas.join(", ")}`, c.onlyCities.length && `only from ${c.onlyCities.join(", ")}`,
    c.noAreas.length && `without ${c.noAreas.join(", ")}`, c.noCities.length && `nobody from ${c.noCities.join(", ")}`,
    c.removed.length && `${c.removed.length} removed by hand`,
  ].filter(Boolean).join(" · ");

  return (
    <section className="lu-section">
      <h2>Recommended profiles</h2>
      <p>Based on your event description, {res.total === 1 ? "1 person fits" : `${res.total} people fit`} out of {res.pool}{c.events.length ? ` because they went to ${c.events.join(", ")}` : ""}.{filters && ` Filters: ${filters}.`}</p>
      <div aria-live="polite">
        {chat.map((l, i) => <p key={i} style={{ marginTop: 8, textAlign: l.mine ? "right" : "left", fontWeight: l.mine ? 600 : 400 }}>{l.text}</p>)}
      </div>
      <form className="lu-link" onSubmit={ask} style={{ margin: "12px 0" }}>
        <input aria-label="Ask for changes to the list" maxLength={500} placeholder="Only people from Madrid, more finance profiles, remove…" value={text} onChange={(e) => setText(e.target.value)} style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "none", font: "inherit" }} />
        <button disabled={busy || !text.trim()}>{busy ? "Adjusting…" : "Send"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul className="or-do">
        {res.people.map((p) => (
          <li key={p.id}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <Avatar src={p.photo} name={p.name} size={44} />
              <div><b>{p.name}</b><p>{p.hits.map((h) => `${h.label} ${h.year}`).join(" · ")} · {p.area}, {p.city}</p></div>
            </div>
            <button className="or-btn" disabled={invited.includes(p.id)} onClick={() => setInvited([...invited, p.id])}>{invited.includes(p.id) ? "Invited" : "Invite"}</button>
          </li>
        ))}
      </ul>
      {res.total > res.people.length && <p className="lu-note">You see the first {res.people.length}.</p>}
      {invited.length > 0 && <p className="lu-note" role="status">Invitations aren't sent in the demo.</p>}
    </section>
  );
}
