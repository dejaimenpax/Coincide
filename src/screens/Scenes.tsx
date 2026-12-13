import { useEffect, useState } from "react";
import { api, local } from "../api";
import { Chevron, Logo, Nav } from "../components/ui";
import { CODE, HOSTS, HOST_IDS, type HostId } from "../hosts/hosts";
import { t } from "../lib/i18n";
import { getPlugin, setPlugin } from "../lib/plugin";
import { enterScene } from "../lib/scene";

/** to: lo que se abre detrás de #/{plataforma}. "ver/…" abre el panel de Coincide en esa pantalla. */
const SCENES: { title: string; rows: { id: string; to: string; t: string; s: string }[] }[] = [
  { title: t("Antes de apuntarse", "Before signing up"), rows: [
    { id: "antes", to: "/antes", t: t("Mirar el evento sin estar apuntado", "Browse the event without signing up"), s: t("Marcas lo que va contigo y ves cuánta gente de la que va lo comparte. Sin nombres hasta que te apuntas.", "Pick what fits you and see how many attendees share it. No names until you sign up.") },
  ] },
  { title: t("Antes de saludar", "Before saying hi"), rows: [
    { id: "nuevo", to: "/onboarding", t: t("Entrar por primera vez", "First time in"), s: t("Permisos, charla con la IA y resumen. Sin nada contado todavía.", "Permissions, chat with the AI and summary. Nothing shared yet.") },
    { id: "sala", to: "", t: t("Ver con quién coincides", "See who you match with"), s: t("El perfil ya está hecho y la página del evento enseña con quién coincides.", "The profile is done and the event page shows who you match with.") },
    { id: "persona", to: "/ver/R183", t: t("Abrir la ficha de Laura", "Open Laura's card"), s: t("Lo que compartís, cómo saludarla y el botón para buscarla.", "What you share, how to say hi and the button to find her.") },
  ] },
  { title: t("En la sala", "In the room"), rows: [
    { id: "te-buscan", to: "", t: t("Clara te está buscando", "Clara is looking for you"), s: t("El aviso ocupa toda la pantalla. Puedes aceptar o decir «Ahora no».", "The alert fills the screen. You can accept or say “Not now”.") },
    { id: "encontraros", to: "/ver/buscar/R081", t: t("Encontrarte con Gerardo", "Meet up with Gerardo"), s: t("Ya ha aceptado. Os decís dónde estáis y, después de hablar, lo confirmáis con su código.", "He's accepted. You tell each other where you are and, after talking, confirm with his code.") },
  ] },
  { title: t("Después de hablar", "After talking"), rows: [
    { id: "hablado", to: "/ver/hablado/R183", t: t("Contar de qué hablasteis", "Say what you talked about"), s: t("Acabas de hablar con Laura. La IA te pregunta y apunta los próximos pasos.", "You just talked with Laura. The AI asks you and notes the next steps.") },
    { id: "recordatorio", to: "", t: t("Recordar lo que quedasteis", "Remember what you agreed"), s: t("Hablasteis ayer y hoy toca mandarle algo. Lo ves en la página del evento.", "You talked yesterday and today you're due to send her something. You see it on the event page.") },
    { id: "otra-persona", to: "/ver/perfil/R183", t: t("Lo que le llega a Laura", "What Laura gets"), s: t("Su perfil, con lo que le toca a ella. Puede eliminarlo.", "Her profile, with what's hers to do. She can remove it.") },
  ] },
];
const TWO = t("Encontraros con dos móviles", "Meet up with two phones"), GUEST = "R056"; // Clara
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
      const r = await enterScene(CODE, id);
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
      if (!clara) throw new Error(t("No encuentro a Clara en este evento", "I can't find Clara in this event"));
      local.stash(CODE); local.setMe(CODE, clara); local.setInside(clara.id);
      plug(true);
      location.hash = `#/${host}/ver/sala`;
    } catch (e) { setError((e as Error).message); }
    setBusy("");
  }

  return (
    <div className="app">
      <Nav left={<a className="nav-btn" href="#/" style={{ textDecoration: "none" }}><Chevron /> {t("Inicio", "Home")}</a>} right={<Logo size={28} />} />
      <div className="large-title">{t("Escenarios", "Scenarios")}</div>
      <p className="subtitle">{t("Elige en qué momento quieres entrar. Cada uno deja la demo preparada.", "Choose which moment to jump into. Each one sets up the demo.")}</p>

      {active && (
        <div className="scene-on">
          <span>{t(`Estás en «${active === "dos" ? TWO : EVERY.find((r) => r.id === active)?.t}». Tu perfil y tus conversaciones están guardados.`, `You're in “${active === "dos" ? TWO : EVERY.find((r) => r.id === active)?.t}”. Your profile and conversations are saved.`)}</span>
          <button disabled={!!busy} onClick={() => enter("mio")}>{t("Volver a lo mío", "Back to mine")}</button>
        </div>
      )}
      {error && <p className="subtitle" role="alert">{error}</p>}

      <div className="segmented" role="group" aria-label={t("Plataforma", "Platform")}>
        {HOST_IDS.map((h) => <button key={h} className={h === host ? "on" : ""} aria-pressed={h === host} onClick={() => setHost(h)}>{HOSTS[h].name}</button>)}
      </div>

      <div className="scenes">
        <button onClick={() => { location.hash = "/guia"; }}><span><b>{t("Demo guiada", "Guided demo")}</b><small>{t("En un móvil y en inglés. Cada clic hace el paso siguiente, sin nadie más.", "On a phone screen. Each click does the next step, with no one else needed.")}</small></span><Chevron /></button>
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
        <button disabled={!!busy} onClick={() => enter("dos", `/ver/${GUEST}`)}><span><b>{t("Móvil 1: eres Sergio", "Phone 1: you're Sergio")}</b><small>{t("Abre la ficha de Clara para buscarla. Empieza de cero cada vez.", "Opens Clara's card to find her. Starts fresh every time.")}</small></span>{busy === "dos" ? <i className="spinner" /> : <Chevron />}</button>
        <button disabled={!!busy} onClick={enterGuest}><span><b>{t("Móvil 2: eres Clara", "Phone 2: you're Clara")}</b><small>{t("Espera en la sala a que Sergio la busque. Aquí nadie contesta solo.", "Waits in the room for Sergio to find her. Nobody auto-replies here.")}</small></span>{busy === "clara" ? <i className="spinner" /> : <Chevron />}</button>
      </div>
      <h2 className="me-h2">{t("Quien organiza", "The organizer")}</h2>
      <div className="scenes">
        <button onClick={() => { plug(false); location.hash = `#/${host}/organizador`; }}><span><b>{t("Activar Coincide en el evento", "Turn on Coincide for the event")}</b><small>{t(`Un botón en el panel de ${HOSTS[host].name} y listo.`, `One button in the ${HOSTS[host].name} dashboard and done.`)}</small></span><Chevron /></button>
        <button onClick={() => { plug(true); location.hash = `#/${host}/organizador`; }}><span><b>{t("Ver qué está pasando en la sala", "See what's happening in the room")}</b><small>{t("El mapa, quién falta por conocer a alguien, la mejor hora y lo que queda después.", "The map, who hasn't met anyone yet, the best time and what's left afterwards.")}</small></span><Chevron /></button>
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
