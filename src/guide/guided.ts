/** Dentro de la demo guiada (#/guia): en la propia página y en los marcos que abre. */
export const guided = () => {
  try { return /^#\/guia/.test(window.top!.location.hash); } catch { return false; } // dentro de otra web no se puede mirar
};
