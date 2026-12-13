import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import "../luma.css";
import "./hosts.css";
import { api, local } from "../api";
import { t } from "../lib/i18n";
import { CLOSE_MSG, getPlugin } from "../lib/plugin";
import { reminderWhen, stepText } from "../components/Talked";
import { findLine } from "../components/Find";
import { Incoming } from "../components/Incoming";
import { Avatar, LangSwitch, Logo } from "../components/ui";
import { CODE, COVER, HOSTS, HOST_IDS, type Host, DESCRIPTION } from "./hosts";
import { HostLogo } from "./HostLogo";
import { useMatches, type Matches } from "./useMatches";

type View = "onboarding" | "guest" | "host" | "signup";
const PATH: Record<View, string> = { onboarding: "/onboarding", guest: "", host: "/organizador", signup: "/inscripcion" };
const VIEWS: [View, string][] = [["guest", t("Asistente", "Attendee")], ["host", t("Organizador", "Organizer")]];

/** Cabecera de la página: los logotipos cambian de plataforma y los enlaces, de vista. Toma los colores de cada web. */
export function Frame({ host, view, children }: { host: Host; view: View; children: ReactNode }) {
  const before = /\/antes$/.test(location.hash); // al cambiar de plataforma se sigue sin estar apuntado
  return (
    <div className={`lu lu-${view} h-${host.id}`} data-host={view === "onboarding" ? host.id : undefined}>
      <header className="top">
        <nav aria-label={t("Plataforma", "Platform")}>
          {HOST_IDS.map((id) => <a key={id} href={`#/${id}${before ? "/antes" : view === "signup" ? "" : PATH[view]}`} aria-label={HOSTS[id].name} aria-current={id === host.id || undefined}><HostLogo id={id} on={id === host.id} /></a>)}
        </nav>
        <nav aria-label={t("Vista", "View")}>
          {VIEWS.map(([v, label]) => <a key={v} href={`#/${host.id}${PATH[v]}`} className={v === view ? "on" : ""} aria-current={v === view || undefined}>{label}</a>)}
          <a href="#/demo">{t("Escenarios", "Scenarios")}</a>
          <LangSwitch inline />
          {host.id === "luma" && <LumaUser />}
        </nav>
      </header>
      {children}
    </div>
  );
}

/** La sesión de Luma simulada: su foto en la cabecera. */
function LumaUser() {
  const [u, setU] = useState<{ name: string; photo: string } | null>(null);
  const id = local.inside() ?? local.getAs();
  useEffect(() => { api.event(CODE).then((r) => setU(r.attendees.find((a) => a.id === id) ?? null)).catch(() => {}); }, [id]);
  const photo = u && <Avatar src={u.photo} name={u.name} size={30} />;
  if (u && id !== "demo-pablo") return <span role="img" aria-label={t(`Sesión iniciada: ${u.name}`, `Signed in: ${u.name}`)} title={u.name} style={{ display: "inline-flex", alignSelf: "center" }}>{photo}</span>;
  return u && <a href="#/luma/inscripcion" aria-label={t(`Ver la inscripción de ${u.name}`, `See ${u.name}'s registration`)} title={u.name} style={{ display: "inline-flex", alignSelf: "center" }}>{photo}</a>;
}

/** Lo común a las tres páginas de evento: coincidencias, permisos del organizador y panel de Coincide. */
export function useEmbed(host: Host) {
  const { m, load, setFinding } = useMatches();
  const [turn, setTurn] = useState(0); // recarga el panel aunque ya estuviera abierto en esa pantalla
  const [open, setOpen] = useState<string | null>(() => location.hash.match(/^#\/\w+\/ver\/(.+)/)?.[1].replace(/^sala$/, "") ?? null); // "" = lista, id = esa persona, "perfil" = tu perfil
  const close = useCallback(() => { history.replaceState(null, "", `#/${host.id}`); setOpen(null); load(); }, [load, host.id]);
  const plugin = getPlugin(host.id);
  // Si Coincide no responde, la página del evento sigue igual.
  const show = plugin.active && plugin.block && m.status !== "error";
  return {
    m,
    show,
    open: (id = "") => setOpen(id),
    panel: <>
      {show && m.status === "ready" && <Incoming code={CODE} meId={m.data.attendee.id} list={m.finding} onList={setFinding} onAccept={(id) => { setTurn((n) => n + 1); setOpen(`buscar/${id}`); }} />}
      {open !== null && <Panel onClose={close} label="Coincide" back={t("Volver al evento", "Back to the event")}>
        <iframe key={turn} title="Coincide" src={`/?embed=${host.id}#/e/${CODE}${open ? `/${open}` : ""}`} />
      </Panel>}
    </>,
  };
}

export function Cover({ className = "" }: { className?: string }) {
  const [broken, setBroken] = useState(false);
  return broken
    ? <div className={`lu-cover lu-cover-fallback ${className}`}>Reinventing Networking</div>
    : <img className={`lu-cover ${className}`} src={COVER} alt={t("Portada del evento", "Event cover")} onError={() => setBroken(true)} />;
}

/** El recordatorio de Coincide dentro del bloque de cada plataforma. */
export function HostReminder({ m, open }: { m: Matches; open: (id?: string) => void }) {
  const r = m.status === "ready" ? m.reminders : [];
  // Primero lo que pasa ahora en la sala; lo pendiente de otro día puede esperar.
  const f = m.status === "ready" ? [...m.finding].sort((a, b) => Number(a.sent) - Number(b.sent)).find((x) => x.status !== "expired") : undefined;
  const line = f && findLine(f);
  if (f && line) return (
    <button className="host-reminder" onClick={() => open(`buscar/${f.person.id}`)}>
      <Avatar src={f.person.photo} name={f.person.name} size={40} />
      <span style={{ flex: 1 }}><b>{line.title}</b><small>{line.sub}</small></span>
      <em>{t("Ver", "View")}</em>
    </button>
  );
  if (!r.length) return null;
  return (
    <button className="host-reminder" onClick={() => open("perfil")}>
      <span><b>{stepText(r[0], r[0].name)}</b><small>{reminderWhen(r[0])}{r.length > 1 ? t(`. Tienes ${r.length - 1} más`, `. You have ${r.length - 1} more`) : ""}</small></span>
      <em>{t("Ver", "View")}</em>
    </button>
  );
}

export const By = () => <span className="lu-by"><Logo size={20} /> Coincide</span>;

export const About = () => (
  <section className="lu-about">
    <div className="lu-label">{t("Acerca del evento", "About the event")}</div>
    <h2>{t("Un fin de semana para reinventar cómo nos conocemos", "A weekend to reinvent how we meet")}</h2>
    <p>{DESCRIPTION}</p>
    <h2>{t("Agenda", "Agenda")}</h2>
    <ul>
      <li><b>{t("Viernes 11.", "Friday 11.")}</b> {t("Puertas a las 18:00, presentación del reto y formación de equipos.", "Doors at 18:00, challenge kickoff and team forming.")}</li>
      <li><b>{t("Sábado 12.", "Saturday 12.")}</b> {t("Día de trabajo con mentores.", "Working day with mentors.")}</li>
      <li><b>{t("Domingo 13.", "Sunday 13.")}</b> {t("Demos a las 15:30 y cierre a las 18:00.", "Demos at 15:30 and close at 18:00.")}</li>
    </ul>
  </section>
);

function Panel({ label, back, onClose, children }: { label: string; back: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const msg = (e: MessageEvent) => e.origin === location.origin && e.data === CLOSE_MSG && onClose();
    window.addEventListener("keydown", key);
    window.addEventListener("message", msg);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", key); window.removeEventListener("message", msg); };
  }, [onClose]);
  // En el móvil, Safari desplaza y encoge la parte visible al escribir: el panel la sigue para no dejar ver la página.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      if (vv.scale > 1.01) return; // con zoom manda quien mira
      box.current?.style.setProperty("--vv-top", `${Math.max(0, vv.offsetTop)}px`);
      box.current?.style.setProperty("--vv-h", `${vv.height}px`);
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);
  return (
    <div className="lu-backdrop" onClick={onClose}>
      <div ref={box} className="lu-panel" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="lu-panel-bar">
          <button onClick={onClose} autoFocus>{back}</button>
          <By />
        </div>
        {children}
      </div>
    </div>
  );
}
