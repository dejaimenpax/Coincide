import { useEffect, useState } from "react";
import { api } from "../api";
import type { Insights } from "../lib/types";
import { CODE, TITLE } from "./hosts";
import { RoomMap, type MapView } from "./RoomMap";

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayOf = (at: string) => DAYS[new Date(`${at.slice(0, 10)}T12:00:00`).getDay()];
const hourOf = (at: string) => Number(at.slice(11, 13));

const VIEWS: [MapView, string][] = [["before", "Before"], ["possible", "With Coincide"], ["now", "Have talked"]];

/** Qué está pasando en la sala, qué puede hacer quien organiza y qué queda después. */
export function Results() {
  const [d, setD] = useState<Insights | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const load = () => api.insights(CODE).then((r) => { setD(r); setError(false); }).catch(() => setError(true));
    load();
    const t = setInterval(load, 6000); // los encuentros se confirman en directo
    return () => clearInterval(t);
  }, []);
  if (!d) return error ? <p className="lu-note">The data couldn't be loaded. Reload the page.</p> : <div className="lu-card lu-skeleton" style={{ marginTop: 24 }} aria-busy="true" />;
  return (
    <>
      <Headline d={d} />
      <Room d={d} />
      <Actions d={d} />
      <div className="or-two"><Hours d={d} /><Topics d={d} /></div>
      <After d={d} />
    </>
  );
}

function Headline({ d }: { d: Insights }) {
  const [copied, setCopied] = useState(false);
  const peak = [...d.hours].sort((a, b) => b.n - a.n)[0];
  const report = [
    TITLE, "",
    `${d.met} of ${d.people} attendees have met someone (${pct(d.met, d.people)}%).`,
    `${n(d.talks, "meeting confirmed", "meetings confirmed")} with a code. ${d.fresh} are between people who didn't know each other.`,
    `${d.crossed} connect people from different groups.`,
    `In ${d.useful} of the ${d.rated} meetings rated by both people, both found it useful.`,
    `They agreed on ${n(d.steps, "thing", "things")} and have already done ${d.done}.`,
    `What brings the room together most: ${d.topics.slice(0, 3).map((t) => t.label).join(", ")}.`,
    peak?.n ? `Best time: ${dayOf(peak.at)} at ${hourOf(peak.at)}:00.` : "",
    ...(d.simulated ? ["", `Demo data: ${d.simulated} of the ${d.talks} meetings are simulated.`] : []),
  ].join("\n");
  const copy = () => navigator.clipboard.writeText(report).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
  return (
    <section className="or-head">
      <div>
        <div className="or-hero">
          <strong>{pct(d.met, d.people)}<small>%</small></strong>
          <h2>{d.met} of {d.people} attendees have already met someone</h2>
          <i aria-hidden><u style={{ width: `${pct(d.met, d.people)}%` }} /></i>
        </div>
        <button className="or-btn" onClick={copy}>{copied ? "Copied" : "Copy summary for sponsors"}</button>
      </div>
      <dl>
        <div><dt>Confirmed meetings</dt><dd>{d.talks}</dd></div>
        <div><dt>Useful to both</dt><dd>{d.useful}<small> of {d.rated}</small></dd></div>
        <div><dt>Between people who didn't know each other</dt><dd>{d.fresh}</dd></div>
        <div><dt>Things they agreed on</dt><dd>{d.steps}</dd></div>
      </dl>
      {d.simulated > 0 && <p className="or-sim">Demo: {d.simulated} of the {d.talks} meetings are simulated, with what came out of them. {d.live ? `${n(d.live, "is real, confirmed", "are real, confirmed")} with a code in this demo.` : "The ones you confirm are added instantly."}</p>}
    </section>
  );
}

function Room({ d }: { d: Insights }) {
  const [view, setView] = useState<MapView>("now");
  const [focus, setFocus] = useState<number | null>(null);
  const g = focus === null ? null : d.map.groups[focus];
  const text: Record<MapView, string> = {
    before: `${n(d.known, "pair already knew each other", "pairs already knew each other")}. ${n(d.alone, "person arrived", "people arrived")} without knowing anyone.`,
    possible: `${n(d.pairs, "pair has", "pairs have")} something in common to talk about. That's ${Math.round(d.pairs / Math.max(1, d.known))} times as many as already knew each other.`,
    now: `${n(d.talks, "pair has already talked", "pairs have already talked")}. ${d.crossed} connect people from different groups.`,
  };
  const detail = g && (view === "now" ? `${g.label}: ${g.met} of ${g.n} have already talked to someone.` : `${g.label}: ${n(g.n, "person", "people")}.`);
  return (
    <section className="or-sec">
      <div className="or-map-head">
        <h2>Your room map</h2>
        <div className="or-seg" role="group" aria-label="What the map shows">
          {VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{label}</button>)}
        </div>
      </div>
      <p aria-live="polite">{text[view]}</p>
      <div className="lu-card or-map">
        <RoomMap map={d.map} view={view} focus={focus} onFocus={setFocus} label={`Room map. ${text[view]} The table below has the data by group.`} />
        <p className="or-map-note">{detail ?? "Each dot is a person, without a name, next to the topic that connects them to the most people."}</p>
      </div>
      <details className="or-table">
        <summary>See the map as a table</summary>
        <table>
          <thead><tr><th scope="col">Group</th><th scope="col">People</th><th scope="col">Have talked</th><th scope="col">Not yet</th></tr></thead>
          <tbody>{d.map.groups.map((x) => <tr key={x.label}><th scope="row">{x.label}</th><td>{x.n}</td><td>{x.met}</td><td>{x.n - x.met}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

function Actions({ d }: { d: Insights }) {
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState("");
  const waiting = d.people - d.met;
  const tables = [...d.topics].filter((t) => t.waiting >= 3).sort((a, b) => b.waiting - a.waiting || b.people - a.people).slice(0, 2);
  const call = (label: string) => `If ${/summit|congress|sound|final|marat|sanferm/i.test(label) ? `you were at ${label}` : `you're into ${label}`}, let's meet in 10 minutes at the coffee bar.`;
  const copy = (label: string) => navigator.clipboard.writeText(call(label)).then(() => { setCopied(label); setTimeout(() => setCopied(""), 1800); }).catch(() => {});
  if (!waiting && !tables.length) return null;
  return (
    <section className="or-sec">
      <h2>What you can do now</h2>
      <ul className="or-do">
        {waiting > 0 && (
          <li>
            <div><b>{n(waiting, "person hasn't talked", "people haven't talked")} to anyone yet</b><p role={sent ? "status" : undefined}>{sent ? "Ping ready. Nothing is sent in the demo." : "Send them a ping with someone they have in common with. Each one sees who, you don't."}</p></div>
            <button className="or-btn" disabled={sent} onClick={() => setSent(true)}>{sent ? "Done" : "Ping them"}</button>
          </li>
        )}
        {tables.map((t) => (
          <li key={t.label}>
            <div><b>Bring together the {t.label} crowd</b><p>There are {t.people} in the room and {t.waiting} haven't talked to anyone yet.</p></div>
            <button className="or-btn" onClick={() => copy(t.label)}>{copied === t.label ? "Copied" : "Copy announcement"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hours({ d }: { d: Insights }) {
  const max = Math.max(1, ...d.hours.map((h) => h.n));
  const peak = d.hours.find((h) => h.n === max);
  const days = [...new Set(d.hours.map((h) => h.at.slice(0, 10)))];
  return (
    <section className="or-sec">
      <h2>When they meet</h2>
      <p>{peak && peak.n ? `The best time was ${dayOf(peak.at)} at ${hourOf(peak.at)}:00. Leave a long break at that time.` : "No meetings yet."}</p>
      <div className="or-hours" role="img" aria-label={`Meetings per hour. ${d.hours.map((h) => `${dayOf(h.at)} at ${hourOf(h.at)}: ${h.n}`).join("; ")}.`}>
        {days.map((day) => {
          const list = d.hours.filter((h) => h.at.startsWith(day));
          return (
            <div key={day} style={{ flexGrow: list.length }}>
              <div className="or-cols">
                {list.map((h) => (
                  <span key={h.at} data-tip={`${hourOf(h.at)}:00, ${n(h.n, "meeting", "meetings")}`}>
                    {h === peak && h.n > 0 && <b>{h.n}</b>}<i style={{ height: `${(h.n / max) * 120}px` }} /><small>{hourOf(h.at)}</small>
                  </span>
                ))}
              </div>
              <em>{dayOf(`${day}T12`)}</em>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Topics({ d }: { d: Insights }) {
  const top = d.topics.slice(0, 6), max = Math.max(1, ...top.map((t) => t.people));
  return (
    <section className="or-sec">
      <h2>What brings your room together</h2>
      <p>Topics shared by at least 3 people. Useful for the talk, the music or the sponsor.</p>
      <div className="or-bars">
        {top.map((t) => <div key={t.label}><span>{t.label}</span><i><u style={{ width: `${(t.people / max) * 100}%` }} /></i><b>{t.people}</b></div>)}
      </div>
    </section>
  );
}

function After({ d }: { d: Insights }) {
  const rows: [string, number, number][] = [
    ["Have something in common with someone", d.withMatch, d.people],
    ["Have talked to someone", d.met, d.people],
    ["Meetings where they noted what they talked about", d.noted, d.talks],
    ["Things they agreed on, already done", d.done, d.steps],
  ];
  return (
    <section className="or-sec">
      <h2>From hello to what comes after</h2>
      <p>In Nova's data, 85 of the 121 relationships that started at an event have had no contact for more than six months. Coincide reminds people what they agreed to do.</p>
      <div className="or-steps">
        {rows.map(([label, a, b]) => <div key={label}><span>{label}</span><b>{a} of {b}</b><i><u style={{ width: `${pct(a, b)}%` }} /></i></div>)}
      </div>
      <p className="lu-note">You only see counts. You don't see who talked to whom, what each person shared, or their notes.</p>
    </section>
  );
}
