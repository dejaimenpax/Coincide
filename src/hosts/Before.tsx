import { useLabels } from "../lib/labels";
import { useEffect, useState } from "react";
import { api } from "../api";
import { t } from "../lib/i18n";
import { joinList, saveVisit, visit, type Visit } from "../lib/visit";
import type { Preview, PreviewKind } from "../lib/types";
import { CODE, type Host } from "./hosts";
import { By } from "./shared";

const TITLES: Record<PreviewKind, string> = { area: t("Trabajan en", "Work in"), gusto: t("Les gusta", "Like"), vivido: t("Han vivido en", "Have lived in"), evento: t("Han estado en", "Have been to"), viaje: t("Han viajado a", "Have travelled to") };
const SKIN = { luma: ["lu-card", "lu-btn"], eventbrite: ["eb-block", "eb-btn"], meetup: ["mu-block", "mu-btn"] } as const;

/** Alguien mira el evento sin haberse apuntado (#/{plataforma}/antes). Null en el resto de vistas. */
export function useVisit() {
  const [v, setV] = useState<Visit>(visit);
  const set = (p: Partial<Visit>) => setV((x) => { const n = { ...x, ...p }; saveVisit(n); return n; });
  if (!/^#\/\w+\/antes$/.test(location.hash)) return null;
  return { ...v, set, join: () => { set({ joined: true }); window.scrollTo({ top: 0, behavior: "smooth" }); } };
}
export type VisitState = NonNullable<ReturnType<typeof useVisit>>;

/** Cuánta gente de la sala comparte algo contigo. Solo recuentos: los nombres llegan al apuntarse y dar permiso. */
export function Before({ host, v }: { host: Host; v: VisitState }) {
  const [room, setRoom] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  const tl = useLabels();
  const [hit, setHit] = useState({ atLeast: 0, twice: 0 });
  const [card, btn] = SKIN[host.id];
  const { picks, joined } = v;
  const kept = picks.filter((p) => p.kind !== "area").map((p) => tl(p.label)); // el sector solo sirve para contar
  const keys = picks.map((p) => p.key).join("|");

  useEffect(() => { api.preview(CODE).then(setRoom).catch(() => setFailed(true)); }, []);
  useEffect(() => {
    let live = true;
    if (!keys) { setHit({ atLeast: 0, twice: 0 }); return; }
    api.previewMatch(CODE, keys.split("|")).then((r) => { if (live) setHit(r); }).catch(() => {});
    return () => { live = false; };
  }, [keys]);

  if (failed) return null; // la página del evento sigue igual
  if (!room) return <section className={`${card} before`} aria-busy="true" style={{ minHeight: 420 }} />;
  const toggle = (tp: Preview["topics"][number]) => v.set({ picks: picks.some((p) => p.key === tp.key) ? picks.filter((p) => p.key !== tp.key) : [...picks, { key: tp.key, kind: tp.kind, label: tp.label }] });
  const lit = picks.length ? Math.min(hit.atLeast, room.people) : 0;

  const body = (
    <>
      <div className="before-sum" aria-live="polite">
        <h3>{lit ? t(`Al menos ${lit} de las ${room.people} personas que van tienen algo en común contigo`, `At least ${lit} of the ${room.people} people going have something in common with you`) : t(`${room.people} personas ya van. ¿Qué tienes en común con ellas?`, `${room.people} people are already going. What do you have in common with them?`)}</h3>
        {lit > 0 && hit.twice > 0 && <p>{t(`Y al menos ${hit.twice} coinciden contigo en dos cosas o más.`, `And at least ${hit.twice} match you on two things or more.`)}</p>}
        {!lit && <p>{t("Marca lo que también va contigo y mira cuánta gente lo comparte.", "Pick what fits you too and see how many people share it.")}</p>}
      </div>
      <div className="before-dots" aria-hidden>{Array.from({ length: room.people }, (_, i) => <i key={i} className={i < lit ? "on" : ""} style={{ transitionDelay: `${(i % 20) * 12}ms` }} />)}</div>
      {joined ? (
        <div className="before-end">
          <p>{kept.length ? t(`Lo que has marcado (${joinList(kept)}) ya irá en tu perfil. `, `What you picked (${joinList(kept)}) will go on your profile. `) : ""}{t("Cuéntanos un poco más y te enseñamos quiénes son. Tú decides qué compartes.", "Tell us a bit more and we'll show you who they are. You decide what you share.")}</p>
          <a className={btn} href={`#/${host.id}/onboarding`}>{t("Ver quiénes son", "See who they are")}</a>
        </div>
      ) : (
        <>
          {(Object.keys(TITLES) as PreviewKind[]).map((k) => {
            const rows = room.topics.filter((tp) => tp.kind === k);
            return rows.length > 0 && (
              <div key={k} className="before-row" role="group" aria-label={TITLES[k]}>
                <b>{TITLES[k]}</b>
                <div>{rows.map((tp) => { const on = picks.some((p) => p.key === tp.key); return <button key={tp.key} aria-pressed={on} aria-label={t(`${tp.label}, ${tp.n} personas`, `${tl(tp.label)}, ${tp.n} people`)} onClick={() => toggle(tp)}>{tl(tp.label)}<em>{tp.n}</em></button>; })}</div>
              </div>
            );
          })}
          <div className="before-end">
            <button className={btn} onClick={v.join}>{lit ? t("Apuntarme y ver quiénes son", "Sign me up and see who they are") : t("Apuntarme", "Sign me up")}</button>
            <small>{t("Aquí solo hay recuentos, sin nombres ni cargos. Lo que marcas se queda en tu navegador hasta que te apuntes.", "Only counts here, no names or job titles. What you pick stays in your browser until you sign up.")}</small>
          </div>
        </>
      )}
    </>
  );
  return host.id === "luma"
    ? <section className={`${card} before`}><div className="lu-card-head lu-between"><span>{t("Quién va", "Who's going")}</span><By /></div><div className="lu-card-body">{body}</div></section>
    : <section className={`${card} before`}><div className="lu-between"><h2>{t("Quién va", "Who's going")}</h2><By /></div>{body}</section>;
}
