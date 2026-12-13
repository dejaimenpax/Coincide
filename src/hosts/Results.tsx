import { tl, useLabels } from "../lib/labels";
import { useEffect, useState } from "react";
import { api } from "../api";
import { locale, t } from "../lib/i18n";
import type { Insights } from "../lib/types";
import { CODE, TITLE } from "./hosts";
import { RoomMap, type MapView } from "./RoomMap";

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const dayOf = (at: string) => new Date(`${at.slice(0, 10)}T12:00:00`).toLocaleDateString(locale(), { weekday: "long" });
const hourOf = (at: string) => Number(at.slice(11, 13));

const VIEWS: [MapView, string][] = [["before", t("Antes", "Before")], ["possible", t("Con Coincide", "With Coincide")], ["now", t("Ya han hablado", "Already talked")]];

/** Qué está pasando en la sala, qué puede hacer quien organiza y qué queda después. */
export function Results() {
  const [d, setD] = useState<Insights | null>(null);
  useLabels();
  const [error, setError] = useState(false);
  useEffect(() => {
    const load = () => api.insights(CODE).then((r) => { setD(r); setError(false); }).catch(() => setError(true));
    load();
    const iv = setInterval(load, 6000); // los encuentros se confirman en directo
    return () => clearInterval(iv);
  }, []);
  if (!d) return error ? <p className="lu-note">{t("No se han podido cargar los datos. Recarga la página.", "The data couldn't be loaded. Reload the page.")}</p> : <div className="lu-card lu-skeleton" style={{ marginTop: 24 }} aria-busy="true" />;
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
    t(`${d.met} de ${d.people} asistentes han conocido a alguien (${pct(d.met, d.people)} %).`, `${d.met} of ${d.people} attendees have met someone (${pct(d.met, d.people)}%).`),
    t(`${n(d.talks, "encuentro confirmado", "encuentros confirmados")} con código. ${d.fresh} son entre personas que no se conocían.`, `${n(d.talks, "meeting confirmed", "meetings confirmed")} with a code. ${d.fresh} are between people who didn't know each other.`),
    t(`${d.crossed} unen a gente de grupos distintos.`, `${d.crossed} connect people from different groups.`),
    t(`En ${d.useful} de los ${d.rated} encuentros valorados por los dos, a ambos les fue útil.`, `In ${d.useful} of the ${d.rated} meetings rated by both, both found it useful.`),
    t(`Han quedado en ${n(d.steps, "cosa", "cosas")} y ya han cumplido ${d.done}.`, `They agreed on ${n(d.steps, "thing", "things")} and have already done ${d.done}.`),
    t(`Lo que más une a la sala: ${d.topics.slice(0, 3).map((x) => x.label).join(", ")}.`, `What connects the room most: ${d.topics.slice(0, 3).map((x) => tl(x.label)).join(", ")}.`),
    peak?.n ? t(`La mejor hora: ${dayOf(peak.at)} a las ${hourOf(peak.at)}:00.`, `Best time: ${dayOf(peak.at)} at ${hourOf(peak.at)}:00.`) : "",
    ...(d.simulated ? ["", t(`Datos de demo: ${d.simulated} de los ${d.talks} encuentros son simulados.`, `Demo data: ${d.simulated} of the ${d.talks} meetings are simulated.`)] : []),
  ].join("\n");
  const copy = () => navigator.clipboard.writeText(report).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
  return (
    <section className="or-head">
      <div>
        <div className="or-hero">
          <strong>{pct(d.met, d.people)}<small>%</small></strong>
          <h2>{t(`${d.met} de ${d.people} asistentes ya han conocido a alguien`, `${d.met} of ${d.people} attendees have already met someone`)}</h2>
          <i aria-hidden><u style={{ width: `${pct(d.met, d.people)}%` }} /></i>
        </div>
        <button className="or-btn" onClick={copy}>{copied ? t("Copiado", "Copied") : t("Copiar resumen para patrocinadores", "Copy summary for sponsors")}</button>
      </div>
      <dl>
        <div><dt>{t("Encuentros confirmados", "Confirmed meetings")}</dt><dd>{d.talks}</dd></div>
        <div><dt>{t("Les han servido a los dos", "Useful to both")}</dt><dd>{d.useful}<small> {t("de", "of")} {d.rated}</small></dd></div>
        <div><dt>{t("Entre gente que no se conocía", "Between people who didn't know each other")}</dt><dd>{d.fresh}</dd></div>
        <div><dt>{t("Cosas en las que han quedado", "Things they agreed on")}</dt><dd>{d.steps}</dd></div>
      </dl>
      {d.simulated > 0 && <p className="or-sim">{t(`Demo: ${d.simulated} de los ${d.talks} encuentros son simulados, con lo que salió de ellos.`, `Demo: ${d.simulated} of the ${d.talks} meetings are simulated, along with what came out of them.`)} {d.live ? t(`${n(d.live, "es real, confirmado", "son reales, confirmados")} con código en esta demo.`, `${n(d.live, "is real, confirmed", "are real, confirmed")} with a code in this demo.`) : t("Los que confirmes tú se suman al momento.", "The ones you confirm are added instantly.")}</p>}
    </section>
  );
}

function Room({ d }: { d: Insights }) {
  const [view, setView] = useState<MapView>("now");
  const [focus, setFocus] = useState<number | null>(null);
  const g = focus === null ? null : d.map.groups[focus];
  const text: Record<MapView, string> = {
    before: t(`${n(d.known, "pareja ya se conocía", "parejas ya se conocían")}. ${n(d.alone, "persona llegó", "personas llegaron")} sin conocer a nadie.`, `${n(d.known, "pair already knew each other", "pairs already knew each other")}. ${n(d.alone, "person arrived", "people arrived")} not knowing anyone.`),
    possible: t(`${n(d.pairs, "pareja tiene", "parejas tienen")} algo en común de lo que hablar. Son ${Math.round(d.pairs / Math.max(1, d.known))} veces las que ya se conocían.`, `${n(d.pairs, "pair has", "pairs have")} something in common to talk about. That's ${Math.round(d.pairs / Math.max(1, d.known))} times the ones who already knew each other.`),
    now: t(`${n(d.talks, "pareja ya ha hablado", "parejas ya han hablado")}. ${d.crossed} unen a gente de grupos distintos.`, `${n(d.talks, "pair has already talked", "pairs have already talked")}. ${d.crossed} connect people from different groups.`),
  };
  const detail = g && (view === "now" ? t(`${g.label}: ${g.met} de ${g.n} ya han hablado con alguien.`, `${tl(g.label)}: ${g.met} of ${g.n} have already talked to someone.`) : `${tl(g.label)}: ${n(g.n, t("persona", "person"), t("personas", "people"))}.`);
  return (
    <section className="or-sec">
      <div className="or-map-head">
        <h2>{t("El mapa de tu sala", "Your room map")}</h2>
        <div className="or-seg" role="group" aria-label={t("Qué enseña el mapa", "What the map shows")}>
          {VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{label}</button>)}
        </div>
      </div>
      <p aria-live="polite">{text[view]}</p>
      <div className="lu-card or-map">
        <RoomMap map={d.map} view={view} focus={focus} onFocus={setFocus} label={t(`Mapa de la sala. ${text[view]} La tabla de debajo tiene los datos por grupo.`, `Room map. ${text[view]} The table below has the data by group.`)} />
        <p className="or-map-note">{detail ?? t("Cada punto es una persona, sin nombre, junto al tema que la une a más gente.", "Each dot is a person, unnamed, next to the topic that connects them to most people.")}</p>
      </div>
      <details className="or-table">
        <summary>{t("Ver el mapa como tabla", "See the map as a table")}</summary>
        <table>
          <thead><tr><th scope="col">{t("Grupo", "Group")}</th><th scope="col">{t("Personas", "People")}</th><th scope="col">{t("Ya han hablado", "Already talked")}</th><th scope="col">{t("Aún no", "Not yet")}</th></tr></thead>
          <tbody>{d.map.groups.map((x) => <tr key={x.label}><th scope="row">{tl(x.label)}</th><td>{x.n}</td><td>{x.met}</td><td>{x.n - x.met}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

function Actions({ d }: { d: Insights }) {
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState("");
  const waiting = d.people - d.met;
  const tables = [...d.topics].filter((x) => x.waiting >= 3).sort((a, b) => b.waiting - a.waiting || b.people - a.people).slice(0, 2);
  const call = (label: string) => /summit|congress|sound|final|marat|sanferm/i.test(label)
  ? t(`Si estuviste en ${label}, nos juntamos en 10 minutos en la barra del café.`, `If you were at ${tl(label)}, let's meet in 10 minutes at the coffee bar.`)
  : t(`Si lo tuyo es ${label}, nos juntamos en 10 minutos en la barra del café.`, `If ${tl(label)} is your thing, let's meet in 10 minutes at the coffee bar.`);
  const copy = (label: string) => navigator.clipboard.writeText(call(label)).then(() => { setCopied(label); setTimeout(() => setCopied(""), 1800); }).catch(() => {});
  if (!waiting && !tables.length) return null;
  return (
    <section className="or-sec">
      <h2>{t("Qué puedes hacer ahora", "What you can do now")}</h2>
      <ul className="or-do">
        {waiting > 0 && (
          <li>
            <div><b>{t(`${n(waiting, "persona aún no ha hablado", "personas aún no han hablado")} con nadie`, `${n(waiting, "person hasn't", "people haven't")} talked to anyone yet`)}</b><p role={sent ? "status" : undefined}>{sent ? t("Aviso preparado. En la demo no se envía nada.", "Notice ready. Nothing is sent in the demo.") : t("Mándales un aviso con alguien con quien coinciden. Cada uno ve a quién, tú no.", "Send them a notice with someone they match. Each sees who; you don't.")}</p></div>
            <button className="or-btn" disabled={sent} onClick={() => setSent(true)}>{sent ? t("Hecho", "Done") : t("Avisarles", "Notify them")}</button>
          </li>
        )}
        {tables.map((x) => (
          <li key={x.label}>
            <div><b>{t(`Junta a la gente de ${x.label}`, `Bring together the ${tl(x.label)} people`)}</b><p>{t(`Son ${x.people} en la sala y ${x.waiting} aún no han hablado con nadie.`, `There are ${x.people} in the room and ${x.waiting} haven't talked to anyone yet.`)}</p></div>
            <button className="or-btn" onClick={() => copy(x.label)}>{copied === x.label ? t("Copiado", "Copied") : t("Copiar anuncio", "Copy announcement")}</button>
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
      <h2>{t("Cuándo se conocen", "When people meet")}</h2>
      <p>{peak && peak.n ? t(`La mejor hora fue el ${dayOf(peak.at)} a las ${hourOf(peak.at)}:00. Deja un descanso largo a esa hora.`, `The best time was ${dayOf(peak.at)} at ${hourOf(peak.at)}:00. Leave a long break at that time.`) : t("Aún no hay encuentros.", "No meetings yet.")}</p>
      <div className="or-hours" role="img" aria-label={t(`Encuentros por hora. ${d.hours.map((h) => `${dayOf(h.at)} a las ${hourOf(h.at)}: ${h.n}`).join("; ")}.`, `Meetings per hour. ${d.hours.map((h) => `${dayOf(h.at)} at ${hourOf(h.at)}: ${h.n}`).join("; ")}.`)}>
        {days.map((day) => {
          const list = d.hours.filter((h) => h.at.startsWith(day));
          return (
            <div key={day} style={{ flexGrow: list.length }}>
              <div className="or-cols">
                {list.map((h) => (
                  <span key={h.at} data-tip={`${hourOf(h.at)}:00, ${n(h.n, t("encuentro", "meeting"), t("encuentros", "meetings"))}`}>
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
  const top = d.topics.slice(0, 6), max = Math.max(1, ...top.map((x) => x.people));
  return (
    <section className="or-sec">
      <h2>{t("Lo que une a tu sala", "What connects your room")}</h2>
      <p>{t("Temas que comparten al menos 3 personas. Te sirven para la charla, la música o el patrocinador.", "Topics shared by at least 3 people. Useful for the talk, the music or the sponsor.")}</p>
      <div className="or-bars">
        {top.map((x) => <div key={x.label}><span>{tl(x.label)}</span><i><u style={{ width: `${(x.people / max) * 100}%` }} /></i><b>{x.people}</b></div>)}
      </div>
    </section>
  );
}

function After({ d }: { d: Insights }) {
  const rows: [string, number, number][] = [
    [t("Tienen algo en común con alguien", "Have something in common with someone"), d.withMatch, d.people],
    [t("Han hablado con alguien", "Have talked to someone"), d.met, d.people],
    [t("Encuentros en los que apuntaron de qué hablaron", "Meetings where they noted what they talked about"), d.noted, d.talks],
    [t("Cosas en las que quedaron, ya cumplidas", "Things they agreed on, already done"), d.done, d.steps],
  ];
  return (
    <section className="or-sec">
      <h2>{t("Del saludo a lo que queda después", "From hello to what comes after")}</h2>
      <p>{t("En los datos de Nova, 85 de las 121 relaciones que nacieron en un evento llevan más de seis meses sin contacto. Coincide les recuerda lo que quedaron en hacer.", "In Nova's data, 85 of the 121 relationships that started at an event have had no contact for over six months. Coincide reminds them what they agreed to do.")}</p>
      <div className="or-steps">
        {rows.map(([label, a, b]) => <div key={label}><span>{label}</span><b>{a} {t("de", "of")} {b}</b><i><u style={{ width: `${pct(a, b)}%` }} /></i></div>)}
      </div>
      <p className="lu-note">{t("Solo ves recuentos. No ves quién ha hablado con quién, ni lo que ha contado cada persona, ni sus notas.", "You only see counts. You don't see who talked to whom, what each person shared, or their notes.")}</p>
    </section>
  );
}
