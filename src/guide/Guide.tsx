import { useCallback, useEffect, useRef, useState } from "react";
import "./guide.css";
import { api, local } from "../api";
import { CODE } from "../hosts/hosts";
import { lang } from "../lib/i18n";
import { getPlugin, setPlugin } from "../lib/plugin";
import { enterScene } from "../lib/scene";
import { SECTIONS } from "./script";
import { Stage } from "./stage";

const PHONE = [390, 844], DESKTOP = [1280, 800];
const small = () => window.innerWidth <= 600;
/** Deja sitio para el título y la barra: a los lados del móvil, o encima y debajo de la ventana de ordenador. */
const scale = (size: number[], pair: boolean) => {
  const [w, h] = size, wide = size === DESKTOP;
  return small() ? 1 : Math.min(1.15, (window.innerHeight - (wide ? 176 : pair ? 88 : 40)) / h, (window.innerWidth - (wide ? 96 : 420)) / (pair ? 2 * w : w));
};

/** Demo que se lleva sola: las pantallas se usan como la app; flecha, espacio o mando hacen el paso siguiente (en un móvil, cada toque). */
export function Guide() {
  const [at, setAt] = useState({ section: 0, beat: 0 }); // beat: pasos ya hechos de la sección
  const [, resized] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [touch, setTouch] = useState<Record<number, { x: number; y: number } | null>>({});
  const [pair, setPair] = useState("");
  const [desktop, setDesktop] = useState(false);
  const screens = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const stage = useRef<[Stage, Stage] | null>(null);
  const run = useRef({ busy: false, at: { section: 0, beat: 0 }, n: 0 });

  const work = useCallback(async (job: () => Promise<unknown>) => {
    if (run.current.busy) return;
    run.current.busy = true; setBusy(true); setError("");
    Object.assign(window, { guiaManual: false }); // lo que viene lo hace la demo
    try { await job(); } catch (e) { console.error(e); setError("That step didn't run. Press R to restart this section."); }
    setTouch({});
    run.current.busy = false; setBusy(false);
  }, []);
  const move = (next: { section: number; beat: number }) => { run.current.at = next; setAt(next); };

  /** Prepara la sección en un marco escondido y la cambia por la que se ve cuando ya está lista. */
  const open = useCallback(async (i: number, forward = false) => {
    const s = SECTIONS[i];
    if (!(forward && s.keep)) {
      const { me } = await enterScene(CODE, s.scene);
      // En la primera sección aún no se ha inscrito: lo hace quien lleva la demo, con «Register».
      if (i === 0) localStorage.removeItem("coincide:luma-inscrito"); else local.setInside(me.id);
      Object.assign(window, { guiaJoined: false });
      setPlugin("luma", { ...getPlugin("luma"), active: true, block: true });
    }
    Object.assign(window, { guiaVoice: false }); // la voz de verdad vale hasta cambiar de sección
    // El otro móvil necesita saber quién es antes de cargar.
    if (s.pair) Object.assign(window, { guiaOther: (await api.event(CODE)).attendees.find((a) => a.id === s.pair!.id) });
    const old = screens.flatMap((x) => [...x.current!.querySelectorAll("iframe")]);
    const add = (n: number, query: string, hash: string) => {
      const frame = document.createElement("iframe");
      frame.title = s.title; frame.tabIndex = -1;
      frame.src = `/?guia=${++run.current.n}&paso=${i}${query}#/luma${hash}`;
      const [w, h] = s.desktop ? DESKTOP : PHONE;
      if (!small()) Object.assign(frame.style, { width: `${w}px`, height: `${h}px` }); // ya con su tamaño mientras se prepara
      screens[n].current!.append(frame);
      return { frame, stage: new Stage(frame, (p) => setTouch((t) => ({ ...t, [n]: p }))) };
    };
    const mine = add(0, "", s.to), other = s.pair ? add(1, `&as=${s.pair.id}`, "") : null;
    const frames = [mine.frame, ...(other ? [other.frame] : [])];
    try {
      await Promise.all([mine.stage.find(s.ready, undefined, 12000), other?.stage.find(s.pair!.ready, undefined, 12000)]);
      // Llegando con la flecha y con `enter`: empieza arriba de la página y baja sola hasta su sitio.
      if (!(forward && s.enter)) await s.prep?.(mine.stage);
    } catch (e) { frames.forEach((f) => f.remove()); throw e; }
    frames.forEach((f) => f.classList.add("on"));
    stage.current = [mine.stage, other?.stage ?? mine.stage];
    setPair(s.pair?.name ?? ""); setDesktop(!!s.desktop);
    move({ section: i, beat: 0 });
    await new Promise((ok) => setTimeout(ok, 260));
    old.forEach((f) => f.remove());
    if (forward && s.enter) await s.enter(mine.stage);
    if (forward && s.auto) { await s.beats[0](...stage.current); move({ section: i, beat: 1 }); }
  }, []);

  const next = useCallback(() => {
    // La flecha sigue siempre el guion, aunque se haya tocado una pantalla (para darle el foco, por ejemplo).
    return work(async () => {
    const { section, beat } = run.current.at, s = SECTIONS[section];
    if (!stage.current) return open(section);
    if (beat < s.beats.length) {
      const r = await s.beats[beat](...stage.current);
      if (r === "next" && section < SECTIONS.length - 1) await open(section + 1, true);
      else if (r !== false) move({ section, beat: beat + 1 });
    }
    else if (section < SECTIONS.length - 1) { await s.leave?.(...stage.current).catch(() => {}); setTouch({}); await open(section + 1, true); }
    });
  }, [work, open]);
  const go = useCallback((i: number) => work(() => open(Math.max(0, Math.min(SECTIONS.length - 1, i)))), [work, open]);
  /** Al principio de esta sección; si ya se está ahí, a la anterior. */
  const back = useCallback(() => go(run.current.at.section - (run.current.at.beat ? 0 : 1)), [go]);

  const started = useRef(false);
  useEffect(() => {
    // Se enseña en inglés sin cambiar el idioma elegido; si la página ya estaba en español, se vuelve a cargar.
    if (lang() !== "en") { location.reload(); return; }
    if (started.current) return;
    started.current = true;
    go(0);
  }, [go]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const to = ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key) ? next
        : ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key) ? back
        : e.key.toLowerCase() === "r" ? () => go(run.current.at.section)
        : /^[1-8]$/.test(e.key) ? () => go(Number(e.key) - 1) : null;
      if (!to) return;
      e.preventDefault();
      if (!e.repeat) to();
    };
    const size = () => resized((n) => n + 1);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", size);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("resize", size); };
  }, [next, back, go]);

  const exit = () => work(async () => { await enterScene(CODE, "mio"); location.hash = "/demo"; location.reload(); });

  const size = desktop ? DESKTOP : PHONE, [W, H] = size, k = scale(size, !!pair);
  const total = SECTIONS.length, done = at.section === total - 1 && at.beat === SECTIONS[total - 1].beats.length;
  return (
    <main className={`guide ${desktop ? "wide" : ""}`} onClick={small() ? next : undefined} aria-busy={busy}>
      <div className="guide-side">
        <p>{at.section + 1} / {total}</p>
        <h1>{SECTIONS[at.section].title}</h1>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className={`guide-phones ${pair ? "two" : ""}`}>
        {["Sergio", pair].map((name, n) => (
          <figure key={n} aria-hidden={n === 1 && !pair}>
            <figcaption>{name}</figcaption>
            <div className="guide-phone" style={small() ? undefined : { width: W * k, height: H * k }}>
              <div ref={screens[n]} className="guide-screen" style={small() ? undefined : { width: W, height: H, transform: `scale(${k})` }}>
                {touch[n] && <i className="guide-touch" style={{ left: touch[n].x, top: touch[n].y }} />}
              </div>
            </div>
          </figure>
        ))}
      </div>
      <div className="guide-bar" onClick={(e) => e.stopPropagation()}>
        <nav aria-label="Sections">
          {SECTIONS.map((s, i) => (
            <button key={s.title} title={s.title} aria-label={s.title} aria-current={i === at.section || undefined} onClick={(e) => { e.currentTarget.blur(); go(i); }}>
              <u style={{ width: `${i < at.section ? 100 : i > at.section ? 0 : ((at.beat + 1) / (s.beats.length + 1)) * 100}%` }} />
            </button>
          ))}
        </nav>
        {done && <div className="guide-end"><button onClick={() => go(0)}>Start again</button><button onClick={exit}>Exit</button></div>}
      </div>
    </main>
  );
}
