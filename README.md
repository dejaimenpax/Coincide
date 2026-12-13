# Coincide

**Lo que tenéis en común, antes de saludar.**

Coincide le dice a cada asistente de un evento con quién tiene algo en común y por qué, le ayuda a encontrarlo en la sala y le recuerda en qué quedaron. Va dentro de la página del evento (Luma, Eventbrite o Meetup) y nunca enseña el cargo de nadie.

Prototipo del hackathon Claude Community × Nova, *Reinventing Networking in the AI Era* (Madrid, 11-13 de diciembre de 2026).

> **In English:** Coincide shows each event attendee who they have something in common with and why, helps them find each other in the room, and reminds them what they agreed on. It lives inside the event page and never shows job titles. The app runs in English by default, with a switch to Spanish.

| La sala | Alguien te busca | Después de hablar |
|---|---|---|
| ![Lista de asistentes ordenada por lo que tienes en común con cada uno](docs/sala.jpg) | ![Aviso a pantalla completa: Clara te está buscando](docs/te-buscan.jpg) | ![Perfil con puntos, código y recordatorios](docs/perfil.jpg) |

## Arrancar

Hace falta Node 20.19 o 22.12 en adelante.

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Los datos de demo ya vienen cargados y no hace falta ninguna clave.

Para que las charlas las lleve Claude, copia `.env.example` a `.env` y pon tu `ANTHROPIC_API_KEY`. Sin clave, la app usa reglas simples.

## Verlo en tres minutos

1. **[Luma](http://localhost:5173/#/luma)**, como Pablo. Inscríbete, revisa lo que Coincide sabe de ti y mira con quién coincides.
2. **[Escenarios](http://localhost:5173/#/demo)**. Cada uno deja la demo preparada en un momento del evento: antes de apuntarse, en la sala o al día siguiente. «Encontraros con dos móviles» usa dos navegadores: uno es Sergio y el otro, Clara.
3. **[Panel de quien organiza](http://localhost:5173/#/luma/organizador)**. El mapa de la sala, quién falta por conocer a alguien y qué queda después.

Para empezar de cero, pulsa «Reiniciar demo» en la página de Luma.

## Cómo funciona

1. **Cuentas algo de ti.** Charlas con Claude por texto o voz. Saca datos concretos (dónde has vivido, qué te gusta, en qué puedes ayudar) y tú decides cuáles se ven.
2. **Ves con quién coincides.** Primero van quienes se pueden ayudar entre sí y lo que comparte poca gente. Cada coincidencia lleva su motivo.
3. **Os encontráis.** Avisas a esa persona. Si acepta, os decís dónde estáis. Si no, no te enteras.
4. **Confirmáis que habéis hablado.** Cada uno tiene un código de cuatro cifras. Meter el de la otra persona suma puntos a los dos.
5. **No se queda en nada.** Le cuentas a Claude de qué hablasteis, apunta en qué habéis quedado y os lo recuerda a los dos el día que toca.

Quien organiza lo activa con un botón. De su sala ve recuentos, nunca quién ha hablado con quién:

![Panel de quien organiza, con el mapa de la sala](docs/organizador.jpg)

## Qué hace Claude

| Momento | Qué hace | Código |
|---|---|---|
| Crear y editar el perfil | Lleva la charla y la convierte en datos | `server/onboard.ts` |
| Inscripción | Saca datos del formulario y de LinkedIn y GitHub (simulados) | `server/registration.ts` |
| «¿A quién quiero conocer?» | Busca en la sala y explica cada propuesta | `server/ask.ts` |
| Antes de saludar | Propone una frase para romper el hielo | `server/claude.ts` |
| Después de hablar | Escribe la nota, los próximos pasos y el primer mensaje | `server/debrief.ts` |
| Quien organiza | Elige candidatos según la descripción del evento y los ajusta por chat | `server/scout.ts` |

Las respuestas llegan con un esquema fijo (salidas estructuradas con Zod). Las coincidencias no las decide Claude: salen de reglas en `src/lib/match.ts`, así que siempre se puede explicar el porqué.

## Privacidad

- El cargo no se enseña nunca, ni en pantalla ni en la API.
- Nadie ve nada de ti hasta que lo revisas y lo aceptas. Cada dato se puede ocultar o borrar.
- Antes de apuntarse solo hay recuentos, y ningún tema con menos de tres personas.
- Quien organiza no ve quién ha hablado con quién, ni las notas.

## Qué es real y qué es de demo

- **Real:** el cálculo de coincidencias, las charlas con Claude, las búsquedas, los códigos, los mensajes y los recordatorios.
- **De demo:** las páginas de Luma, Eventbrite y Meetup son maquetas sin conexión con ellas. Los asistentes salen del kit de datos de Nova, con algunos datos inventados. Los de demo contestan solos, y unos 30 encuentros del panel son simulados. Las dos cosas se avisan en pantalla.
- **Falta para usarlo con gente real:** inicio de sesión, porque la API aún no comprueba quién pregunta; una base de datos en lugar de un archivo JSON; y avisos al móvil.

## Por dentro

React 19 y Vite, Express 5, TypeScript estricto, Zod y el SDK de Anthropic.

```
src/hosts/        Páginas de Luma, Eventbrite y Meetup, alta por chat y panel de quien organiza
src/screens/      Coincide por dentro: sala, perfil, búsqueda, notas y mensajes
src/components/   Piezas compartidas
src/lib/          Coincidencias, tipos e idiomas
server/           API, llamadas a Claude y datos de demo
brand/            Marca y logos
```

Cada plataforma pinta a su manera la misma respuesta, `GET /api/events/:code/matches/:id`. Para añadir otra basta con una entrada en `src/hosts/hosts.ts`, su página y su ruta.

```bash
npm run typecheck
npm test
npm run build
```

Si vas a tocar el código, empieza por [AGENTS.md](AGENTS.md).
