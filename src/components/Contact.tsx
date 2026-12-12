import { useEffect, useState } from "react";
import { api } from "../api";
import { today } from "../lib/day";
import type { PeopleResponse, Talked } from "../lib/types";

const WAIT = 2; // días sin respuesta antes de ofrecer LinkedIn
const daysSince = (d: string) => Math.round((Date.parse(today()) - Date.parse(d)) / 864e5);

/** Seguir la conversación dentro de Coincide; LinkedIn solo si pasan los días sin respuesta. */
export function Contact({ code, meId, p, onChange, onLater, start }: { code: string; meId: string; p: Talked; onChange: (r: PeopleResponse) => void; onLater?: () => void; start?: boolean }) {
    const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "draft" | "send">("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const first = p.name.split(" ")[0];
  const last = p.messages.at(-1);
  // Mis mensajes seguidos sin respuesta: primero se recuerda aquí y solo después se cambia de canal.
  const unanswered = p.messages.length - 1 - p.messages.map((m) => m.mine).lastIndexOf(false);
  const waiting = !!last?.mine;
  const silent = waiting && daysSince(last.day) >= WAIT;
  const remind = silent && unanswered === 1;
  const change = silent && unanswered > 1;

  const fail = (e: Error) => { setError(e.message); setBusy(""); };
  const draft = () => {
    setBusy("draft"); setError("");
    api.followUp(code, meId, p.id).then((r) => { setText(r.text); setBusy(""); }).catch(fail);
  };
  const post = (message: string) => {
    setBusy("send"); setError("");
    api.sendChat(code, meId, p.id, message).then((r) => { setText(""); setBusy(""); onChange(r); }).catch(fail);
  };
  const send = (e: React.FormEvent) => { e.preventDefault(); post(text); };

  // Primer mensaje: Claude deja un borrador para editar.
  useEffect(() => { if (start && !p.messages.length) draft(); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="chat">
      {p.messages.map((m, i) => <p key={i} className={m.mine ? "mine" : ""}>{m.text}</p>)}
      <form onSubmit={send}>
        <textarea className="note-text" rows={p.messages.length ? 2 : 5} maxLength={1000} aria-label={`Mensaje para ${first}`} placeholder={busy === "draft" ? "Claude está escribiendo un borrador…" : `Escribe a ${first}`} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={!!busy || !text.trim()}>{busy === "send" ? "Enviando…" : "Enviar por Coincide"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {waiting && !silent && <p className="row-sub">Enviado. Si en {WAIT} días no responde, te ofrezco {unanswered === 1 ? "recordárselo" : "LinkedIn"}.</p>}
      {remind && <>
        <p className="row-sub">{first} no ha respondido. Un recordatorio suele funcionar.</p>
        <button className="btn secondary" disabled={!!busy} onClick={() => post(`${first}, te lo recuerdo por si se te pasó: ¿te apetece que sigamos la charla?`)}>Enviar recordatorio</button>
      </>}
      {change && (p.linkedin ? <>
        <p className="row-sub">{first} tampoco ha respondido al recordatorio. Puedes probar por LinkedIn con tu primer mensaje.</p>
        <a className="btn secondary" style={{ textDecoration: "none" }} href="https://www.linkedin.com/messaging/" target="_blank" rel="noreferrer"
          onClick={() => navigator.clipboard.writeText(p.messages[p.messages.length - unanswered].text).then(() => setCopied(true)).catch(() => {})}>{copied ? "Copiado" : "Copiar y abrir LinkedIn"}</a>
      </> : <p className="row-sub">{first} no ha respondido y no comparte su LinkedIn.</p>)}
      {waiting && onLater && <p className="chat-mock">
        Maqueta: <button onClick={() => api.demoReply(code, meId, p.id).then(onChange).catch(fail)}>responde {first}</button>
        {!silent && <> · <button onClick={onLater}>pasan {WAIT} días</button></>}
      </p>}
    </div>
  );
}

/** Cerrar el círculo: un toque, a cada uno por separado. */
export function Useful({ code, meId, p, onChange }: { code: string; meId: string; p: Talked; onChange: (r: PeopleResponse) => void }) {
  const [error, setError] = useState("");
  const answer = (yes: boolean) => api.useful(code, meId, p.id, yes).then(onChange).catch((e) => setError(e.message));
  return (
    <div className="useful">
      <span>¿Te ha sido útil?</span>
      <button aria-pressed={p.useful === true} onClick={() => answer(true)}>Sí</button>
      <button aria-pressed={p.useful === false} onClick={() => answer(false)}>No mucho</button>
      <small>Solo lo ves tú; quien organiza recibe el recuento.</small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
