const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Maneja la app dentro del marco como lo haría un dedo: busca lo que se ve, baja hasta ello, toca y escribe. */
export class Stage {
  constructor(private frame: HTMLIFrameElement, private touch: (p: { x: number; y: number } | null) => void) {}

  /** Primero el panel de Coincide, si está abierto; después, la página del evento. */
  private docs() {
    const page = this.frame.contentDocument;
    const panel = page?.querySelector<HTMLIFrameElement>(".lu-panel iframe")?.contentDocument;
    return page?.querySelector(".lu-panel") ? [panel] : [page];
  }

  /** Lo que se ve ahora mismo, sin esperar. */
  has(selector: string, text?: RegExp): HTMLElement | undefined {
    if (!this.frame.isConnected) return;
    for (const doc of this.docs()) {
      const el = [...(doc?.querySelectorAll<HTMLElement>(selector) ?? [])]
        .find((e) => e.getClientRects().length && !(e as HTMLButtonElement).disabled && (!text || text.test((e.textContent ?? "").trim())));
      if (el) return el;
    }
  }

  async find(selector: string, text?: RegExp, ms = 8000): Promise<HTMLElement> {
    for (const end = Date.now() + ms; Date.now() < end && this.frame.isConnected; await wait(50)) {
      const el = this.has(selector, text);
      if (el) return el;
    }
    throw new Error(`Not on screen: ${selector} ${text ?? ""}`);
  }

  /** Baja hasta un sitio y espera a que la pantalla se quede quieta. */
  async show(selector: string, { text, smooth = true, block = "start" }: { text?: RegExp; smooth?: boolean; block?: ScrollLogicalPosition } = {}) {
    const el = await this.find(selector, text);
    if (block === "start") el.style.scrollMarginTop = "72px"; // deja aire bajo las cabeceras fijas
    await this.settle(el, smooth, block);
    return el;
  }
  private async settle(el: HTMLElement, smooth: boolean, block: ScrollLogicalPosition) {
    el.scrollIntoView({ behavior: smooth ? "smooth" : "instant", block });
    let last = NaN;
    for (let i = 0, still = 0; i < 40 && still < 3; i++) {
      await wait(40);
      const y = el.getBoundingClientRect().top;
      still = y === last ? still + 1 : 0;
      last = y;
    }
  }

  /** Enseña dónde se toca, sin tocar. */
  async point(selector: string, text?: RegExp) {
    const el = await this.find(selector, text);
    const view = el.ownerDocument.defaultView!;
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > view.innerHeight - 24) await this.settle(el, true, "center");
    const box = el.getBoundingClientRect();
    let x = box.left + box.width / 2, y = box.top + box.height / 2;
    if (view !== this.frame.contentWindow) { const o = view.frameElement!.getBoundingClientRect(); x += o.left; y += o.top; }
    this.touch({ x, y });
    await wait(340);
    return el;
  }
  async tap(selector: string, text?: RegExp) {
    const el = await this.point(selector, text);
    el.click();
    this.touch(null);
    await wait(120);
  }

  async type(selector: string, text: string, ms = 55) {
    const el = (await this.find(selector)) as HTMLInputElement;
    const view = el.ownerDocument.defaultView as Window & typeof globalThis;
    const set = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value")!.set!;
    for (let i = 1; i <= text.length; i++) {
      set.call(el, text.slice(0, i));
      el.dispatchEvent(new view.Event("input", { bubbles: true }));
      await wait(ms);
    }
  }

  /** Abre el micro y va escribiendo la frase mientras se dice en voz alta. */
  async dictate(selector: string, text: string) {
    (window as unknown as { guiaSay?: string }).guiaSay = text;
    await this.tap(selector);
  }
}
