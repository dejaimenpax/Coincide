import { useEffect, useMemo, useState } from "react";
import "../luma.css";
import { api, local } from "../api";
import type { Registration } from "../lib/types";
import { NOT_USED } from "../lib/registration";
import { Avatar } from "../components/ui";
import { Frame } from "./shared";
import { CODE, HOSTS } from "./hosts";

type Persona = { id: string; name: string };

// Maqueta: el formulario de inscripción al hackathon rellenándose paso a paso,
// para enseñar qué datos tiene ya Luma (y su LinkedIn y GitHub) antes de abrir Coincide.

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

const TAG: Record<Use, string> = { si: "Coincide uses it", parcial: "Coincide uses part of it", no: "Not used" };

export function LumaSignup() {
  const [list, setList] = useState<Persona[]>([]);
  const [as, setAs] = useState("");
  const [reg, setReg] = useState<{ name: string; photo: string; registration: Registration } | null>(null);
  const [step, setStep] = useState(0); // cuántos campos se ven
  const [typed, setTyped] = useState(0); // letras escritas del último campo

  // Solo los perfiles de demo que tienen inscripción (Pablo, Irene).
  useEffect(() => {
    api.event(CODE).then((r) => {
      const withReg = r.attendees.filter((a) => a.id === "demo-pablo" || a.id === "demo-irene");
      setList(withReg);
      setAs(withReg.find((p) => p.id === local.getAs())?.id ?? withReg[0]?.id ?? "");
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!as) return;
    setReg(null); setStep(0); setTyped(0);
    api.registration(CODE, as).then(setReg).catch(() => setReg(null));
  }, [as]);

  // Lo que marcó en la prueba de la página del evento (sin apuntarse): va con la inscripción.
  const items = useMemo(() => (reg ? [...itemsOf(reg.registration), ...local.trial().map((f): Item => ({
    section: "Your preview on the event page", label: TRIAL_Q[f.category] ?? f.category, value: f.label, use: "si", note: "Only in your browser until you accept",
  }))] : []), [reg]);
  const current = items[step - 1];
  const done = step >= items.length && typed >= (current?.value.length ?? 0);

  // Efecto de tecleo en el campo que se acaba de rellenar.
  useEffect(() => {
    if (!current || typed >= current.value.length) return;
    const t = setTimeout(() => setTyped((n) => Math.min(current.value.length, n + 2)), 14);
    return () => clearTimeout(t);
  }, [current, typed]);

  const advance = () => {
    if (current && typed < current.value.length) return setTyped(current.value.length);
    if (step < items.length) { setStep(step + 1); setTyped(0); }
  };
  const fillAll = () => { setStep(items.length); setTyped(Number.MAX_SAFE_INTEGER); };
  const restart = () => { setStep(0); setTyped(0); };
  const goToEvent = async () => {
    const me = (await api.event(CODE)).attendees.find((x) => x.id === as);
    if (!me) return;
    local.setAs(as); local.setInside(as); local.setMe(CODE, me); location.hash = "/luma";
  };

  const shown = items.slice(0, step);
  const sections = [...new Set(shown.map((i) => i.section))];
  const used = items.filter((i) => i.use !== "no").length;

  return (
    <Frame host={HOSTS.luma} view="signup">
      <main className="lu-signup">
        <div className="lu-label">Claude Community × Nova Hackathon</div>
        <h1>Registration</h1>
        <p className="lu-signup-sub">This is how someone registers for the event on Luma. Tap "Next" to see each field they fill in and whether Coincide uses it for their profile. The data is made up.</p>

        <div className="lu-signup-who">
          <label>Registered person
            <select className="lu-as" value={as} onChange={(e) => setAs(e.target.value)}>
              {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {reg && <div className="lu-in"><Avatar src={reg.photo} name={reg.name} size={36} /><b>{reg.name}</b></div>}
        </div>

        {sections.map((sec) => (
          <section key={sec} className="lu-card lu-signup-card">
            <div className="lu-card-head">{sec}</div>
            <div className="lu-card-body">
              {shown.filter((i) => i.section === sec).map((i) => {
                const isLast = i === current;
                const value = isLast ? i.value.slice(0, typed) : i.value;
                return (
                  <div key={i.label + i.value} className={`lu-field ${isLast ? "now" : ""}`}>
                    <div className="lu-field-q">{i.label}</div>
                    <div className="lu-field-a">{value}{isLast && typed < i.value.length && <span className="lu-caret" />}</div>
                    {(!isLast || typed >= i.value.length) && (
                      <div className={`lu-use ${i.use}`}>{TAG[i.use]}{i.note ? ` · ${i.note}` : ""}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {!step && reg && <p className="lu-signup-sub">The form is empty. Start with "Next".</p>}

        {done && items.length > 0 && (
          <section className="lu-card lu-signup-card">
            <div className="lu-card-body">
              <h3 style={{ margin: 0 }}>Registration sent</h3>
              <p className="lu-signup-sub" style={{ margin: "6px 0 12px" }}>
                {used} of {items.length} fields help find people for them. Coincide doesn't touch them until {reg?.name.split(" ")[0]} gives permission.
              </p>
              <button className="lu-btn" onClick={goToEvent}>Enter the event as {reg?.name.split(" ")[0]}</button>
            </div>
          </section>
        )}

        <div className="lu-signup-bar">
          <span>{Math.min(step, items.length)} / {items.length}</span>
          <button className="lu-btn ghost" onClick={restart} disabled={!step}>Start over</button>
          <button className="lu-btn ghost" onClick={fillAll} disabled={done}>Fill in everything</button>
          <button className="lu-btn" onClick={advance} disabled={done || !items.length} autoFocus>Next</button>
        </div>
      </main>
    </Frame>
  );
}
