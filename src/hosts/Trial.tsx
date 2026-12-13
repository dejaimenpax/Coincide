import { useEffect, useState } from "react";
import { api, local } from "../api";
import { Avatar } from "../components/ui";
import type { Category } from "../lib/types";
import { CODE } from "./hosts";
import { By } from "./shared";

// Copiado de la versión de Sergio.
const GROUP: Record<Category, (l: string) => string> = {
  evento: (l) => `went to ${l}`, origen: (l) => `are from ${l}`, vivido: (l) => `have lived in ${l}`, viaje: (l) => `have traveled to ${l}`,
  hobby: (l) => `share a hobby: ${l.toLowerCase()}`, estudios: (l) => `studied at ${l}`, otro: (l) => `share ${l}`, trabajo: (l) => `have worked at ${l}`, tema: (l) => `talk about ${l}`,
};

/** Sin apuntarse: Luma ya da tus datos, así que la cifra sale sola. Sin nombres ni fotos. */
export function TrialBlock({ error, onJoin }: { error: boolean; onJoin: () => void }) {
  const [room, setRoom] = useState<{ count: number; groups: { category: Category; label: string; n: number }[] } | null>(null);
  const [mine, setMine] = useState<Awaited<ReturnType<typeof api.before>> | null>(null);
  useEffect(() => {
    api.room(CODE).then(setRoom).catch(() => {});
    api.before(CODE, local.getAs()).then(setMine).catch(() => {});
  }, []);
  if (error) return null;
  return (
    <section className="lu-card">
      <div className="lu-card-head lu-between"><span>Who else is going</span><By /></div>
      <div className="lu-card-body lu-trial">
        {room && room.groups.length > 0 && (
          <>
            <h3>{room.count} people in the room already use Coincide</h3>
            <ul className="lu-groups">{room.groups.map((g) => <li key={g.category + g.label}><b>{g.n}</b> {GROUP[g.category](g.label)}</li>)}</ul>
          </>
        )}
        {mine && mine.total > 0 && (
          <>
            <h3>{mine.total === 1 ? "1 person you may know is going" : `${mine.total} people you may know are going`}</h3>
            <div className="lu-matches">
              {mine.people.map((p) => (
                <button key={p.id} onClick={onJoin}>
                  <Avatar src={p.photo} name={p.name} size={44} />
                  <span><b>{p.name}</b><small>{[p.contact && "Is one of your contacts and is going too", p.text].filter(Boolean).join(". ")}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
        <button className="lu-btn" onClick={onJoin}>Inscribirme</button>
      </div>
    </section>
  );
}
