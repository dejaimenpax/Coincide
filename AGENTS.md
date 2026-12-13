# AGENTS.md: Coincide

Guía para quien toque este repo, sea agente o persona. El detalle de cada función está en el `README.md`.

## Qué es

Web app para eventos presenciales. Cada asistente ve con quién coincide y por qué, lo busca en la sala, confirma con un código que han hablado y apunta en qué han quedado. Se vende a quien organiza y va dentro de plataformas de eventos: Luma, Eventbrite y Meetup son maquetas, ninguna está conectada de verdad.

Stack: React 19 + Vite, Express 5 con `tsx`, TypeScript estricto, Zod y `@anthropic-ai/sdk`. Los datos van en un archivo JSON.

## Comandos

```bash
npm install
npm run dev                             # API en :8787 y web en :5173
npx tsc --noEmit                        # tipos
npm run build                           # compila la web en dist/
npx tsx --test server/scout.test.ts     # los únicos tests que hay
npm run seed                            # regenera seed.json; necesita ../kit_hackathon_networking
```

- `.env` es opcional (ver `.env.example`). Sin `ANTHROPIC_API_KEY` casi todo funciona con reglas simples.
- Volver a los datos de demo: `POST /api/reset-demo`. Borra lo hecho en local.

## Dónde está cada cosa

```
src/
  main.tsx         Rutas por hash: #/demo · #/e/:code/… · #/{luma|eventbrite|meetup}[/onboarding|/organizador|/ver/…]
  api.ts           Llamadas a la API y lo que se recuerda en el navegador (`local`)
  hosts/           Las tres maquetas, el consentimiento, el onboarding por chat y el panel de quien organiza
  screens/         Coincide por dentro: sala, perfil, buscar a alguien, contar la charla, mensajes, escenarios
  components/      Piezas compartidas (TalkChat es el chat por texto o voz)
  lib/             Lógica sin interfaz: match.ts (coincidencias), types.ts, i18n.ts, labels.ts, complete.ts
  styles.css       Estilos de Coincide y temas por plataforma; luma.css y hosts/hosts.css, los de las maquetas
server/
  index.ts         Arranque, base de datos, publicView y rutas generales
  claude.ts        Cliente de Claude. Los prompts están junto a su función: onboard.ts, ask.ts, debrief.ts, findReply.ts…
  people.ts        Encuentros, código, notas, pasos y mensajes
  find.ts          Buscar a alguien en la sala
  scenes.ts        Escenarios para enseñar la demo
  insights.ts      Recuentos para quien organiza
  data/            seed.json (demo, generado), labels-en.json (traducciones); db.json es local y no se sube
scripts/           Generan los datos de demo
```

El servidor importa de `src/lib`. Lo que use de ahí tiene que funcionar sin navegador, y sus imports van con extensión `.ts` (los de solo tipos, no hace falta).

## Reglas

1. **Nunca se enseña el cargo de nadie**, ni en pantalla, ni en la API, ni en lo que escribe Claude. Dónde ha trabajado alguien sí puede salir, como algo en común.
2. `work`, `consent`, `pin`, `registration` y `shareLinkedin` no se mandan a otros asistentes. Todo asistente que salga de la API pasa por `publicView`, que también quita los facts ocultos.
3. Nada del perfil se comparte hasta que la persona lo revisa y lo acepta.
4. Un "ahora no" nunca se le cuenta a quien buscaba.
5. Quien organiza solo ve recuentos, sin nombres. Lo simulado se marca como simulado en pantalla.
6. **La app está en inglés y en español**, con inglés por defecto. Todo texto visible va con `t("español", "English")`. Frases cortas y de tú.
7. Los facts se guardan tal como se escribieron y se comparan así. Para enseñarlos en inglés, usa `tl()` de `src/lib/labels.ts`.
8. Los prompts y los comentarios del código van en español. `sys()` de `server/i18n.ts` le pide a Claude que conteste en el idioma de la persona.
9. Si añades algo con Claude, pon también una versión con reglas, o un error claro en pantalla.
10. No subas `.env`, `node_modules` ni `server/data/db.json`. El repositorio es público.

## Datos de demo

- Evento `nova-claude`, con 43 personas. Las de demo son `demo-sergio`, `demo-pablo` y `demo-irene`. La maqueta de Luma entra como Pablo; los escenarios, como Sergio.
- Para cambiarlos: edita `scripts/nova_facts.py` o `scripts/build_seed.py`, sube `seedVersion` y ejecuta `npm run seed`. El servidor regenera `db.json` al arrancar.
- `server/data/labels-en.json` se rellena solo con el servidor en marcha. Revisa sus cambios antes de subirlos.
- La demo guiada (`#/guia`) está en la rama `demo-guiada`, todavía no en main.

## Antes de terminar un cambio

1. `npx tsc --noEmit` y `npm run build` sin errores.
2. Prueba en el navegador lo que has tocado, en tamaño móvil y en los dos idiomas.
3. Si has tocado la API, comprueba que no devuelve ningún campo de la regla 2.

## Límites conocidos

No hay inicio de sesión: la API se fía del id que recibe, así que notas y códigos no están protegidos. `db.json` se reescribe entero en cada cambio y no admite varios procesos. Sirve para la demo, no para gente real.
