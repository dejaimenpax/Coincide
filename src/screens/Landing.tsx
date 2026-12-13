import { Logo, Nav, Venn, useToast } from "../components/ui";

export function Landing() {
  const [toast] = useToast();

  return (
    <>
      <Nav left={<span className="brand"><Logo size={30} /> Coincide</span>} />
      <div className="eyebrow" style={{ marginTop: 18 }}>For event organizers</div>
      <div className="large-title">What you have in common, <em>before you say hello.</em></div>
      <p className="subtitle">
        Coincide plugs into your Luma, Eventbrite or Meetup event and shows each guest who was at the same concert, lived in their city or plays the same sport.
      </p>

      <div className="hero-card pop">
        <Venn />
        <div className="tag">Demo event</div>
        <h2>Claude x Nova Hackathon</h2>
        <p>Dec 11–13 · Nova office, Madrid</p>
        <a href="#/demo" className="btn">Pick a scenario</a>
        <a href="#/luma" className="btn secondary" style={{ marginTop: 10 }}>See it on Luma</a>
        <a href="#/eventbrite" className="btn secondary" style={{ marginTop: 10 }}>See it on Eventbrite</a>
        <a href="#/meetup" className="btn secondary" style={{ marginTop: 10 }}>See it on Meetup</a>
        <a href="#/luma/organizador" className="btn plain">Turn it on as an organizer</a>
      </div>

      <div className="section-header">How it works</div>
      <div className="group steps">
        {[
          ["01", "You turn it on for your event", "Your guests get access when they confirm their spot."],
          ["02", "Each guest shares things about themselves", "Where they've lived, events they've been to, their hobbies. No job titles."],
          ["03", "They say hello with a reason", "They see photo, name and what they share, on the event page itself."],
        ].map(([n, t, s]) => (
          <div className="row" key={t}>
            <div className="row-emoji">{n}</div>
            <div className="row-main"><div className="row-title">{t}</div><div className="row-sub">{s}</div></div>
          </div>
        ))}
      </div>

      {toast}
    </>
  );
}
