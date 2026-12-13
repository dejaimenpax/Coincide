import { Avatar } from "../components/ui";
import { Before, useVisit } from "./Before";
import { HOSTS, TITLE } from "./hosts";
import { About, By, Cover, Frame, HostReminder, useEmbed } from "./shared";

const host = HOSTS.meetup;

// Meetup: la gente ya mira la lista de asistentes, así que Coincide la ordena por lo que tenéis en común.
export function MeetupEvent() {
  const c = useEmbed(host);
  const v = useVisit();
  return (
    <Frame host={host} view="guest">
      <main className="mu-page">
        <div className="mu-title">
          <h1>{TITLE}</h1>
          <div className="mu-org"><Avatar name="Geoffrey Rolin" size={40} /><span>Hosted by <b>Geoffrey R.</b><br /><b>Claude Community Events</b></span></div>
        </div>
        <aside className="mu-side">
          <Cover />
          <div className="mu-info">
            <div><CalIcon /><span><b>Fri, Dec 11, 2026 · 6:00 PM</b><br />to Sun, Dec 13 · 6:00 PM CET</span></div>
            <div><PinIcon /><span><b>Nova office</b><br />C/ de Aranjuez, 2, Madrid</span></div>
          </div>
        </aside>
        <div className="mu-main">
          {c.show && (v ? <Before host={host} v={v} /> : <Block {...c} />)}
          <About />
        </div>
      </main>
      <div className="mu-bar"><div><b>{v && !v.joined ? "Free" : "You're going"}</b><span>Fri, Dec 11 · 6:00 PM</span></div>{v && !v.joined ? <button className="mu-btn" onClick={v.join}>Attend</button> : <i>Free</i>}</div>
      {c.panel}
    </Frame>
  );
}

function Block({ m, open }: Pick<ReturnType<typeof useEmbed>, "m" | "open">) {
  if (m.status === "loading") return <section className="mu-block mu-skeleton" aria-busy="true" />;
  const data = m.status === "ready" ? m.data : null;
  return (
    <section className="mu-block">
      <div className="lu-between"><h2>Attendees you have in common with{data?.total ? ` (${data.total})` : ""}</h2><By /></div>
      <HostReminder m={m} open={open} />
      {data?.total ? (
        <>
          <ul>
            {data.people.slice(0, 6).map((p) => (
              <li key={p.id}><button onClick={() => open(p.id)}>
                <Avatar src={p.photo} name={p.name} size={64} />
                <b>{p.name}</b>
                <span>{p.common.length} in common</span>
              </button></li>
            ))}
          </ul>
          <div className="mu-first">
            <p><b>Start with {data.people[0].name}</b>{data.people[0].common[0].text}.</p>
            <button className="mu-btn" onClick={() => open()}>See all</button>
          </div>
        </>
      ) : (
        <div className="mu-first">
          <p>Share something about yourself and you'll see which attendees you have something in common with.</p>
          <a className="mu-btn" href="#/meetup/onboarding">Get started</a>
        </div>
      )}
    </section>
  );
}

const icon = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const CalIcon = () => <svg {...icon}><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></svg>;
const PinIcon = () => <svg {...icon}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.3" /></svg>;
