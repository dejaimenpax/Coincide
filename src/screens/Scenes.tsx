import { useEffect, useState } from "react";
import { api, local } from "../api";
import { Chevron, Logo, Nav } from "../components/ui";
import { CODE, HOSTS, HOST_IDS, type HostId } from "../hosts/hosts";
import { setDemoDay } from "../lib/day";
import { getPlugin, setPlugin } from "../lib/plugin";

/** to: lo que se abre detrás de #/{plataforma}. "ver/…" abre el panel de Coincide en esa pantalla. */
const SCENES: { title: string; rows: { id: string; to: string; t: string; s: string }[] }[] = [
  { title: "Before registering", rows: [
    { id: "antes", to: "/antes", t: "Look at the event before registering", s: "You tap what applies to you and see how many people going share it. No names until you register." },
  ] },
  { title: "Before saying hello", rows: [
    { id: "nuevo", to: "/onboarding", t: "First time in", s: "Permissions, chat with the AI and summary. Nothing shared yet." },
    { id: "sala", to: "", t: "See who you have in common with", s: "The profile is done and the event page shows who you have in common with." },
    { id: "persona", to: "/ver/R183", t: "Open Laura's card", s: "What you share, how to say hello and the button to look for her." },
  ] },
  { title: "In the room", rows: [
    { id: "te-buscan", to: "", t: "Clara is looking for you", s: "The ping fills the whole screen. You can accept or say \"Not now\"." },
    { id: "encontraros", to: "/ver/buscar/R081", t: "Meet Gerardo", s: "He has already accepted. You tell each other where you are and, after talking, confirm it with his code." },
  ] },
  { title: "After talking", rows: [
    { id: "hablado", to: "/ver/hablado/R183", t: "Tell what you talked about", s: "You just talked to Laura. The AI asks you and notes the next steps." },
    { id: "recordatorio", to: "", t: "Remember what you agreed", s: "You talked yesterday and today you need to send her something. You see it on the event page." },
    { id: "otra-persona", to: "/ver/perfil/R183", t: "What Laura gets", s: "Her profile, with what's hers to do. She can remove it." },
  ] },
];
const TWO = "Meet up with two phones", GUEST = "R056"; // Clara
const EVERY = SCENES.flatMap((g) => g.rows);

/** Elegir en qué momento entrar para enseñar la demo. Lo tuyo se guarda aparte y vuelve cuando quieras. */
export function Scenes() {
  const [host, setHost] = useState<HostId>("luma");
  const [active, setActive] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api.scene(CODE).then((r) => setActive(r.active)).catch((e) => setError(e.message)); }, []);

  const plug = (active: boolean) => setPlugin(host, { ...getPlugin(host), active, ...(active && { block: true }) });

  async function enter(id: string, to?: string) {
    setBusy(id); setError("");
    try {
      setDemoDay(null);
      const r = await api.enterScene(CODE, id);
      // Los chats a medias son de la situación anterior.
      Object.keys(sessionStorage).filter((k) => k.startsWith("coincide:")).forEach((k) => sessionStorage.removeItem(k));
      if (id === "mio") local.unstash(CODE, r.me);
      else { local.stash(CODE); local.setMe(CODE, r.me); }
      if (to !== "/antes") local.setInside(r.me.id);
      setActive(r.active);
      if (id !== "mio") plug(true);
      if (to !== undefined) location.hash = `#/${host}${to}`;
    } catch (e) { setError((e as Error).message); }
    setBusy("");
  }

  /** El segundo móvil entra como Clara. Si el escenario no está en marcha, lo empieza. */
  async function enterGuest() {
    setBusy("clara"); setError("");
    try {
      if ((await api.scene(CODE)).active !== "dos") await api.enterScene(CODE, "dos");
      const clara = (await api.event(CODE)).attendees.find((a) => a.id === GUEST);
      if (!clara) throw new Error("I can't find Clara at this event");
      local.stash(CODE); local.setMe(CODE, clara); local.setInside(clara.id);
      plug(true);
      location.hash = `#/${host}/ver/sala`;
    } catch (e) { setError((e as Error).message); }
    setBusy("");
  }

  return (
    <div className="app">
      <Nav left={<a className="nav-btn" href="#/" style={{ textDecoration: "none" }}><Chevron /> Home</a>} right={<Logo size={28} />} />
      <div className="large-title">Scenarios</div>
      <p className="subtitle">Pick the moment you want to jump into. Each one sets up the demo.</p>

      {active && (
        <div className="scene-on">
          <span>You're in "{active === "dos" ? TWO : EVERY.find((r) => r.id === active)?.t}". Your profile and conversations are saved.</span>
          <button disabled={!!busy} onClick={() => enter("mio")}>Back to my own</button>
        </div>
      )}
      {error && <p className="subtitle" role="alert">{error}</p>}

      <div className="segmented" role="group" aria-label="Platform">
        {HOST_IDS.map((h) => <button key={h} className={h === host ? "on" : ""} aria-pressed={h === host} onClick={() => setHost(h)}>{HOSTS[h].name}</button>)}
      </div>

      {SCENES.map((g) => (
        <section key={g.title}>
          <h2 className="me-h2">{g.title}</h2>
          <div className="scenes">
            {g.rows.map((r) => (
              <button key={r.id} disabled={!!busy} aria-busy={busy === r.id} onClick={() => enter(r.id, r.to)}>
                <span><b>{r.t}</b><small>{r.s}</small></span>{busy === r.id ? <i className="spinner" /> : <Chevron />}
              </button>
            ))}
          </div>
        </section>
      ))}
      <h2 className="me-h2">{TWO}</h2>
      <div className="scenes">
        <button disabled={!!busy} onClick={() => enter("dos", `/ver/${GUEST}`)}><span><b>Phone 1: you're Sergio</b><small>Open Clara's card to look for her. Starts from scratch every time.</small></span>{busy === "dos" ? <i className="spinner" /> : <Chevron />}</button>
        <button disabled={!!busy} onClick={enterGuest}><span><b>Phone 2: you're Clara</b><small>Wait in the room for Sergio to look for her. Nobody answers automatically here.</small></span>{busy === "clara" ? <i className="spinner" /> : <Chevron />}</button>
      </div>
      <h2 className="me-h2">Organizer</h2>
      <div className="scenes">
        <button onClick={() => { plug(false); location.hash = `#/${host}/organizador`; }}><span><b>Turn on Coincide for the event</b><small>One button in the {HOSTS[host].name} dashboard and you're done.</small></span><Chevron /></button>
        <button onClick={() => { plug(true); location.hash = `#/${host}/organizador`; }}><span><b>See what's happening in the room</b><small>The map, who hasn't met anyone yet, the best time and what comes after.</small></span><Chevron /></button>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
