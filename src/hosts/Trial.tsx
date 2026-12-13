import { useEffect, useState } from "react";
import { api, local } from "../api";
import { t } from "../lib/i18n";
import { Avatar } from "../components/ui";
import { CODE } from "./hosts";
import { By } from "./shared";

/** Sin apuntarse: Luma ya da tus datos, así que enseña pocas personas y por qué. */
export function TrialBlock({ error, onJoin }: { error: boolean; onJoin: () => void }) {
  const [mine, setMine] = useState<Awaited<ReturnType<typeof api.before>> | null>(null);
  useEffect(() => {
    api.before(CODE, local.getAs()).then(setMine).catch(() => {});
  }, []);
  if (error) return null;
  return (
    <section className="lu-card">
      <div className="lu-card-head lu-between"><span>{t("Quién más va", "Who else is going")}</span><By /></div>
      <div className="lu-card-body lu-trial">
        {mine && mine.people.length > 0 && (
          <>
            <h3>{t(`De las ${mine.room} personas que van, empieza por estas ${mine.people.length}`, `Of the ${mine.room} people going, start with these ${mine.people.length}`)}</h3>
            <div className="lu-matches">
              {mine.people.map((p) => (
                <button key={p.id} onClick={onJoin}>
                  <Avatar src={p.photo} name={p.name} size={44} />
                  <span><b>{p.name}</b>{p.reasons.map((r) => <small key={r}>{r}</small>)}</span>
                </button>
              ))}
            </div>
            {mine.known.length > 0 && <p>{t(`También va ${new Intl.ListFormat("es").format(mine.known)}, de tus contactos.`, `${new Intl.ListFormat("en").format(mine.known)} from your contacts ${mine.known.length > 1 ? "are" : "is"} going too.`)}</p>}
          </>
        )}
        <button className="lu-btn" onClick={onJoin}>{t("Inscribirme", "Register")}</button>
      </div>
    </section>
  );
}
