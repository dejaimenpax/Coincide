import { useCallback, useEffect, useState, type ReactNode } from "react";
import "../luma.css";
import "./hosts.css";
import { api, local } from "../api";
import { CLOSE_MSG, getPlugin } from "../lib/plugin";
import { reminderWhen, stepText } from "../components/Talked";
import { findLine } from "../components/Find";
import { Incoming } from "../components/Incoming";
import { Avatar, Logo } from "../components/ui";
import { CODE, COVER, HOSTS, HOST_IDS, type Host, DESCRIPTION } from "./hosts";
import { HostLogo } from "./HostLogo";
import { useMatches, type Matches } from "./useMatches";

type View = "onboarding" | "guest" | "host" | "signup";
const PATH: Record<View, string> = { onboarding: "/onboarding", guest: "", host: "/organizador", signup: "/inscripcion" };
const VIEWS: [View, string][] = [["guest", "Attendee"], ["host", "Organizer"]];

/** Cabecera de la página: los logotipos cambian de plataforma y los enlaces, de vista. Toma los colores de cada web. */
export function Frame({ host, view, children }: { host: Host; view: View; children: ReactNode }) {
  const before = /\/antes$/.test(location.hash); // al cambiar de plataforma se sigue sin estar apuntado
  return (
    <div className={`lu lu-${view} h-${host.id}`} data-host={view === "onboarding" ? host.id : undefined}>
      <header className="top">
        <nav aria-label="Platform">
          {HOST_IDS.map((id) => <a key={id} href={`#/${id}${before ? "/antes" : view === "signup" ? "" : PATH[view]}`} aria-label={HOSTS[id].name} aria-current={id === host.id || undefined}><HostLogo id={id} on={id === host.id} /></a>)}
        </nav>
        <nav aria-label="View">
          {VIEWS.map(([v, label]) => <a key={v} href={`#/${host.id}${PATH[v]}`} className={v === view ? "on" : ""} aria-current={v === view || undefined}>{label}</a>)}
          <a href="#/demo">Scenarios</a>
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
  if (u && id !== "demo-pablo") return <span role="img" aria-label={`Signed in: ${u.name}`} title={u.name} style={{ display: "inline-flex", alignSelf: "center" }}>{photo}</span>;
  return u && <a href="#/luma/inscripcion" aria-label={`See ${u.name}'s registration`} title={u.name} style={{ display: "inline-flex", alignSelf: "center" }}>{photo}</a>;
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
      {open !== null && <Panel onClose={close} label="Coincide" back="Back to the event">
        <iframe key={turn} title="Coincide" src={`/?embed=${host.id}#/e/${CODE}${open ? `/${open}` : ""}`} />
      </Panel>}
    </>,
  };
}

export function Cover({ className = "" }: { className?: string }) {
  const [broken, setBroken] = useState(false);
  return broken
    ? <div className={`lu-cover lu-cover-fallback ${className}`}>Reinventing Networking</div>
    : <img className={`lu-cover ${className}`} src={COVER} alt="Event cover" onError={() => setBroken(true)} />;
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
      <em>View</em>
    </button>
  );
  if (!r.length) return null;
  return (
    <button className="host-reminder" onClick={() => open("perfil")}>
      <span><b>{stepText(r[0], r[0].name)}</b><small>{reminderWhen(r[0])}{r.length > 1 ? `. You have ${r.length - 1} more` : ""}</small></span>
      <em>View</em>
    </button>
  );
}

export const By = () => <span className="lu-by"><Logo size={20} /> Coincide</span>;

export const About = () => (
  <section className="lu-about">
    <div className="lu-label">About the event</div>
    <h2>A weekend to reinvent how we meet</h2>
    <p>{DESCRIPTION}</p>
    <h2>Agenda</h2>
    <ul>
      <li><b>Friday 11.</b> Doors at 6:00 PM, challenge kickoff and team formation.</li>
      <li><b>Saturday 12.</b> Work day with mentors.</li>
      <li><b>Sunday 13.</b> Demos at 3:30 PM and closing at 5:00 PM.</li>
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
  return (
    <div className="lu-backdrop" onClick={onClose}>
      <div className="lu-panel" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="lu-panel-bar">
          <button onClick={onClose} autoFocus>{back}</button>
          <By />
        </div>
        {children}
      </div>
    </div>
  );
}
