import { useLabels } from "../lib/labels";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { t } from "../lib/i18n";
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
  const tl = useLabels();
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
      <h2>{t("Perfiles recomendados", "Recommended profiles")}</h2>
      {error ? <><p role="alert">{error}</p><button className="or-btn" onClick={load}>{t("Reintentar", "Retry")}</button></> : <p role="status">{t("Buscando perfiles para tu evento…", "Finding profiles for your event…")}</p>}
    </section>
  );

  const c = res.criteria;
  const filters = [
    c.onlyAreas.length && t(`solo ${c.onlyAreas.join(", ")}`, `only ${c.onlyAreas.map(tl).join(", ")}`), c.onlyCities.length && t(`solo de ${c.onlyCities.join(", ")}`, `only from ${c.onlyCities.map(tl).join(", ")}`),
    c.noAreas.length && t(`sin ${c.noAreas.join(", ")}`, `no ${c.noAreas.map(tl).join(", ")}`), c.noCities.length && t(`nadie de ${c.noCities.join(", ")}`, `nobody from ${c.noCities.map(tl).join(", ")}`),
    c.removed.length && t(`${c.removed.length} ${c.removed.length === 1 ? "quitada" : "quitadas"} a mano`, `${c.removed.length} removed by hand`),
  ].filter(Boolean).join(" · ");

  return (
    <section className="sc">
      <div className="sc-head">
        <h2>{res.total === 1 ? t("La persona que mejor encaja", "The best-fitting person") : t(`Los ${res.people.length} que mejor encajan`, `The ${res.people.length} best fits`)}</h2>
        <p>{t(`Elegidos entre ${res.pool} perfiles según la descripción de tu evento: eventos parecidos a los que han ido y sector afín.`, `Picked from ${res.pool} profiles based on your event description: similar events they've attended and related industry.`)}{filters && t(` Filtros: ${filters}.`, ` Filters: ${filters}.`)}</p>
        <div className="sc-chat" aria-live="polite">
          {chat.map((l, i) => <p key={i} className={l.mine ? "mine" : ""}>{l.text}</p>)}
        </div>
        <form className="lu-link" onSubmit={ask}>
          <input aria-label={t("Pide cambios en la lista", "Ask for changes to the list")} maxLength={500} placeholder={t("Solo gente de Madrid, más perfiles de finanzas, quita a…", "Only people from Madrid, more finance profiles, remove…")} value={text} onChange={(e) => setText(e.target.value)} />
          <button disabled={busy || !text.trim()}>{busy ? t("Ajustando…", "Adjusting…") : t("Enviar", "Send")}</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
      <ul className="sc-grid">
        {res.people.map((p, i) => (
          <li key={p.id}>
            <div className="sc-who">
              <Avatar src={p.photo} name={p.name} size={52} />
              <div><b>{p.name}</b><span>{tl(p.area)} · {tl(p.city)}</span></div>
              <em aria-label={t(`Puesto ${i + 1}`, `Rank ${i + 1}`)}>{i + 1}</em>
            </div>
            <p>{p.hits.length === 1 ? t("1 evento parecido", "1 similar event") : t(`${p.hits.length} eventos parecidos`, `${p.hits.length} similar events`)}{c.areas.includes(p.area) && <i>{t("Sector afín", "Related industry")}</i>}</p>
            <div className="sc-tags">{p.hits.map((h) => <span key={h.label + h.year}>{tl(h.label)} · {h.year}</span>)}</div>
            <button className="or-btn" disabled={invited.includes(p.id)} onClick={() => setInvited([...invited, p.id])}>{invited.includes(p.id) ? t("✓ Invitado", "✓ Invited") : t("Invitar", "Invite")}</button>
          </li>
        ))}
      </ul>
      {invited.length > 0 && <p className="lu-note" role="status">{invited.length === 1 ? t("1 invitación marcada", "1 invitation marked") : t(`${invited.length} invitaciones marcadas`, `${invited.length} invitations marked`)}{t(". En la demo no se envían.", ". They aren't sent in the demo.")}</p>}
    </section>
  );
}
