import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import "./styles.css";
import { Landing } from "./screens/Landing";
import { EventScreen } from "./screens/EventScreen";
import { Profile } from "./screens/Profile";
import { Debrief } from "./screens/Debrief";
import { Inbox } from "./screens/Inbox";
import { Find } from "./screens/Find";
import { IncomingApp } from "./components/Incoming";
import { Scenes } from "./screens/Scenes";
import { FactsChat } from "./screens/FactsChat";
import { HOSTS, isHost } from "./hosts/hosts";
import { LumaEvent } from "./hosts/LumaEvent";
import { LumaSignup } from "./hosts/LumaSignup";
import { EventbriteEvent } from "./hosts/EventbriteEvent";
import { MeetupEvent } from "./hosts/MeetupEvent";
import { Organizer } from "./hosts/Organizer";
import { Onboarding } from "./hosts/Onboarding";
import { LangSwitch } from "./components/ui";
import { loadLabels } from "./lib/labels";
import { Guide } from "./guide/Guide";
import { guided } from "./guide/guided";
import { installGuide } from "./guide/mock";

const EVENT_PAGE = { luma: LumaEvent, eventbrite: EventbriteEvent, meetup: MeetupEvent };

// Router mínimo por hash: #/  ·  #/demo  ·  #/e/:code[/:id|/perfil|/facts|/hablado/:id|/buscar/:id]  ·  #/{luma|eventbrite|meetup}[/onboarding|/organizador|/ver/…]
function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => { setHash(location.hash); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return hash.replace(/^#/, "") || "/";
}

function App() {
  const route = useHash();
  const [, hostId, view] = route.split("/");
  if (isHost(hostId)) {
    const host = HOSTS[hostId];
    if (view === "onboarding") return <Onboarding key={hostId} host={host} />;
    if (view === "organizador") return <Organizer key={hostId} host={host} />;
    if (hostId === "luma" && view === "inscripcion") return <LumaSignup />;
    const Page = EVENT_PAGE[hostId];
    return <Page />;
  }
  if (route === "/demo") return <Scenes />;
  if (route === "/guia") return <Guide />;
  const m = route.match(/^\/e\/([\w-]+)(?:\/([\w-]+))?(?:\/([\w-]+))?/);
  if (!m) return <div className="app"><Landing /></div>;
  const [, code, sub, id] = m;
  return (
    <div className="app">
      {sub === "facts" ? <FactsChat code={code} fill={id === "completar"} /> : sub === "perfil" ? <Profile key={id ?? "yo"} code={code} as={id} /> : sub === "buscar" && id ? <Find key={id} code={code} otherId={id} /> : sub === "mensajes" ? <Inbox key={id ?? "lista"} code={code} otherId={id} /> : sub === "hablado" && id ? <Debrief key={id} code={code} otherId={id} /> : <EventScreen key={sub} code={code} person={sub} />}
      {!isHost(embed) && <IncomingApp code={code} skip={sub === "buscar" ? id : undefined} />}
    </div>
  );
}

// Las páginas de plataforma llevan el selector en su cabecera; el panel incrustado, ninguno.
function Root() {
  const [, hostId] = useHash().split("/");
  return <><App />{!isHost(embed) && !isHost(hostId) && hostId !== "guia" && <LangSwitch />}</>;
}

if (window !== window.top && guided()) installGuide();

const embed = new URLSearchParams(location.search).get("embed");
if (isHost(embed)) {
  document.documentElement.dataset.host = embed;
  // Al salir el teclado, la página de fuera encoge el panel: lo que se está escribiendo sigue a la vista.
  window.addEventListener("resize", () => {
    const el = document.activeElement;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    const hidden = el.getBoundingClientRect().bottom + 24 - window.innerHeight;
    if (hidden > 0) window.scrollBy(0, hidden);
  });
}

// En inglés, primero el diccionario de etiquetas (como mucho 1,5 s: si tarda, se pinta y llega después).
Promise.race([loadLabels(), new Promise((ok) => setTimeout(ok, 1500))]).then(() => createRoot(document.getElementById("root")!).render(<Root />));
