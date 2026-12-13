import { t } from "../lib/i18n";
import { Logo, Nav, Venn, useToast } from "../components/ui";

export function Landing() {
  const [toast] = useToast();

  return (
    <>
      <Nav left={<span className="brand"><Logo size={30} /> Coincide</span>} />
      <div className="eyebrow" style={{ marginTop: 18 }}>{t("Para organizadores de eventos", "For event organizers")}</div>
      <div className="large-title">{t("Lo que tenéis en común, ", "What you have in common, ")}<em>{t("antes de saludar.", "before saying hi.")}</em></div>
      <p className="subtitle">
        {t("Coincide se añade a tu evento de Luma, Eventbrite o Meetup y enseña a cada invitado quién estuvo en su mismo concierto, vivió en su ciudad o juega a lo mismo que él.", "Coincide plugs into your Luma, Eventbrite or Meetup event and shows each guest who was at the same concert, lived in their city or plays the same game.")}
      </p>

      <div className="hero-card pop">
        <Venn />
        <div className="tag">{t("Evento de demo", "Demo event")}</div>
        <h2>Claude x Nova Hackathon</h2>
        <p>{t("11–13 dic · Oficina de Nova, Madrid", "11–13 Dec · Nova office, Madrid")}</p>
        <a href="#/demo" className="btn">{t("Elegir un escenario", "Pick a scenario")}</a>
        <a href="#/luma" className="btn secondary" style={{ marginTop: 10 }}>{t("Verlo en Luma", "See it on Luma")}</a>
        <a href="#/eventbrite" className="btn secondary" style={{ marginTop: 10 }}>{t("Verlo en Eventbrite", "See it on Eventbrite")}</a>
        <a href="#/meetup" className="btn secondary" style={{ marginTop: 10 }}>{t("Verlo en Meetup", "See it on Meetup")}</a>
        <a href="#/luma/organizador" className="btn plain">{t("Activarlo como organizador", "Turn it on as organizer")}</a>
      </div>

      <div className="section-header">{t("Cómo funciona", "How it works")}</div>
      <div className="group steps">
        {[
          ["01", t("Lo activas en tu evento", "You turn it on for your event"), t("Tus invitados reciben el acceso al confirmar su plaza.", "Guests get access when they confirm their spot.")],
          ["02", t("Cada invitado cuenta cosas suyas", "Each guest shares things about themselves"), t("Dónde ha vivido, a qué eventos ha ido, sus aficiones. Nada de cargos.", "Where they've lived, events they've been to, their hobbies. No job titles.")],
          ["03", t("Se saludan con un motivo", "They say hi with a reason"), t("Ven foto, nombre y lo que comparten, en la misma página del evento.", "They see photo, name and what they share, right on the event page.")],
        ].map(([n, title, s]) => (
          <div className="row" key={title}>
            <div className="row-emoji">{n}</div>
            <div className="row-main"><div className="row-title">{title}</div><div className="row-sub">{s}</div></div>
          </div>
        ))}
      </div>

      {toast}
    </>
  );
}
