import { HostLogo } from "./HostLogo";
import { useEffect, useState } from "react";
import { api, local } from "../api";
import { TalkChat, type TalkMsg } from "../components/TalkChat";
import { Completeness } from "../components/Completeness";
import { FactRow, tag } from "../components/FactRow";
import { CatIcon, Logo, Switch } from "../components/ui";
import { ALL, hello, offFacets, SHARE, type Share } from "../lib/share";
import { joinList, saveVisit, visitFacts } from "../lib/visit";
import { CATEGORIES, type Attendee, type Category, type Fact } from "../lib/types";
import { CODE, type Host } from "./hosts";
import { Frame } from "./shared";

interface State { step: "permiso" | "borrador" | "chat" | "resumen"; keep: boolean; find: boolean; share: Share; msgs: TalkMsg[]; facts: Fact[]; skipped: string[] }

// Se conserva al cambiar de vista en la maqueta, hasta guardar o empezar de nuevo.
const KEY = "coincide:onboarding";
const EMPTY: State = { step: "permiso", keep: false, find: true, share: ALL, msgs: [], facts: [], skipped: [] };
const saved = (): State => {
  try {
    const s: State = { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
    return { ...s, msgs: s.msgs.map((m) => ({ ...m, fresh: false })) };
  } catch { return EMPTY; }
};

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

  if (loadError) return <Frame host={host} view="onboarding"><main className="ob"><p>Your registration couldn't be loaded. Reload the page.</p></main></Frame>;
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
      msgs: [{ role: "assistant", fresh: true, content: facts.length ? hi.replace(/^(Hi, [^.]+\.)/, `$1 I already have what you tapped: ${joinList(facts.map((f) => f.label))}.`).replace("Tell me a bit about yourself", "Tell me something else") : hi }],
      facts, skipped: off,
    });
  };

  return (
    <Frame host={host} view="onboarding">
      {s.step === "permiso" && <Consent host={host} me={me} s={s} patch={patch} onAccept={start} />}
      {s.step === "borrador" && <Draft host={host} me={me} s={s} patch={patch} onMore={chat} />}
      {s.step === "chat" && (
        <TalkChat msgs={s.msgs} setMsgs={(f) => setS((x) => ({ ...x, msgs: f(x.msgs) }))} canFinish={s.facts.length > 0} endLabel="See my profile"
          ask={(history) => api.onboard(CODE, { name: me.name, history, facts: s.facts, skipped: s.skipped, off: offFacets(s.share) })} canSkip
          onReply={(r) => {
            const had = new Set(s.facts.map((f) => f.id));
            patch({ facts: r.facts, skipped: r.skipped });
            return r.facts.filter((f) => !had.has(f.id)).map(tag);
          }}
          left={<span className="brand" style={{ fontSize: 17 }}><Logo size={26} /> Coincide</span>}
          top={<Completeness id="onboarding" facts={s.facts} skipped={s.skipped} />}
          right={<button onClick={() => setS(EMPTY)}>Restart</button>}
          onFinish={() => patch({ step: "resumen" })} />
      )}
      {s.step === "resumen" && <Summary host={host} me={me} s={s} patch={patch} onReset={() => setS(EMPTY)} />}
    </Frame>
  );
}

/* ---------- 1. Permiso ---------- */

function Consent({ host, me, s, patch, onAccept }: { host: Host; me: Attendee; s: State; patch: (p: Partial<State>) => void; onAccept: () => Promise<void> }) {
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const any = SHARE.some((g) => s.share[g.k]);
  return (
    <main className="ob ob-consent pop">
      <div className="ob-link" aria-hidden><HostLogo id={host.id} /><i /><Logo size={46} /></div>
      <h1>{me.name.split(" ")[0]}, you decide what you share</h1>
      <p>Coincide shows you who you have something in common with at this event. Whatever you turn off, we won't ask about and nobody will see.</p>

      <div className="ob-perms">
        <section>
          <CatIcon cat="evento" size={22} />
          <div><h2>Your registration on {host.name}</h2><p>{host.shares} Others always see your name and photo, so they can find you in the room.</p></div>
          <small>Always</small>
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
          <div><h2>Let people find you in the room</h2><p>People who have something in common with you can ping you to meet. They only know where you are if you accept and tell them.</p></div>
          <Switch on={s.find} onChange={(find) => patch({ find })} label="Let people find you in the room" />
        </section>
        <section className={s.keep ? "" : "off"}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 11a8 8 0 0 1 14-5l2 2M20 4v4h-4M20 13a8 8 0 0 1-14 5l-2-2M4 20v-4h4" /></svg>
          <div><h2>Save it in Coincide</h2><p>For your next events, without having to repeat it. It's optional.</p></div>
          <Switch on={s.keep} onChange={(keep) => patch({ keep })} label="Save my profile in Coincide" />
        </section>
      </div>
      <p className="ob-small">{any ? "At the end you review each thing before anyone sees it, and you can hide it later from your profile." : "Turn on at least one thing so we can look for matches."}</p>

      <button className="btn" disabled={!any || busy} onClick={() => { setBusy(true); onAccept().finally(() => setBusy(false)); }}>{busy ? <><span className="spinner" /> Reading your registration…</> : "Allow and start"}</button>
      <a className="btn plain" href={`#/${host.id}`}>Not now</a>
      <p className="ob-small">You're going to talk to an AI: Claude, by Anthropic, reads your answers to build your profile. If you use the microphone, your browser turns the audio into text and Coincide doesn't keep the recording. Nobody in the room sees anything until you approve it at the end.</p>
      <button className="ob-restore" disabled={restored} onClick={() => api.restoreDemoMe(CODE).then((a) => { local.setMe(CODE, a); setRestored(true); }).catch(() => {})}>
        {restored ? "Demo profile restored" : "Mockup: restore the demo profile"}
      </button>
    </main>
  );
}

async function saveProfile(host: Host, me: Attendee, s: State) {
  const facts = s.facts.map(({ from: _, ...f }) => f); // de dónde salió cada dato no se enseña a nadie
  const mine = await api.saveMe(CODE, me.id, { name: me.name, photo: me.photo, facts, noFind: !s.find, consent: { coincide: true, host: host.id, keep: s.keep, share: s.share, at: new Date().toISOString() } });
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
      <h1>This is what we'll use</h1>
      <p>It comes from what you gave when you registered for the event. Remove whatever you don't want: it gets deleted.</p>
      {cats.map((c) => (
        <div key={c}>
          <h2>{CATEGORIES[c].title}</h2>
          {s.facts.filter((f) => f.category === c).map((f) => (
            <div className="ob-fact" key={f.id}>
              <CatIcon cat={f.category} size={20} />
              <div><b>{tag(f)}</b><span>{[f.detail, f.from === "prueba" ? "From your preview" : f.from && `From your ${f.from === "Inscripción" || f.from === "Registration" ? "registration" : f.from}`].filter(Boolean).join(" · ")}</span></div>
              <button className="del" aria-label={`Remove ${f.label}`} onClick={() => patch({ facts: s.facts.filter((x) => x.id !== f.id) })}>
                <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
              </button>
            </div>
          ))}
        </div>
      ))}
      {!s.facts.length && <p>You've removed everything. Tell us something in the chat.</p>}
      {error && <div className="ob-error" role="alert">{error}</div>}
      <div className="ob-actions">
        {s.facts.length > 0 && <button className="btn" disabled={saving} onClick={save}>{saving ? <span className="spinner" /> : "OK"}</button>}
        <button className="btn secondary" disabled={saving} onClick={onMore}>Tell more</button>
      </div>
    </main>
  );
}

/* ---------- 3. Resumen ---------- */

function Summary({ host, me, s, patch, onReset }: { host: Host; me: Attendee; s: State; patch: (p: Partial<State>) => void; onReset: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fun = s.facts.filter((f) => f.fun);
  const rest = s.facts.filter((f) => !f.fun);
  const toggle = (id: string) => patch({ facts: s.facts.map((f) => (f.id === id ? { ...f, visible: !f.visible } : f)) });
  const remove = (id: string) => patch({ facts: s.facts.filter((f) => f.id !== id) });

  async function save() {
    setSaving(true); setError("");
    try { await saveProfile(host, me, s); } catch (e) { setError((e as Error).message); setSaving(false); }
  }

  const row = (f: Fact) => <FactRow key={f.id} f={f} onToggle={() => toggle(f.id)} onRemove={() => remove(f.id)} />;

  return (
    <main className="ob ob-summary pop">
      <h1>This is what I understood about you</h1>
      <p>Turn off or delete what you don't want to show. Attendees will only see what you leave on.</p>
      <Completeness id="onboarding" facts={s.facts} skipped={s.skipped} />
      {fun.length > 0 && <><h2>{fun.length === 1 ? "Your fun fact" : "Your fun facts"}</h2><div className="ob-fun">{fun.map(row)}</div></>}
      {rest.length > 0 && <><h2>{fun.length ? "And also" : "Your profile"}</h2><div>{rest.map(row)}</div></>}
      {!s.facts.length && <p>There's nothing in your profile yet. Go back to the chat and tell me something.</p>}
      {error && <div className="ob-error" role="alert">{error}</div>}
      <div className="ob-actions">
        <button className="btn" disabled={saving || !s.facts.length} onClick={save}>{saving ? <span className="spinner" /> : "Save and see who I have in common with"}</button>
        <button className="btn secondary" onClick={() => patch({ step: "chat" })}>Tell more</button>
        <button className="btn plain" onClick={onReset}>Restart</button>
      </div>
    </main>
  );
}
