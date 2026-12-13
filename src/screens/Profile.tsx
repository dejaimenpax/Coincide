import { Useful } from "../components/Contact";
import { useCallback, useEffect, useState } from "react";
import { api, local } from "../api";
import { Completeness } from "../components/Completeness";
import { completeness } from "../lib/complete";
import { Points } from "../components/Points";
import { Reminders, TalkNote } from "../components/Talked";
import { Avatar, Chevron, Nav, Switch } from "../components/ui";
import { dayName, dayOf, demoDay, setDemoDay } from "../lib/day";
import { POINTS, type Attendee, type EventInfo, type PeopleResponse, type Talked } from "../lib/types";
import { FactsList } from "./EventScreen";
import { Onboarding } from "./Onboarding";

/** Los borradores de charlas viven en la pestaña: se van con las conversaciones. */
const clearDrafts = (code: string) => Object.keys(sessionStorage).filter((k) => k.startsWith(`coincide:hablado:${code}:`)).forEach((k) => sessionStorage.removeItem(k));

/** Tu perfil: puntos, tu código, lo pendiente y la gente con la que has hablado. */
export function Profile({ code, as }: { code: string; as?: string }) {
  // "as" es solo de la maqueta: enseña el perfil de un asistente simulado para ver lo que le llega.
  const [me, setMe] = useState<Attendee | null>(() => (as ? null : local.getMe(code)));
  const [room, setRoom] = useState<{ event: EventInfo; attendees: Attendee[] } | null>(null);
  const [data, setData] = useState<PeopleResponse | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [day, setDay] = useState(demoDay);
  const meId = me?.id;
  const [opened, setOpened] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [allDue, setAllDue] = useState(false);

  const load = useCallback(() => {
    if (!meId) { if (as) return; location.hash = `/e/${code}`; return; }
    api.people(code, meId).then((r) => { setData(r); setError(""); }).catch((e) => setError(e.message));
  }, [code, meId, as]);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000); // si alguien mete tu código, lo ves al momento
    return () => clearInterval(t);
  }, [load, day]);
  useEffect(() => { 
    api.event(code).then((r) => {
      setRoom(r);
      const mine = !as && r.attendees.find((x) => x.id === meId);
      if (mine) setMe(local.sync(code, mine));
      if (!as) return;
      const a = r.attendees.find((x) => x.id === as && x.seed);
      if (a) setMe(a); else location.hash = `/e/${code}/perfil`;
    }).catch((e) => setError(e.message));
  }, [code, as]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return error ? <p className="subtitle center" style={{ marginTop: 80 }}>{error}</p> : null;
  if (editing && room) return (
    <Onboarding event={room.event} attendees={room.attendees.filter((a) => a.id !== me.id)} existing={me} onCancel={() => setEditing(false)}
      onDone={(saved) => { local.setMe(code, saved); setMe(saved); setEditing(false); }} />
  );

  const back = <a className="nav-btn" href={as ? `#/e/${code}/perfil` : `#/e/${code}`} style={{ textDecoration: "none" }}><Chevron /> {as ? "Back to your profile" : "The room"}</a>;
  if (!data) return <><Nav left={back} /><p className="subtitle center" style={{ marginTop: 80 }}>{error || <span className="spinner" style={{ display: "inline-block" }} />}</p></>;

  // Para la maqueta: salta al día en que toca el primer paso pendiente.
  const next = data.people.flatMap((p) => [...(p.note?.steps ?? []), ...p.received]).filter((s) => !s.done && !s.dropped && !data.reminders.some((r) => r.id === s.id)).map((s) => s.due).sort()[0];
  const jump = (d: string | null) => { setDemoDay(d); setDay(demoDay()); };
  const mine = me.facts.filter((f) => f.visible);

  // Con mucha gente: una línea por persona, primero quien te ha contestado o con quien tienes algo pendiente.
  const pending = (p: Talked) => [...(p.note?.steps ?? []), ...p.received].filter((s) => !s.done && !s.dropped).length;
  const rank = (p: Talked) => (p.messages.at(-1)?.mine === false ? 2 : pending(p) ? 1 : 0);
  const status = (p: Talked) => {
    const n = pending(p), last = p.messages.at(-1);
    if (last && !last.mine) return "Replied";
    if (last) return "Message sent";
    if (n) return n === 1 ? "1 thing pending" : `${n} things pending`;
    return p.note ? p.common : "Tell me what you talked about";
  };
  const found = [...data.people].sort((a, b) => rank(b) - rank(a)).filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = all || query ? found : found.slice(0, 8);

  return (
    <>
      <Nav left={back} title={me.name} />
      {as && <p className="mock-as">Mockup: this is how {me.name} sees their profile</p>}
      <header className="me-head">
        <Avatar src={me.photo} name={me.name} size={72} />
        <div><h1>{me.name}</h1><p>{data.people.length === 0 ? "You haven't talked to anyone yet" : data.people.length === 1 ? "You've talked to 1 person" : `You've talked to ${data.people.length} people`}</p></div>
      </header>

      <div className="me-stats">
        <div><b><Points id={`${code}/${me.id}`} value={data.points} /></b><span>points</span></div>
        <div><b className="code">{data.pin}</b><span>your code</span></div>
      </div>
      <p className="section-footer">Show your code to whoever talks to you: you each get {POINTS.meet} points. Telling me what you talked about adds {POINTS.note} more, and doing what you agreed, another {POINTS.step}.</p>

      <div style={{ height: 24 }} />
      <Reminders code={code} meId={me.id} items={allDue ? data.reminders : data.reminders.slice(0, 3)} onChange={setData} />
      {!allDue && data.reminders.length > 3 && <button className="btn plain" onClick={() => setAllDue(true)}>See {data.reminders.length - 3} more pending</button>}

      <h2 className="me-h2">Your people</h2>
      {data.people.length === 0 && (
        <p className="subtitle">When you talk to someone, open their card and tap "We've talked". They'll stay here so you don't lose track of them.</p>
      )}
      {data.people.length > 5 && <div className="search"><input type="search" aria-label="Search your people" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} /></div>}
      <div className="people">
        {shown.map((p) => {
          const isOpen = data.people.length === 1 || opened === p.id;
          return (
            <article key={p.id} className="met">
              <button className="met-row" aria-expanded={isOpen} onClick={() => setOpened(isOpen ? null : p.id)}>
                <Avatar src={p.photo} name={p.name} size={44} />
                <span><b>{p.name}</b><small className={rank(p) ? "hot" : ""}>{status(p)}</small></span>
                <em>{dayName(dayOf(p.at))}</em>
              </button>
              {isOpen && <div className="met-body">
                {p.common && <p className="row-sub">{p.common}</p>}
                <TalkNote code={code} meId={me.id} p={p} onChange={setData} preview={!!as} />
                {!as && <Useful code={code} meId={me.id} p={p} onChange={setData} />}
                {!as && <a className="btn secondary" style={{ textDecoration: "none" }} href={`#/e/${code}/mensajes/${p.id}`}>Write to {p.name.split(" ")[0]}</a>}
                {!as && <a className="mock-link" href={`#/e/${code}/${p.id}`}>See their card</a>}
                {!as && me.demoMe && p.note?.steps.some((s) => s.owner !== "me") && <a className="mock-link" href={`#/e/${code}/perfil/${p.id}`}>Mockup: see {p.name.split(" ")[0]}'s profile</a>}
              </div>}
            </article>
          );
        })}
      </div>
      {shown.length < found.length && <button className="btn plain" onClick={() => setAll(true)}>See {found.length - shown.length} more</button>}
      {query && !found.length && <p className="subtitle">Nobody with that name.</p>}
      {error && <p className="ob-error" role="alert" style={{ margin: "12px 24px" }}>{error}</p>}

      {!as && <>
      <div className="me-findable">
        <div><b>Let people find me in the room</b><p>People who have something in common with you can ping you to meet. You decide whether to accept.</p></div>
        <Switch label="Let people find me in the room" on={!me.noFind} onChange={(v) => api.saveMe(code, me.id, { name: me.name, photo: me.photo, facts: me.facts, noFind: !v }).then((a) => { local.setMe(code, a); setMe(a); }).catch((e) => setError(e.message))} />
      </div>
      <h2 className="me-h2">Your profile</h2>
      <div className="me-complete">
        <Completeness id={code} facts={me.facts} skipped={local.getSkipped(code)} />
        {completeness(me.facts, local.getSkipped(code)).missing.length > 0 && <a className="text-link" href={`#/e/${code}/facts/completar`}>Complete with a chat</a>}
      </div>
      <h2 className="me-h2">What you show about yourself</h2>
      <p className="row-sub" style={{ margin: "0 24px" }}>{mine.length === 1 ? "1 visible fact" : `${mine.length} visible facts`}{me.facts.length > mine.length && ` and ${me.facts.length - mine.length} hidden`}</p>
      <FactsList facts={mine} />
      <div style={{ padding: "20px 24px 0", display: "grid", gap: 8 }}>
        <a className="btn secondary" href={`#/e/${code}/facts`}>Edit my facts with a chat</a>
        <button className="btn plain" disabled={!room} onClick={() => setEditing(true)}>Change name, photo or edit by hand</button>
        <button className="btn plain" onClick={() => { local.clearMe(code); location.hash = `/e/${code}`; }}>Sign out of this device</button>
      </div>

      </>}

      {(me.demoMe || as) && (
        <div className="mock-tools">
          <span>Mockup{day ? `: it's ${new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "long" })}` : ""}</span>
          {!as && <button onClick={() => api.demoFind(code, me.id).then((l) => { location.hash = `/e/${code}/buscar/${l.at(-1)!.person.id}`; }).catch((e) => setError(e.message))}>Have someone look for me</button>}
          {next && <button onClick={() => jump(next)}>Go to the day of the next reminder</button>}
          {day && <button onClick={() => jump(null)}>Back to today</button>}
          {!as && data.people.length > 0 && <button onClick={() => { jump(null); clearDrafts(code); api.demoClearPeople(code, me.id).then(setData).catch((e) => setError(e.message)); }}>Delete my conversations</button>}
        </div>
      )}
    </>
  );
}
