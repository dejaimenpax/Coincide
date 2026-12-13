import { useEffect, useState } from "react";
import "../luma.css";
import { api, local } from "../api";
import type { Registration } from "../lib/types";
import { NOT_USED } from "../lib/registration";
import { Avatar } from "../components/ui";
import { Frame } from "./shared";
import { CODE, HOSTS } from "./hosts";

// Maqueta: la inscripción ya enviada, para enseñar qué datos tiene Luma (y su LinkedIn y GitHub).
// Se abre pulsando la foto de la cabecera.

type Use = "si" | "parcial" | "no";
interface Item { section: string; label: string; value: string; use: Use; note?: string }

// Por qué un campo del formulario no sirve para el perfil.
const reason = (q: string) =>
  /nombre|name/i.test(q) ? undefined
  : /email/i.test(q) ? "Contact"
  : /url|portfolio/i.test(q) ? "Only to read the profile"
  : /rol|experiencia|equipo|role|experience|team/i.test(q) ? "Work"
  : NOT_USED.test(q) ? "Only for the organizer"
  : undefined;

const range = (from: number, to: number | null) => `${from}–${to ?? "now"}`;

function itemsOf(reg: Registration): Item[] {
  const form = "Registration form";
  const out: Item[] = reg.answers.map(({ q, a }) => /nombre|name/i.test(q) ? { section: form, label: q, value: a, use: "si", note: "Profile name" } : ({
    section: form, label: q, value: a || "(left blank)",
    use: a && !NOT_USED.test(q) ? "si" : "no",
    note: a ? reason(q) : undefined,
  }));
  const li = reg.linkedin;
  if (li) {
    const s = "LinkedIn (simulated, from the URL)";
    out.push({ section: s, label: "Headline", value: li.headline, use: "no", note: "Work" });
    out.push({ section: s, label: "Location", value: li.location, use: "si" });
    for (const e of li.education) out.push({ section: s, label: "Education", value: `${e.degree} · ${e.school} (${e.city}), ${range(e.from, e.to)}`, use: "si" });
    for (const e of li.experience) out.push({ section: s, label: "Experience", value: `${e.title} at ${e.company} (${e.city}), ${range(e.from, e.to)}`, use: "parcial", note: "Only the city and year" });
    for (const v of li.volunteering) out.push({ section: s, label: "Volunteering", value: `${v.role} · ${v.org}, ${v.year}`, use: "si" });
    out.push({ section: s, label: "Languages", value: li.languages.join(", "), use: "no" });
  }
  const gh = reg.github;
  if (gh) {
    const s = "GitHub (simulated, from the URL)";
    for (const r of gh.repos) out.push({ section: s, label: r.name, value: r.description, use: "si" });
  }
  return out;
}

const TRIAL_Q: Partial<Record<string, string>> = { vivido: "A city you've lived in", hobby: "A hobby", estudios: "Where you studied", evento: "An event you went to" };

export function LumaSignup() {
  const [reg, setReg] = useState<{ name: string; photo: string; registration: Registration } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { api.registration(CODE, "demo-pablo").then(setReg).catch(() => setError(true)); }, []);

  // Lo que marcó en la prueba de la página del evento (sin apuntarse) va con la inscripción.
  const items = reg ? [...itemsOf(reg.registration), ...local.trial().map((f): Item => ({
    section: "Your preview on the event page", label: TRIAL_Q[f.category] ?? f.category, value: f.label, use: "si",
  }))] : [];
  const sections = [...new Set(items.map((i) => i.section))];

  return (
    <Frame host={HOSTS.luma} view="signup">
      <main className="lu-reg">
        <a className="lu-reg-back" href="#/luma">← Back to the event</a>
        {error && <p role="alert">I couldn't read the registration. Reload the page.</p>}
        {reg && (
          <>
            <header>
              <Avatar src={reg.photo} name={reg.name} size={64} />
              <div>
                <h1>{reg.name}</h1>
                <p>Registration sent to Claude Community × Nova Hackathon</p>
              </div>
            </header>
            <p>Coincide uses {items.filter((i) => i.use !== "no").length} of these {items.length} fields, and only if you give permission. What it doesn't use is grayed out. The data is made up.</p>
            {sections.map((sec) => (
              <section key={sec} className="lu-card">
                <div className="lu-card-head">{sec}</div>
                <dl>
                  {items.filter((i) => i.section === sec).map((i) => (
                    <div key={i.label + i.value} className={i.use === "no" ? "no" : ""}>
                      <dt>{i.label}</dt>
                      <dd>{i.value}{i.use === "parcial" && <small>Coincide only uses the city and year</small>}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </>
        )}
      </main>
    </Frame>
  );
}
