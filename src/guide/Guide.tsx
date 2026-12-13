import { useCallback, useEffect, useRef, useState } from "react";
import "./guide.css";
import { local } from "../api";
import { CODE } from "../hosts/hosts";
import { lang } from "../lib/i18n";
import { getPlugin, setPlugin } from "../lib/plugin";
import { enterScene } from "../lib/scene";
import { SECTIONS } from "./script";
import { Stage } from "./stage";

const W = 390, H = 844;
const small = () => window.innerWidth <= 600;
const scale = () => (small() ? 1 : Math.min(1.15, (window.innerHeight - 40) / H));

/** Demo que se lleva sola: cada clic (o flecha, espacio, mando) hace el paso siguiente sobre la app de verdad. */
export function Guide() {
  const [at, setAt] = useState({ section: 0, beat: 0 }); // beat: pasos ya hechos de la sección
  const [k, setK] = useState(scale);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const run = useRef({ busy: false, at: { section: 0, beat: 0 }, n: 0 });

  const work = useCallback(async (job: () => Promise<unknown>) => {
    if (run.current.busy) return;
    run.current.busy = true; setBusy(true); setError("");
    try { await job(); } catch (e) { console.error(e); setError("That step didn't run. Press R to restart this section."); }
    setTouch(null);
    run.current.busy = false; setBusy(false);
  }, []);
  const move = (next: { section: number; beat: number }) => { run.current.at = next; setAt(next); };

  /** Prepara la sección en un marco escondido y la cambia por la que se ve cuando ya está lista. */
  const open = useCallback(async (i: number, forward = false) => {
    const s = SECTIONS[i], box = screen.current!;
    if (!(forward && s.keep)) {
      const { me } = await enterScene(CODE, s.scene);
      local.setInside(me.id);
      setPlugin("luma", { ...getPlugin("luma"), active: true, block: true });
    }
    const old = [...box.querySelectorAll("iframe")];
    const frame = document.createElement("iframe");
    frame.title = s.title; frame.tabIndex = -1;
    frame.src = `/?guia=${++run.current.n}#/luma${s.to}`;
    box.append(frame);
    const next = new Stage(frame, setTouch);
    try { await next.find(s.ready, undefined, 12000); await s.prep?.(next); }
    catch (e) { frame.remove(); throw e; }
    frame.classList.add("on");
    stage.current = next;
    move({ section: i, beat: 0 });
    await new Promise((ok) => setTimeout(ok, 260));
    old.forEach((f) => f.remove());
  }, []);

  const next = useCallback(() => work(async () => {
    const { section, beat } = run.current.at, s = SECTIONS[section];
    if (!stage.current) return open(section);
    if (beat < s.beats.length) { await s.beats[beat](stage.current); move({ section, beat: beat + 1 }); }
    else if (section < SECTIONS.length - 1) { await s.leave?.(stage.current).catch(() => {}); setTouch(null); await open(section + 1, true); }
  }), [work, open]);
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
    const size = () => setK(scale());
    window.addEventListener("keydown", key);
    window.addEventListener("resize", size);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("resize", size); };
  }, [next, back, go]);

  const exit = () => work(async () => { await enterScene(CODE, "mio"); location.hash = "/demo"; location.reload(); });

  const total = SECTIONS.length, done = at.section === total - 1 && at.beat === SECTIONS[total - 1].beats.length;
  return (
    <main className="guide" onClick={next} aria-busy={busy}>
      <div className="guide-side">
        <p>{at.section + 1} / {total}</p>
        <h1>{SECTIONS[at.section].title}</h1>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="guide-phone" style={small() ? undefined : { width: W * k, height: H * k }}>
        <div ref={screen} className="guide-screen" style={small() ? undefined : { width: W, height: H, transform: `scale(${k})` }}>
          {touch && <i className="guide-touch" style={{ left: touch.x, top: touch.y }} />}
        </div>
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
