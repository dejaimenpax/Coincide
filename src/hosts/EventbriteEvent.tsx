import { t } from "../lib/i18n";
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
            <time>{t("viernes, 11 de diciembre", "Friday, 11 December")}</time>
            <h1>{TITLE}</h1>
            <div className="eb-org"><span className="lu-dot" /><span>{t("Por", "By")} <b>Claude Community Events</b></span></div>
            {c.show && (v ? <Before host={host} v={v} /> : <Block {...c} />)}
            <h2>{t("Fecha y hora", "Date and time")}</h2>
            <p>{t("vie, 11 dic 2026 18:00 - dom, 13 dic 2026 18:00 CET", "Fri, 11 Dec 2026 18:00 - Sun, 13 Dec 2026 18:00 CET")}</p>
            <h2>{t("Ubicación", "Location")}</h2>
            <p><b>{t("Oficina de Nova", "Nova office")}</b><br />C/ de Aranjuez, 2, 28039 Madrid</p>
            <About />
          </div>
          <aside className="eb-ticket">
            <small>{v && !v.joined ? t("Entrada general", "General admission") : t("Tu pedido", "Your order")}</small>
            <b>{v && !v.joined ? t("Gratis", "Free") : t("1 entrada, gratis", "1 ticket, free")}</b>
            <p>{t("vie, 11 dic · 18:00", "Fri, 11 Dec · 18:00")}</p>
            {v && !v.joined ? <button className="eb-btn" onClick={v.join}>{t("Conseguir entrada", "Get ticket")}</button> : <span>{t("Tienes plaza para este evento", "You have a spot at this event")}</span>}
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
      <div className="lu-between"><h2>{t("Conoce a quien viene", "Meet who's coming")}</h2><By /></div>
      <HostReminder m={m} open={open} />
      {data?.total ? (
        <>
          <p>{data.total === 1 ? t("Tienes algo en común con 1 asistente.", "You have something in common with 1 attendee.") : t(`Tienes algo en común con ${data.total} asistentes.`, `You have something in common with ${data.total} attendees.`)}</p>
          <div className="eb-cards">
            {data.people.slice(0, 3).map((p) => (
              <button key={p.id} onClick={() => open(p.id)}>
                <Avatar src={p.photo} name={p.name} size={72} />
                <b>{p.name}</b>
                <span>{p.common[0].text}</span>
                {p.common.length > 1 && <small>{t(`y ${p.common.length - 1} más en común`, `and ${p.common.length - 1} more in common`)}</small>}
              </button>
            ))}
          </div>
          <button className="eb-btn" onClick={() => open()}>{t("Ver todos", "See all")}</button>
        </>
      ) : (
        <>
          <p>{t("Cuenta dónde has vivido, a qué eventos has ido o qué te gusta y verás con qué asistentes coincides.", "Share where you've lived, events you've been to or what you like and see which attendees you match with.")}</p>
          <a className="eb-btn" href="#/eventbrite/onboarding">{t("Empezar", "Start")}</a>
        </>
      )}
    </section>
  );
}
