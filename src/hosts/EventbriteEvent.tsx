import { Avatar } from "../components/ui";
import { Before, useVisit } from "./Before";
import { COVER, HOSTS, TITLE } from "./hosts";
import { About, By, Cover, Frame, HostReminder, useEmbed } from "./shared";

const host = HOSTS.eventbrite;

// Eventbrite: la entrada manda, así que Coincide va como una sección más de la ficha, con tarjetas.
export function EventbriteEvent() {
  const c = useEmbed(host);
  const v = useVisit();
  return (
    <Frame host={host} view="guest">
      <main className="eb-page">
        <div className="eb-hero"><div style={{ backgroundImage: `url("${COVER}")` }} /><Cover /></div>
        <div className="eb-cols">
          <div className="eb-main">
            <time>Friday, December 11</time>
            <h1>{TITLE}</h1>
            <div className="eb-org"><span className="lu-dot" /><span>By <b>Claude Community Events</b></span></div>
            {c.show && (v ? <Before host={host} v={v} /> : <Block {...c} />)}
            <h2>Date and time</h2>
            <p>Fri, Dec 11, 2026 6:00 PM - Sun, Dec 13, 2026 6:00 PM CET</p>
            <h2>Location</h2>
            <p><b>Nova office</b><br />C/ de Aranjuez, 2, 28039 Madrid</p>
            <About />
          </div>
          <aside className="eb-ticket">
            <small>{v && !v.joined ? "General admission" : "Your order"}</small>
            <b>{v && !v.joined ? "Free" : "1 ticket, free"}</b>
            <p>Fri, Dec 11 · 18:00</p>
            {v && !v.joined ? <button className="eb-btn" onClick={v.join}>Get tickets</button> : <span>You have a spot at this event</span>}
          </aside>
        </div>
      </main>
      {c.panel}
    </Frame>
  );
}

function Block({ m, open }: Pick<ReturnType<typeof useEmbed>, "m" | "open">) {
  if (m.status === "loading") return <section className="eb-block eb-skeleton" aria-busy="true" />;
  const data = m.status === "ready" ? m.data : null;
  return (
    <section className="eb-block">
      <div className="lu-between"><h2>Meet who's coming</h2><By /></div>
      <HostReminder m={m} open={open} />
      {data?.total ? (
        <>
          <p>{data.total === 1 ? "You have something in common with 1 attendee." : `You have something in common with ${data.total} attendees.`}</p>
          <div className="eb-cards">
            {data.people.slice(0, 3).map((p) => (
              <button key={p.id} onClick={() => open(p.id)}>
                <Avatar src={p.photo} name={p.name} size={72} />
                <b>{p.name}</b>
                <span>{p.common[0].text}</span>
                {p.common.length > 1 && <small>and {p.common.length - 1} more in common</small>}
              </button>
            ))}
          </div>
          <button className="eb-btn" onClick={() => open()}>See all</button>
        </>
      ) : (
        <>
          <p>Share where you've lived, which events you've been to or what you like, and you'll see which attendees you have in common with.</p>
          <a className="eb-btn" href="#/eventbrite/onboarding">Get started</a>
        </>
      )}
    </section>
  );
}
