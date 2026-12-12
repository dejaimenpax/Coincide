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
  /nombre/i.test(q) ? undefined
  : /email/i.test(q) ? "Contacto"
  : /url|portfolio/i.test(q) ? "Solo para leer el perfil"
  : /rol|experiencia|equipo/i.test(q) ? "Trabajo"
  : NOT_USED.test(q) ? "Solo para el organizador"
  : undefined;

const range = (from: number, to: number | null) => `${from}–${to ?? "hoy"}`;

function itemsOf(reg: Registration): Item[] {
  const form = "Formulario de inscripción";
  const out: Item[] = reg.answers.map(({ q, a }) => /nombre/i.test(q) ? { section: form, label: q, value: a, use: "si", note: "Nombre del perfil" } : ({
    section: form, label: q, value: a || "(sin rellenar)",
    use: a && !NOT_USED.test(q) ? "si" : "no",
    note: a ? reason(q) : undefined,
  }));
  const li = reg.linkedin;
  if (li) {
    const s = "LinkedIn (simulado, a partir de la URL)";
    out.push({ section: s, label: "Titular", value: li.headline, use: "no", note: "Trabajo" });
    out.push({ section: s, label: "Ubicación", value: li.location, use: "si" });
    for (const e of li.education) out.push({ section: s, label: "Estudios", value: `${e.degree} · ${e.school} (${e.city}), ${range(e.from, e.to)}`, use: "si" });
    for (const e of li.experience) out.push({ section: s, label: "Experiencia", value: `${e.title} en ${e.company} (${e.city}), ${range(e.from, e.to)}`, use: "parcial", note: "Solo la ciudad y el año" });
    for (const v of li.volunteering) out.push({ section: s, label: "Voluntariado", value: `${v.role} · ${v.org}, ${v.year}`, use: "si" });
    out.push({ section: s, label: "Idiomas", value: li.languages.join(", "), use: "no" });
  }
  const gh = reg.github;
  if (gh) {
    const s = "GitHub (simulado, a partir de la URL)";
    for (const r of gh.repos) out.push({ section: s, label: r.name, value: r.description, use: "si" });
  }
  return out;
}

const TRIAL_Q: Partial<Record<string, string>> = { vivido: "Una ciudad donde has vivido", hobby: "Una afición", estudios: "Dónde estudiaste", evento: "Un evento al que fuiste" };

export function LumaSignup() {
  const [reg, setReg] = useState<{ name: string; photo: string; registration: Registration } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { api.registration(CODE, "demo-pablo").then(setReg).catch(() => setError(true)); }, []);

  // Lo que marcó en la prueba de la página del evento (sin apuntarse) va con la inscripción.
  const items = reg ? [...itemsOf(reg.registration), ...local.trial().map((f): Item => ({
    section: "Tu prueba en la página del evento", label: TRIAL_Q[f.category] ?? f.category, value: f.label, use: "si",
  }))] : [];
  const sections = [...new Set(items.map((i) => i.section))];

  return (
    <Frame host={HOSTS.luma} view="signup">
      <main className="lu-reg">
        <a className="lu-reg-back" href="#/luma">← Volver al evento</a>
        {error && <p role="alert">No he podido leer la inscripción. Recarga la página.</p>}
        {reg && (
          <>
            <header>
              <Avatar src={reg.photo} name={reg.name} size={64} />
              <div>
                <h1>{reg.name}</h1>
                <p>Inscripción enviada a Claude Community × Nova Hackathon</p>
              </div>
            </header>
            <p>Coincide usa {items.filter((i) => i.use !== "no").length} de estos {items.length} datos, y solo si das permiso. Lo que no usa sale en gris. Los datos son inventados.</p>
            {sections.map((sec) => (
              <section key={sec} className="lu-card">
                <div className="lu-card-head">{sec}</div>
                <dl>
                  {items.filter((i) => i.section === sec).map((i) => (
                    <div key={i.label + i.value} className={i.use === "no" ? "no" : ""}>
                      <dt>{i.label}</dt>
                      <dd>{i.value}{i.use === "parcial" && <small>Coincide usa solo la ciudad y el año</small>}</dd>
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
