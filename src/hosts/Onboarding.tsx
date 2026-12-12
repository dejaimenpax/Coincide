import { HostLogo } from "./HostLogo";
import { useEffect, useState } from "react";
import { api, local } from "../api";
import { TalkChat, type TalkMsg } from "../components/TalkChat";
import { Completeness } from "../components/Completeness";
import { FactTags, tag } from "../components/FactRow";
import { CatIcon, Logo, Switch } from "../components/ui";
import { ALL, hello, offFacets, SHARE, type Share } from "../lib/share";
import { joinList, saveVisit, visitFacts } from "../lib/visit";
import { CATEGORIES, type Attendee, type Category, type Fact } from "../lib/types";
import { CODE, type Host } from "./hosts";
import { Frame } from "./shared";

interface State { step: "permiso" | "borrador" | "chat" | "resumen"; keep: boolean; find: boolean; share: Share; msgs: TalkMsg[]; facts: Fact[]; skipped: string[]; linkedin?: boolean; base?: string[] }

// Se conserva al cambiar de vista en la maqueta, hasta guardar o empezar de nuevo.
const KEY = "coincide:onboarding";
const EMPTY: State = { step: "permiso", keep: false, find: true, share: ALL, msgs: [], facts: [], skipped: [] };
const saved = (): State => {
  try {
    const s: State = { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
    return { ...s, msgs: s.msgs.map((m) => ({ ...m, fresh: false })) };
  } catch { return EMPTY; }
};

// Lo que ya venía de la inscripción: al revisar solo se enseña lo demás.
const key = (f: Fact) => `${f.category}:${tag(f)}`;
const added = (s: State) => s.facts.filter((f) => !s.base?.includes(key(f)));

/** Entrar directo a charlar, sin repetir el permiso: ya lo dio en la tarjeta del evento. */
export function startChat(first: string, facts: Fact[], linkedin: boolean) {
  const content = `Hola, ${first}. Ya tengo lo de tu inscripción. Cuéntame algo que no salga ahí: una afición, un viaje o algo que sorprenda de ti.`;
  sessionStorage.setItem(KEY, JSON.stringify({ ...EMPTY, step: "chat", facts, base: facts.map(key), linkedin, msgs: [{ role: "assistant", fresh: true, content }] } satisfies State));
  location.hash = "/luma/onboarding";
}

export function Onboarding({ host }: { host: Host }) {
  const [s, setS] = useState<State>(saved);
  const [me, setMe] = useState<Attendee | null>(null);
  const [loadError, setLoadError] = useState(false);
  const patch = (p: Partial<State>) => setS((x) => ({ ...x, ...p }));

  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(s)); }, [s]);
  // La persona ya está inscrita en la plataforma: de ahí sale su nombre.
  useEffect(() => {
    api.event(CODE).then(({ attendees }) => setMe(attendees.find((a) => a.id === local.inside()) ?? attendees.find((a) => a.demoMe) ?? null)).catch(() => setLoadError(true));
  }, []);

  if (loadError) return <Frame host={host} view="onboarding"><main className="ob"><p>No se ha podido cargar tu inscripción. Recarga la página.</p></main></Frame>;
  if (!me) return <Frame host={host} view="onboarding"><main className="ob" aria-busy="true" /></Frame>;
  const first = me.name.split(" ")[0];

  // Inscrito en Luma: antes de charlar, se le enseña lo que ya se sabe (de la versión de Sergio).
  const start = async () => {
    if (me.id !== "demo-sergio") {
      const off = offFacets(s.share);
      const draft = (await api.draft(CODE, me.id, local.trial()).catch(() => [])).filter((f) => !off.includes(f.category));
      if (draft.length) return patch({ step: "borrador", facts: draft.map((f) => ({ ...f, visible: true })), skipped: off });
    }
    chat();
  };

  const chat = () => {
    // Lo que marcó antes de apuntarse entra ya en el perfil, si lo permite.
    const off = offFacets(s.share), facts = s.step === "borrador" ? s.facts : visitFacts().filter((f) => !off.includes(f.category));
    saveVisit({ joined: true, picks: [] });
    const hi = hello(first, s.share);
    patch({
      step: "chat",
      msgs: [{ role: "assistant", fresh: true, content: facts.length ? hi.replace(/^(Hola, [^.]+\.)/, `$1 Ya tengo apuntado lo que marcaste: ${joinList(facts.map((f) => f.label))}.`).replace("Cuéntame un poco de ti", "Cuéntame algo más") : hi }],
      facts, base: facts.map(key), skipped: off,
    });
  };

  return (
    <Frame host={host} view="onboarding">
      {s.step === "permiso" && <Consent host={host} me={me} s={s} patch={patch} onAccept={start} />}
      {s.step === "borrador" && <Draft host={host} me={me} s={s} patch={patch} onMore={chat} />}
      {s.step === "chat" && (
        <TalkChat msgs={s.msgs} setMsgs={(f) => setS((x) => ({ ...x, msgs: f(x.msgs) }))} canFinish={s.facts.length > 0} endLabel="Ver mi perfil"
          ask={(history) => api.onboard(CODE, { name: me.name, history, facts: s.facts, skipped: s.skipped, off: offFacets(s.share) })} canSkip
          onReply={(r) => {
            const had = new Set(s.facts.map((f) => f.id));
            patch({ facts: r.facts, skipped: r.skipped });
            return r.facts.filter((f) => !had.has(f.id)).map(tag);
          }}
          left={<span className="brand" style={{ fontSize: 17 }}><Logo size={26} /> Coincide</span>}
          top={<Completeness id="onboarding" facts={s.facts} skipped={s.skipped} />}
          right={<button onClick={() => setS(EMPTY)}>Reiniciar</button>}
          // Si la charla no ha añadido nada a lo de la inscripción, no hay nada que revisar.
          onFinish={() => {
            if (s.base?.length && !added(s).length) saveProfile(host, me, s).catch(() => patch({ step: "resumen" }));
            else patch({ step: "resumen" });
          }} />
      )}
      {s.step === "resumen" && <Summary host={host} me={me} s={s} patch={patch} onReset={() => setS(EMPTY)} />}
    </Frame>
  );
}

/* ---------- 1. Permiso ---------- */

function Consent({ host, me, s, patch, onAccept }: { host: Host; me: Attendee; s: State; patch: (p: Partial<State>) => void; onAccept: () => Promise<void> }) {
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState(false);
  const any = SHARE.some((g) => s.share[g.k]);
  return (
    <main className="ob ob-consent pop">
      <div className="ob-link" aria-hidden><HostLogo id={host.id} /><i /><Logo size={46} /></div>
      <h1>{me.name.split(" ")[0]}, tú decides qué compartes</h1>
      <p>Para enseñarte con quién tienes algo en común usamos tu nombre y foto, estudios y trabajo, gustos, sitios y eventos. Quien coincida contigo puede avisarte para quedar. Tu cargo no se enseña nunca.</p>

      {custom && <div className="ob-perms">
        <section>
          <CatIcon cat="evento" size={22} />
          <div><h2>Tu inscripción en {host.name}</h2><p>{host.shares} Los demás siempre ven tu nombre y tu foto, para encontrarte en la sala.</p></div>
          <small>Siempre</small>
        </section>
        {SHARE.map((g) => (
          <section key={g.k} className={s.share[g.k] ? "" : "off"}>
            <CatIcon cat={g.icon} size={22} />
            <div><h2>{g.title}</h2><p>{g.sub}</p></div>
            <Switch on={s.share[g.k]} onChange={(v) => patch({ share: { ...s.share, [g.k]: v } })} label={g.title} />
          </section>
        ))}
        <section className={s.find ? "" : "off"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.3" /></svg>
          <div><h2>Que te busquen en la sala</h2><p>Quien coincide contigo puede avisarte para quedar. Solo sabe dónde estás si aceptas y se lo dices.</p></div>
          <Switch on={s.find} onChange={(find) => patch({ find })} label="Que te busquen en la sala" />
        </section>
        <section className={s.keep ? "" : "off"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 11a8 8 0 0 1 14-5l2 2M20 4v4h-4M20 13a8 8 0 0 1-14 5l-2-2M4 20v-4h4" /></svg>
          <div><h2>Guardarlo en Coincide</h2><p>Para tus próximos eventos, sin tener que repetirlo. Es opcional.</p></div>
          <Switch on={s.keep} onChange={(keep) => patch({ keep })} label="Guardar mi perfil en Coincide" />
        </section>
      </div>}
      <p className="ob-small">{any ? "Al final revisas cada cosa antes de que la vea nadie, y después puedes ocultarla desde tu perfil." : "Enciende al menos una cosa para que podamos buscar coincidencias."}</p>

      <button className="btn" disabled={!any || busy} onClick={() => { setBusy(true); onAccept().finally(() => setBusy(false)); }}>{busy ? <><span className="spinner" /> Leyendo tu inscripción…</> : "Aceptar y empezar"}</button>
      <button className="btn secondary" aria-expanded={custom} onClick={() => setCustom(!custom)}>{custom ? "Ocultar opciones" : "Personalizar"}</button>
      <a className="btn plain" href={`#/${host.id}`}>Ahora no</a>
      <p className="ob-small">Vas a hablar con una IA: Claude, de Anthropic, lee tus respuestas para crear el perfil. Si hablas por el micrófono, tu navegador convierte el audio en texto y Coincide no guarda la grabación. Nadie de la sala ve nada hasta que tú lo apruebes al final.</p>
      <button className="ob-restore" disabled={restored} onClick={() => api.restoreDemoMe(CODE).then((a) => { local.setMe(CODE, a); setRestored(true); }).catch(() => {})}>
        {restored ? "Perfil de demo restaurado" : "Maqueta: restaurar el perfil de demo"}
      </button>
    </main>
  );
}

async function saveProfile(host: Host, me: Attendee, s: State) {
  const facts = s.facts.map(({ from: _, ...f }) => f); // de dónde salió cada dato no se enseña a nadie
  const mine = await api.saveMe(CODE, me.id, { name: me.name, photo: me.photo, facts, noFind: !s.find, ...(s.linkedin !== undefined && { shareLinkedin: s.linkedin }), consent: { coincide: true, host: host.id, keep: s.keep, share: s.share, at: new Date().toISOString() } });
  local.setMe(CODE, mine); local.setInside(mine.id); local.setSkipped(CODE, s.skipped);
  sessionStorage.removeItem(KEY); // se sale de la pantalla: la próxima vez empieza de cero
  location.hash = `#/${host.id}`;
}

/* ---------- 2. Borrador ---------- */

/** "Esto es lo que usaremos": todo viene activado; lo que se quita con la X se borra. */
function Draft({ host, me, s, patch, onMore }: { host: Host; me: Attendee; s: State; patch: (p: Partial<State>) => void; onMore: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const cats = (Object.keys(CATEGORIES) as Category[]).filter((c) => s.facts.some((f) => f.category === c));
  const save = () => {
    setSaving(true); setError("");
    saveProfile(host, me, s).catch((e) => { setError(e.message); setSaving(false); });
  };
  return (
    <main className="ob ob-summary pop">
      <h1>Esto es lo que usaremos</h1>
      <p>Lo sacamos de lo que diste al inscribirte en el evento. Quita lo que no quieras: se borra.</p>
      {cats.map((c) => (
        <div key={c}>
          <h2>{CATEGORIES[c].title}</h2>
          {s.facts.filter((f) => f.category === c).map((f) => (
            <div className="ob-fact" key={f.id}>
              <CatIcon cat={f.category} size={20} />
              <div><b>{tag(f)}</b><span>{[f.detail, f.from === "prueba" ? "De tu prueba" : f.from && `De tu ${f.from === "Inscripción" ? "inscripción" : f.from}`].filter(Boolean).join(" · ")}</span></div>
              <button className="del" aria-label={`Quitar ${f.label}`} onClick={() => patch({ facts: s.facts.filter((x) => x.id !== f.id) })}>
                <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
              </button>
            </div>
          ))}
        </div>
      ))}
      {!s.facts.length && <p>Has quitado todo. Cuéntanos algo en el chat.</p>}
      {error && <div className="ob-error" role="alert">{error}</div>}
      <div className="ob-actions">
        {s.facts.length > 0 && <button className="btn" disabled={saving} onClick={save}>{saving ? <span className="spinner" /> : "Vale"}</button>}
        <button className="btn secondary" disabled={saving} onClick={onMore}>Contar algo más</button>
      </div>
    </main>
  );
}

/* ---------- 3. Resumen ---------- */

function Summary({ host, me, s, patch, onReset }: { host: Host; me: Attendee; s: State; patch: (p: Partial<State>) => void; onReset: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  const fresh = added(s);
  const old = s.facts.filter((f) => !fresh.includes(f));
  const toggle = (id: string) => patch({ facts: s.facts.map((f) => (f.id === id ? { ...f, visible: !f.visible } : f)) });
  const remove = (id: string) => patch({ facts: s.facts.filter((f) => f.id !== id) });

  async function save() {
    setSaving(true); setError("");
    try { await saveProfile(host, me, s); } catch (e) { setError((e as Error).message); setSaving(false); }
  }

  return (
    <main className="ob ob-summary pop">
      <h1>{fresh.length ? "Apuntado de nuestra charla" : "Todo listo"}</h1>
      <p>{fresh.length ? "Quita lo que no sea así. Los asistentes solo verán lo que dejes marcado." : "Usaremos lo que diste al inscribirte."}</p>
      <FactTags facts={fresh} onToggle={toggle} onRemove={remove} />
      {old.length > 0 && <>
        <button className="btn plain" aria-expanded={all} onClick={() => setAll(!all)}>{fresh.length ? "+ " : ""}{old.length} datos de tu inscripción · {all ? "Ocultar" : "Ver y editar"}</button>
        {all && <FactTags facts={old} onToggle={toggle} onRemove={remove} />}
      </>}
      {!s.facts.length && <p>No hay nada en tu perfil todavía. Vuelve al chat y cuéntame algo.</p>}
      {error && <div className="ob-error" role="alert">{error}</div>}
      <div className="ob-actions">
        <button className="btn" disabled={saving || !s.facts.length} onClick={save}>{saving ? <span className="spinner" /> : "Guardar y ver con quién coincido"}</button>
        <button className="btn secondary" onClick={() => patch({ step: "chat" })}>Contar algo más</button>
        <button className="btn plain" onClick={onReset}>Reiniciar</button>
      </div>
    </main>
  );
}
