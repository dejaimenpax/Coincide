import { useState } from "react";
import { CATEGORIES, type Category, type Fact } from "../lib/types";
import { CatIcon } from "./ui";

export const tag = (f: Fact) => (f.year ? `${f.label} ${f.year}` : f.label);

/** Los facts en la revisión, como etiquetas por grupo: se toca para ocultar; borrar va aparte. */
export function FactTags({ facts, onToggle, onRemove }: { facts: Fact[]; onToggle: (id: string) => void; onRemove: (id: string) => void }) {
  const [erasing, setErasing] = useState(false);
  const cats = (Object.keys(CATEGORIES) as Category[]).filter((c) => facts.some((f) => f.category === c));
  if (!facts.length) return null;
  return (
    <div className={`tags ${erasing ? "erasing" : ""}`}>
      {cats.map((c) => (
        <section key={c}>
          <h3><CatIcon cat={c} size={14} /> {CATEGORIES[c].title}</h3>
          <div>
            {facts.filter((f) => f.category === c).map((f) => (
              <button type="button" key={f.id} title={f.detail} aria-pressed={erasing ? undefined : f.visible} aria-label={erasing ? `Borrar ${tag(f)}` : undefined}
                onClick={() => (erasing ? onRemove(f.id) : onToggle(f.id))}>
                {tag(f)}{erasing && " ×"}
              </button>
            ))}
          </div>
        </section>
      ))}
      <p>{erasing ? "Toca un dato para borrarlo." : "Toca un dato para ocultarlo."} <button type="button" onClick={() => setErasing(!erasing)}>{erasing ? "Listo" : "Borrar datos"}</button></p>
    </div>
  );
}
