import { tl } from "../lib/labels";
import { useMemo, useRef, useState } from "react";
import { api } from "../api";
import { normalize } from "../lib/match";
import { t } from "../lib/i18n";
import { CATEGORIES, type Attendee, type Category, type EventInfo, type Fact } from "../lib/types";
import { Avatar, CatIcon, Chevron, Nav, Switch, useToast } from "../components/ui";

const uid = () => Math.random().toString(36).slice(2, 10);

const DEFAULTS: Partial<Record<Category, string[]>> = {
  evento: ["Mutua Madrid Open", "Mad Cool", "Mobile World Congress", "South Summit", "Web Summit Lisboa", "Maratón de Madrid", "Primavera Sound", "Final de la Champions en Madrid", "Sanfermines"],
  hobby: ["Pádel", "Running", "Escalada", "Yoga", "Montañismo", "Surf", "Ciclismo de carretera", "Ajedrez", "Cerámica", "Guitarra"],
  viaje: ["Japón", "Camino de Santiago", "Nueva York", "Islandia", "México", "Tailandia", "Marruecos"],
  vivido: ["Londres", "Reino Unido", "Berlín", "París", "Nueva York", "Barcelona", "Lisboa"],
};

async function resizePhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const size = 360;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const s = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.82);
}

function AddInput({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  const commit = () => { if (v.trim()) { onAdd(v); setV(""); } };
  return (
    <div className="group" style={{ marginTop: 12 }}>
      <div className="row">
        <input placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && commit()} />
        {v.trim() && <button className="nav-btn" onClick={commit}>{t("Añadir", "Add")}</button>}
      </div>
    </div>
  );
}

interface Props {
  event: EventInfo;
  attendees: Attendee[];
  existing: Attendee | null;
  onDone: (me: Attendee) => void;
  onCancel?: () => void;
}

export function Onboarding({ event, attendees, existing, onDone, onCancel }: Props) {
  const [step, setStep] = useState(existing ? 1 : 0);
  const [name, setName] = useState(existing?.name ?? "");
  const [photo, setPhoto] = useState(existing?.photo ?? "");
  const [facts, setFacts] = useState<Fact[]>(existing?.facts ?? []);
  const [freeText, setFreeText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  // Sugerencias: lo más repetido entre los asistentes del evento + una lista base.
  const suggestions = useMemo(() => {
    const out: Partial<Record<Category, string[]>> = {};
    for (const cat of Object.keys(CATEGORIES) as Category[]) {
      const counts = new Map<string, { label: string; n: number }>();
      for (const a of attendees) for (const f of a.facts) if (f.category === cat) {
        const k = normalize(f.label);
        counts.set(k, { label: f.label, n: (counts.get(k)?.n ?? 0) + 1 });
      }
      const popular = [...counts.values()].sort((a, b) => b.n - a.n).map((x) => x.label);
      const merged = [...popular, ...(DEFAULTS[cat] ?? [])];
      out[cat] = merged.filter((l, i) => merged.findIndex((m) => normalize(m) === normalize(l)) === i).slice(0, 10);
    }
    return out;
  }, [attendees]);

  const has = (cat: Category, label: string) => facts.some((f) => f.category === cat && normalize(f.label) === normalize(label));
  const add = (cat: Category, label: string, year: number | null = null) => {
    if (!label.trim() || has(cat, label)) return;
    setFacts((fs) => [...fs, { id: uid(), category: cat, label: label.trim(), year, visible: true, source: "usuario" }]);
  };
  const toggle = (cat: Category, label: string) =>
    has(cat, label) ? setFacts((fs) => fs.filter((f) => !(f.category === cat && normalize(f.label) === normalize(label)))) : add(cat, label);
  const update = (id: string, patch: Partial<Fact>) => setFacts((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const remove = (id: string) => setFacts((fs) => fs.filter((f) => f.id !== id));

  async function runExtract() {
    if (!freeText.trim()) return next();
    setExtracting(true);
    try {
      const known = [...new Set(attendees.flatMap((a) => a.facts.map((f) => f.label)))];
      const res = await api.extract(freeText, known);
      let added = 0;
      for (const f of res.facts) if (!has(f.category, f.label)) { added++; setFacts((fs) => [...fs, { ...f, id: uid() }]); }
      setToast(added ? t(`${added} facts nuevos${res.via === "claude" ? " con Claude" : ""}`, `${added} new facts${res.via === "claude" ? " with Claude" : ""}`) : t("No he encontrado nada nuevo", "I didn't find anything new"));
      setFreeText("");
      next();
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setExtracting(false);
    }
  }

  async function finish() {
    setSaving(true);
    try {
      const me = await api.saveMe(event.code, existing?.id, { name, photo, facts });
      onDone(me);
    } catch (e) {
      setToast((e as Error).message);
      setSaving(false);
    }
  }

  const STEPS = 7;
  const next = () => setStep((s) => Math.min(s + 1, STEPS - 1));
  const back = () => (step === 0 || (existing && step === 1) ? onCancel?.() : setStep((s) => s - 1));

  const factRows = (cat: Category, withYear: boolean) => {
    const list = facts.filter((f) => f.category === cat);
    if (!list.length) return null;
    return (
      <div className="group pop" style={{ marginTop: 12 }}>
        {list.map((f) => (
          <div className="row" key={f.id}>
            <div className="row-emoji"><CatIcon cat={cat} /></div>
            <div className="row-main row-title">{tl(f.label)}</div>
            {withYear && (
              <input className="year-input" inputMode="numeric" placeholder={t("Año", "Year")} value={f.year ?? ""}
                onChange={(e) => update(f.id, { year: e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 4)) : null })} />
            )}
            <button className="del" aria-label={t("Quitar", "Remove")} onClick={() => remove(f.id)}><svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg></button>
          </div>
        ))}
      </div>
    );
  };

  const chips = (cat: Category) => (
    <div className="chips">
      {(suggestions[cat] ?? []).map((l) => (
        <button key={l} className={`chip ${has(cat, l) ? "on" : ""}`} onClick={() => toggle(cat, l)}>{tl(l)}</button>
      ))}
    </div>
  );

  const screens: Record<number, { title: string; sub?: string; body: React.ReactNode; cta: string; canNext?: boolean; onNext?: () => void }> = {
    0: {
      title: t("Antes de entrar", "Before you go in"),
      sub: t(`Esto es ${event.name}. Aquí no importa tu cargo. Cuéntanos cosas tuyas y te enseñamos quién en la sala tiene algo en común contigo.`, `This is ${event.name}. Your job title doesn't matter here. Tell us about yourself and we'll show you who in the room has something in common with you.`),
      body: (
        <div className="group steps">
          {[["01", t("Sin cargos", "No job titles"), t("Nadie ve tu puesto. Así es más fácil acercarse.", "Nobody sees your position. That makes it easier to approach.")],
            ["02", t("Cosas que has vivido", "Things you've lived"), t("El Mutua Madrid Open de 2022, tu Erasmus, tu pueblo, el pádel.", "The 2022 Mutua Madrid Open, your Erasmus, your hometown, padel.")],
            ["03", t("Tú decides qué se ve", "You decide what's shown"), t("Cada fact tiene su interruptor.", "Each fact has its own switch.")]].map(([e, title, s]) => (
            <div className="row" key={title}><div className="row-emoji">{e}</div><div className="row-main"><div className="row-title">{title}</div><div className="row-sub">{s}</div></div></div>
          ))}
        </div>
      ),
      cta: t("Empezar", "Start"),
    },
    1: {
      title: t("¿Cómo te encuentran?", "How will people find you?"),
      sub: t("Tu nombre y una foto reciente para que te reconozcan en la sala.", "Your name and a recent photo so people recognise you in the room."),
      body: (
        <>
          <button className="photo-pick" onClick={() => fileRef.current?.click()} aria-label={t("Elegir foto", "Choose photo")}>
            <Avatar src={photo} name={name || "?"} size={132} />
            <span className="badge"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg></span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="user" hidden
            onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await resizePhoto(f)); }} />
          <div className="group">
            <div className="row"><input placeholder={t("Nombre y apellido", "First and last name")} value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing} /></div>
          </div>
          <p className="section-footer">{t("Solo tu nombre. Sin cargo.", "Just your name. No job title.")}</p>
        </>
      ),
      cta: t("Continuar", "Continue"),
      canNext: name.trim().length > 1,
    },
    2: {
      title: t("Tus sitios", "Your places"),
      sub: t("De dónde eres y dónde has vivido. Es de lo que más une a desconocidos.", "Where you're from and where you've lived. It's what most connects strangers."),
      body: (
        <>
          <div className="section-header" style={{ marginTop: 0 }}><CatIcon cat="origen" size={14} /> {t("Soy de", "I'm from")}</div>
          <AddInput placeholder={t("Ciudad o pueblo", "City or town")} onAdd={(v) => add("origen", v)} />
          {factRows("origen", false)}
          <div className="section-header"><CatIcon cat="vivido" size={14} /> {t("He vivido en", "I've lived in")}</div>
          {chips("vivido")}
          <AddInput placeholder={t("Otra ciudad o país", "Another city or country")} onAdd={(v) => add("vivido", v)} />
          {factRows("vivido", true)}
        </>
      ),
      cta: t("Continuar", "Continue"),
    },
    3: {
      title: t("Eventos en los que estuviste", "Events you've been to"),
      sub: t("Torneos, festivales, congresos, carreras… Con el año, mejor: así sabemos si coincidisteis.", "Tournaments, festivals, conferences, races… Better with the year: that way we know if you overlapped."),
      body: (
        <>
          {chips("evento")}
          <AddInput placeholder={t("Otro evento", "Another event")} onAdd={(v) => add("evento", v)} />
          {factRows("evento", true)}
        </>
      ),
      cta: t("Continuar", "Continue"),
    },
    4: {
      title: t("Lo que te gusta", "What you like"),
      sub: t("Aficiones, deportes y viajes que te marcaron.", "Hobbies, sports and trips that left a mark."),
      body: (
        <>
          <div className="section-header" style={{ marginTop: 0 }}><CatIcon cat="hobby" size={14} /> {t("Aficiones", "Hobbies")}</div>
          {chips("hobby")}
          <AddInput placeholder={t("Otra afición", "Another hobby")} onAdd={(v) => add("hobby", v)} />
          {factRows("hobby", false)}
          <div className="section-header"><CatIcon cat="viaje" size={14} /> {t("Viajes", "Trips")}</div>
          {chips("viaje")}
          <AddInput placeholder={t("Otro viaje", "Another trip")} onAdd={(v) => add("viaje", v)} />
          {factRows("viaje", true)}
        </>
      ),
      cta: t("Continuar", "Continue"),
    },
    5: {
      title: t("¿Algo más?", "Anything else?"),
      sub: t("Escríbelo como te salga. Claude sacará los facts por ti y luego podrás revisarlos.", "Write it however you like. Claude will pull out the facts for you and you can review them later."),
      body: (
        <>
          <textarea className="big" value={freeText} onChange={(e) => setFreeText(e.target.value)}
            placeholder={t("Ej.: Hice Erasmus en Bolonia en 2015, viví dos años en Londres y en 2022 estuve en la final del Mutua Madrid Open. Los domingos juego al pádel.", "E.g.: I did an Erasmus in Bologna in 2015, lived two years in London and in 2022 I was at the Mutua Madrid Open final. On Sundays I play padel.")} />
          <p className="section-footer">{t("No compartimos este texto con nadie: solo guardamos los facts que tú apruebes.", "We don't share this text with anyone: we only keep the facts you approve.")}</p>
        </>
      ),
      cta: freeText.trim() ? t("Sacar facts", "Extract facts") : t("Saltar", "Skip"),
      onNext: runExtract,
    },
    6: {
      title: t("Revisa lo que se ve", "Review what's shown"),
      sub: t("Solo se enseñan los facts activados. Nunca mostramos tu puesto.", "Only facts that are switched on are shown. We never show your position."),
      body: facts.length ? (
        <>
          {(Object.keys(CATEGORIES) as Category[]).filter((c) => facts.some((f) => f.category === c)).map((c) => (
            <div key={c}>
              <div className="section-header"><CatIcon cat={c} size={14} /> {CATEGORIES[c].title}</div>
              <div className="group">
                {facts.filter((f) => f.category === c).map((f) => (
                  <div className="row" key={f.id}>
                    <div className="row-main">
                      <div className="row-title" style={{ opacity: f.visible ? 1 : 0.45 }}>{tl(f.label)}{f.year ? <span className="muted"> · {f.year}</span> : null}</div>
                      {f.source === "claude" && <div className="row-sub">{t("Sugerido por Claude", "Suggested by Claude")}</div>}
                    </div>
                    <Switch on={f.visible} onChange={(v) => update(f.id, { visible: v })} label={t(`Mostrar ${f.label}`, `Show ${tl(f.label)}`)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      ) : (
        <p className="subtitle center">{t("Aún no has añadido nada. Vuelve atrás y añade al menos un par de cosas para encontrar coincidencias.", "You haven't added anything yet. Go back and add at least a couple of things to find matches.")}</p>
      ),
      cta: existing ? t("Guardar cambios", "Save changes") : t("Ver quién coincide conmigo", "See who matches me"),
      onNext: finish,
      canNext: facts.length > 0,
    },
  };

  const s = screens[step];
  return (
    <>
      <Nav
        left={step > 0 || onCancel ? <button className="nav-btn" onClick={back}><Chevron /> {step === 0 || (existing && step === 1) ? t("Cerrar", "Close") : t("Atrás", "Back")}</button> : null}
        title={s.title}
        right={step >= 2 && step < 6 ? <button className="nav-btn" onClick={() => setStep(6)}>{t("Revisar", "Review")}</button> : null}
      />
      <div className="progress"><span>{String(step + 1).padStart(2, "0")}</span><div className="bar"><i style={{ width: `${((step + 1) / STEPS) * 100}%` }} /></div><span>{String(STEPS).padStart(2, "0")}</span></div>
      <div key={step} className="pop">
        <div className="large-title">{s.title}</div>
        {s.sub && <p className="subtitle">{s.sub}</p>}
        {s.body}
      </div>
      <div className="pad-cta" />
      <div className="footer-cta fixed">
        <button className="btn" disabled={s.canNext === false || extracting || saving} onClick={s.onNext ?? next}>
          {extracting || saving ? <span className="spinner" /> : s.cta}
        </button>
      </div>
      {toast}
    </>
  );
}
