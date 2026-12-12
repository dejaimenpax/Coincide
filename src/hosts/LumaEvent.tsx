import { useEffect, useState } from "react";
import { api, local } from "../api";
import { Avatar, CatIcon } from "../components/ui";
import { TrialBlock } from "./Trial";
import { Consent } from "./Consent";
import { Before, useVisit } from "./Before";
import { CODE, HOSTS, TITLE } from "./hosts";
import { About, By, Cover, Frame, HostReminder, useEmbed } from "./shared";

const host = HOSTS.luma;

export function LumaEvent() {
  const c = useEmbed(host);
  const v = useVisit();
  const me = c.m.status === "ready" ? c.m.data.attendee : null;
  // Sin inscribir hasta que envía el formulario (o entra por el onboarding o un escenario).
  const visitor = !v && !local.inside();
  const [persona, setPersona] = useState<{ name: string; photo: string } | null>(null);
  useEffect(() => { api.event(CODE).then((r) => setPersona(r.attendees.find((a) => a.id === local.getAs()) ?? null)).catch(() => {}); }, []);
  // Sin formulario: Luma ya tiene sus datos. Se recarga para que toda la página pase a "inscrito".
  const signUp = async () => {
    const id = local.getAs();
    const a = (await api.event(CODE)).attendees.find((x) => x.id === id);
    if (!a) return;
    local.setInside(id); local.setMe(CODE, a); location.reload();
  };
  const reset = async () => {
    if (!confirm("¿Reiniciar toda la demo? Se borran inscripciones, perfiles, chats y puntos.")) return;
    await api.resetDemo().catch(() => {});
    local.wipe();
    location.reload();
  };
  return (
    <Frame host={host} view="guest">
      <main className="lu-page">
        <div className="lu-cover-wrap"><Cover /></div>
        <div className="lu-main">
          <h1>{TITLE}</h1>
          <div className="lu-when">
            <div className="lu-cal"><i>DIC</i><b>11</b></div>
            <div><strong>viernes, 11 de diciembre</strong><span>18:00 - 13 dic, 18:00</span></div>
          </div>
          <div className="lu-when">
            <div className="lu-cal lu-pin">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.3" /></svg>
            </div>
            <div><strong>C/ de Aranjuez, 2</strong><span>Madrid, Comunidad de Madrid</span></div>
          </div>
          <section className="lu-card">
            <div className="lu-card-head">{visitor || (v && !v.joined) ? "Inscripción" : "Tu inscripción"}</div>
            {visitor ? <div className="lu-card-body">
              {persona && <div className="lu-in"><Avatar src={persona.photo} name={persona.name} size={36} /><span><b>{persona.name}</b></span></div>}
              <p>¡Te damos la bienvenida! Para unirte al evento, inscríbete a continuación.</p>
              <button className="lu-btn" onClick={signUp}>Inscribirme</button>
            </div> : v && !v.joined ? <div className="lu-card-body"><h3>¿Te vienes?</h3><p>Es gratis. El evento termina el 13 de diciembre a las 18:00.</p><button className="lu-btn" onClick={v.join}>Apuntarme</button></div> : <div className="lu-card-body">
              <div className="lu-in">{me && <Avatar src={me.photo} name={me.name} size={36} />}<h3>Estás dentro</h3></div>
              <p>Tu plaza está confirmada. El evento termina el 13 de diciembre a las 18:00.</p>
            </div>}
          </section>
          {c.show && (v ? <Before host={host} v={v} /> : visitor ? <TrialBlock error={false} onJoin={signUp} /> : <Block {...c} />)}
          <About />
        </div>
        <aside className="lu-side">
          <div className="lu-label">Presentado por</div>
          <div className="lu-person"><span className="lu-dot" />Claude Community Events</div>
          <div className="lu-label">Organizado por</div>
          <div className="lu-person"><Avatar name="Geoffrey Rolin" size={24} />Geoffrey Rolin Jacquemyns</div>
          <div className="lu-person"><Avatar name="Eduardo García" size={24} />Eduardo García Garzón</div>
        </aside>
      </main>
      <button className="lu-reset" onClick={reset}>Reiniciar demo</button>
      {c.panel}
    </Frame>
  );
}

function Block({ m, open }: Pick<ReturnType<typeof useEmbed>, "m" | "open">) {
  if (m.status === "loading") return <section className="lu-card lu-skeleton" aria-busy="true" />;
  const data = m.status === "ready" ? m.data : null;
  // Inscrito pero sin haber aceptado todavía.
  const me = data?.attendee;
  if (me && !data.total && (me.id === "demo-pablo" || me.id === "demo-irene")) return <Consent id={me.id} />;
  return (
    <section className="lu-card">
      <div className="lu-card-head lu-between"><span>Con quién coincides</span><By /></div>
      <div className="lu-card-body">
        <HostReminder m={m} open={open} />
        {data?.total ? (
          <>
            <h3>{data.total === 1 ? "1 persona tiene" : `${data.total} personas tienen`} algo en común contigo</h3>
            <div className="lu-matches">
              {data.people.slice(0, 3).map((p) => (
                <button key={p.id} onClick={() => open(p.id)}>
                  <Avatar src={p.photo} name={p.name} size={44} />
                  <span><b>{p.name}</b><small><CatIcon cat={p.common[0].category} size={14} />{p.common[0].text}</small></span>
                  {p.common.length > 1 && <em>+{p.common.length - 1}</em>}
                </button>
              ))}
            </div>
            <button className="lu-btn" onClick={() => open()}>Ver a todos</button>
            <button className="lu-btn ghost" onClick={() => open("perfil")}>Mi Coincide: con quién he hablado</button>
          </>
        ) : (
          <>
            <h3>Descubre con quién tienes algo en común</h3>
            <p>Cuenta dónde has vivido, a qué eventos has ido o qué te gusta. Te enseñamos quién coincide contigo.</p>
            <a className="lu-btn" href="#/luma/onboarding">Empezar</a>
          </>
        )}
      </div>
    </section>
  );
}
