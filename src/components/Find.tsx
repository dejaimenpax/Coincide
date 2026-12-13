import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Finding } from "../lib/types";
import { Avatar } from "./ui";

/** Mis búsquedas, al día: quién me busca, a quién busco y quién ha aceptado. */
export function useFind(code: string, meId?: string) {
  const [list, setList] = useState<Finding[]>([]);
  const load = useCallback(() => { if (meId) api.find(code, meId).then(setList).catch(() => {}); }, [code, meId]);
  useEffect(() => { load(); const t = setInterval(load, 2000); return () => clearInterval(t); }, [load]);
  return [list, setList] as const;
}

/** Lo que se cuenta de una búsqueda en una línea. Null si no hay nada que avisar. */
export function findLine(f: Finding): { title: string; sub: string } | null {
  const name = f.person.name.split(" ")[0];
  if (f.status === "waiting") return f.sent ? { title: `Waiting for ${name}`, sub: "We've let them know you're looking for them" } : { title: `${name} is looking for you`, sub: f.common };
  if (f.status === "expired") return null;
  if (f.together) return { title: `You're with ${name}`, sub: "When you're done, tap \"We've talked\"" };
  const last = f.messages.filter((m) => !m.mine).at(-1);
  return { title: `You and ${name} are looking for each other`, sub: last?.text ?? "Tell them where you are" };
}

/** Avisos de búsqueda en la sala. Primero, quien te busca a ti. */
export function FindNotices({ code, list }: { code: string; list: Finding[] }) {
  const rows = [...list].sort((a, b) => Number(a.sent) - Number(b.sent)).flatMap((f) => { const l = findLine(f); return l ? [{ f, ...l }] : []; });
  if (!rows.length) return null;
  return (
    <div className="find-notices" aria-live="polite">
      {rows.map(({ f, title, sub }) => (
        <a key={f.person.id} href={`#/e/${code}/buscar/${f.person.id}`} className={!f.sent && f.status === "waiting" ? "new" : ""}>
          <Avatar src={f.person.photo} name={f.person.name} size={44} />
          <span><b>{title}</b><small>{sub}</small></span>
          <em>View</em>
        </a>
      ))}
    </div>
  );
}
