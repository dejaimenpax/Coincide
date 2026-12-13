import { loadLabels, tl, useLabels } from "../lib/labels";
import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import { CATEGORIES, type Category, type Fact } from "../lib/types";
import { CatIcon } from "./ui";

export const tag = (f: Fact) => (f.year ? `${f.label} ${f.year}` : f.label);
/** tag, con la etiqueta traducida: solo para enseñar. */
export const shownTag = (f: Fact) => tag({ ...f, label: tl(f.label) });

/** Los facts en la revisión, como etiquetas por grupo: se toca para ocultar; borrar va aparte. */
export function FactTags({ facts, onToggle, onRemove }: { facts: Fact[]; onToggle: (id: string) => void; onRemove: (id: string) => void }) {
  const [erasing, setErasing] = useState(false);
  useLabels();
  useEffect(() => { loadLabels(facts.map((f) => f.label)); }, [facts]);
  const cats = (Object.keys(CATEGORIES) as Category[]).filter((c) => facts.some((f) => f.category === c));
  if (!facts.length) return null;
  return (
    <div className={`tags ${erasing ? "erasing" : ""}`}>
      {cats.map((c) => (
        <section key={c}>
          <h3><CatIcon cat={c} size={14} /> {CATEGORIES[c].title}</h3>
          <div>
            {facts.filter((f) => f.category === c).map((f) => (
              <button type="button" key={f.id} title={f.detail} aria-pressed={erasing ? undefined : f.visible} aria-label={erasing ? t(`Borrar ${tag(f)}`, `Delete ${shownTag(f)}`) : undefined}
                onClick={() => (erasing ? onRemove(f.id) : onToggle(f.id))}>
                {shownTag(f)}{erasing && " ×"}
              </button>
            ))}
          </div>
        </section>
      ))}
      <p>{erasing ? t("Toca un dato para borrarlo.", "Tap an item to delete it.") : t("Toca un dato para ocultarlo.", "Tap an item to hide it.")} <button type="button" onClick={() => setErasing(!erasing)}>{erasing ? t("Listo", "Done") : t("Borrar datos", "Delete items")}</button></p>
    </div>
  );
}
