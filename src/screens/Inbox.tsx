import { useCallback, useEffect, useState } from "react";
import { api, local } from "../api";
import { Contact } from "../components/Contact";
import { Avatar, Chevron, Nav } from "../components/ui";
import { demoDay, setDemoDay, today } from "../lib/day";
import { t } from "../lib/i18n";
import type { PeopleResponse, Talked } from "../lib/types";

/** Los mensajes con la gente con la que has hablado: la lista y, al tocar una, su chat. */
export function Inbox({ code, otherId }: { code: string; otherId?: string }) {
  const me = local.getMe(code);
  const meId = me?.id;
  const [data, setData] = useState<PeopleResponse | null>(null);
  const [error, setError] = useState("");
  const [, setDay] = useState(demoDay);

  const load = useCallback(() => {
    if (!meId) { location.hash = `/e/${code}`; return; }
    api.people(code, meId).then((r) => { setData(r); setError(""); }).catch((e) => setError(e.message));
  }, [code, meId]);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  const p = data?.people.find((x) => x.id === otherId);
  const back = <a className="nav-btn" href={otherId ? `#/e/${code}/mensajes` : `#/e/${code}`} style={{ textDecoration: "none" }}><Chevron /> {otherId ? t("Mensajes", "Messages") : t("La sala", "The room")}</a>;
  if (!me || !data) return <><Nav left={back} /><p className="subtitle center" style={{ marginTop: 80 }}>{error || <span className="spinner" style={{ display: "inline-block" }} />}</p></>;

  const later = () => { const d = new Date(`${today()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 2); setDemoDay(d.toISOString().slice(0, 10)); setDay(demoDay()); };

  if (p) return (
    <>
      <Nav left={back} />
      <header className="inbox-who"><Avatar src={p.photo} name={p.name} size={56} /><div><h1>{p.name}</h1><p>{p.common}</p></div></header>
      <div className="inbox-chat"><Contact code={code} meId={me.id} p={p} onChange={setData} onLater={me.demoMe ? later : undefined} start /></div>
    </>
  );

  // Primero quien te ha contestado, luego los chats abiertos y al final a quién no has escrito.
  const rank = (x: Talked) => (!x.messages.length ? 0 : x.messages.at(-1)!.mine ? 1 : 2);
  return (
    <>
      <Nav left={back} />
      <h1 className="me-h2">{t("Mensajes", "Messages")}</h1>
      {!data.people.length && <p className="subtitle">{t("Cuando hables con alguien y confirmes su código, podrás escribirle desde aquí.", "Once you talk to someone and confirm their code, you can message them from here.")}</p>}
      <div className="people">
        {[...data.people].sort((a, b) => rank(b) - rank(a)).map((x) => (
          <a key={x.id} className="met-row inbox-row" href={`#/e/${code}/mensajes/${x.id}`}>
            <Avatar src={x.photo} name={x.name} size={48} />
            <span><b>{x.name}</b><small>{x.messages.at(-1)?.text ?? t("Aún no le has escrito", "You haven't written yet")}</small></span>
            {x.messages.length > 0 && <em className={rank(x) === 2 ? "hot" : ""}>{rank(x) === 2 ? t("Te ha respondido", "Replied") : t("Sin respuesta", "No reply")}</em>}
          </a>
        ))}
      </div>
    </>
  );
}
