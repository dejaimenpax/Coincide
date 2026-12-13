import { useState } from "react";
import { api } from "../api";
import { dayName } from "../lib/day";
import { t } from "../lib/i18n";
import { POINTS, type PeopleResponse, type Reminder, type Step, type Talked } from "../lib/types";

const first = (n: string) => n.split(" ")[0];
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Quedaste en mandarle la lista", "Camille quedó en pasarte el contacto", "Quedasteis en jugar al pádel". */
export const stepText = (s: Step, name: string) =>
  t(`${s.owner === "me" ? "Quedaste" : s.owner === "both" ? `${first(name)} y tú quedasteis` : `${first(name)} quedó`} en ${low(s.text)}`,
    `${s.owner === "me" ? "You agreed" : s.owner === "both" ? `You and ${first(name)} agreed` : `${first(name)} agreed`} to ${low(s.text)}`);

/** La nota de una conversación y los próximos pasos: los tuyos y los que ha apuntado la otra persona. */
export function TalkNote({ code, meId, p, onChange, preview }: { code: string; meId: string; p: Talked; onChange: (r: PeopleResponse) => void; preview?: boolean }) {
  const [error, setError] = useState("");
  const href = `#/e/${code}/hablado/${p.id}`, name = first(p.name);
  const run = (r: Promise<PeopleResponse>) => { setError(""); r.then(onChange).catch((e) => setError(e.message)); };
  const row = (s: Step) => s.dropped ? (
    <div key={s.id} className="step gone"><span>{s.text}<small>{t(`${name} lo ha eliminado`, `${name} removed it`)}</small></span></div>
  ) : (
    <label key={s.id} className={`step ${s.done ? "done" : ""}`}>
      <input type="checkbox" checked={s.done} onChange={() => run(api.step(code, meId, p.id, s.id, { done: !s.done }))} />
      <span>{s.text}<small>{s.owner === "me" ? t("Tú", "You") : s.owner === "both" ? t("Los dos", "Both") : name}{s.done ? t(", hecho", ", done") : `, ${dayName(s.due)}`}</small></span>
    </label>
  );
  return (
    <div className="talk-note">
      {p.note?.summary && <p>{p.note.summary}</p>}
      {p.note?.steps.map(row)}
      {p.received.length > 0 && (
        <div className="received">
          <small>{t(`${name} ha apuntado que habéis quedado en esto`, `${name} noted you agreed on this`)}</small>
          {p.received.map((s) => (
            <div key={s.id} className="received-step">
              {row(s)}
              <button aria-label={t(`Eliminar ${s.text}`, `Remove ${s.text}`)} onClick={() => run(api.dropStep(code, meId, p.id, s.id))}>{t("Eliminar", "Remove")}</button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="ob-error" role="alert">{error}</p>}
      {!preview && (p.note ? <a className="text-link" href={href}>{t("Añadir o corregir algo", "Add or fix something")}</a> : <a className="text-link" href={href}>{t("Cuéntame de qué hablasteis", "Tell me what you talked about")} <span>+{POINTS.note} {t("puntos", "points")}</span></a>)}
    </div>
  );
}

/** "Lo apuntó Sergio, es para hoy" */
export const reminderWhen = (r: Reminder) => {
  const when = r.late ? t(`era para ${dayName(r.due)}`, `was due ${dayName(r.due)}`) : t("es para hoy", "due today"), n = first(r.name);
  return r.received ? t(`Lo apuntó ${n}, ${when}`, `${n} noted it, ${when}`) : r.owner === "me" ? t(`Para ${n}, ${when}`, `For ${n}, ${when}`) : when;
};

/** Lo que toca hoy o se ha pasado de fecha. */
export function Reminders({ code, meId, items, onChange }: { code: string; meId: string; items: Reminder[]; onChange: (r: PeopleResponse) => void }) {
  const [error, setError] = useState("");
  if (!items.length) return null;
  const act = (r: Reminder, change: { done?: boolean; snooze?: boolean }) => { setError(""); api.step(code, meId, r.personId, r.id, change).then(onChange).catch((e) => setError(e.message)); };
  const drop = (r: Reminder) => { setError(""); api.dropStep(code, meId, r.personId, r.id).then(onChange).catch((e) => setError(e.message)); };
  return (
    <section className="reminders pop" aria-label={t("Recordatorios", "Reminders")}>
      <div className="tag">{t("Te lo recuerdo", "Reminder")}</div>
      {items.map((r) => (
        <div key={r.id} className="reminder">
          <p>{stepText(r, r.name)}</p>
          <small>{reminderWhen(r)}</small>
          <div><button onClick={() => act(r, { done: true })}>{t("Hecho", "Done")}</button><button onClick={() => act(r, { snooze: true })}>{t("Mañana", "Tomorrow")}</button>{r.received && <button onClick={() => drop(r)}>{t("Eliminar", "Remove")}</button>}</div>
        </div>
      ))}
      {error && <p className="ob-error" role="alert">{error}</p>}
    </section>
  );
}
