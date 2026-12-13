# Coincide

**La gente va a eventos a conocer a alguien y se vuelve a casa sin haber hablado con casi nadie. Coincide le dice a cada asistente con quién tiene algo en común, le ayuda a encontrarlo en la sala y hace que lo que acuerden no se quede en nada.**

> «Hablas un rato con alguien y luego se pierde.»
> Una de las 200 respuestas de la encuesta de networking de Nova

## El problema

El networking falla en tres momentos, y los datos de Nova lo enseñan:

- **Antes:** no sabes quién va ni si encajas. Una persona pide «que hubiera otra persona nueva como yo para no ir sola».
- **Durante:** cuesta acercarse. 63 de 200 se sienten incómodas haciendo networking, y otra lo resume como «un desfile de tarjetas».
- **Después:** el contacto se enfría. De 121 relaciones que empezaron en un evento o una comunidad del sector, 85 llevan más de seis meses sin hablar.

<sub>Fuente: kit de datos de Nova para el hackathon. Son respuestas simuladas a partir de trayectorias reales, así que orientan, pero no demuestran.</sub>

## Qué hace Coincide

**Antes del evento**, al inscribirte, hablas un par de minutos con Claude: dónde has vivido, qué te gusta, en qué buscas ayuda y en qué puedes ayudar. Revisas lo que ha entendido, quitas lo que quieras y ves con quién coincides y por qué: «Coincidisteis en Singularu», «Puede ayudarte con analítica de datos».

**Durante**, avisas a quien quieras conocer. Si acepta, os decís dónde estáis y os encontráis. Si no le apetece, no te enteras. Al terminar, confirmáis que habéis hablado con un código de cuatro cifras. Lo que cuenta es la conversación, no el match.

**Después**, le cuentas a Claude de qué hablasteis. Apunta en qué habéis quedado, quién lo hace y para cuándo, y os lo recuerda a los dos.

Nunca enseñamos el cargo de nadie. Queremos que la conversación empiece por lo que tenéis en común, no por quién es más importante.

| Con quién coincides | Alguien te busca | En qué quedasteis |
|---|---|---|
| ![Lista de asistentes ordenada por lo que tienes en común con cada uno](docs/sala.jpg) | ![Aviso a pantalla completa: Clara te está buscando](docs/te-buscan.jpg) | ![Perfil con puntos, código y recordatorios](docs/perfil.jpg) |

## Por qué ahora, con IA

La IA está llenando los buzones de mensajes: en la encuesta, 91 de 200 ya reciben a menudo mensajes que parecen escritos por una máquina. Coincide la usa para lo contrario, para que dos personas hablen cara a cara.

Un formulario no saca que hiciste un Erasmus en Bolonia o que escalas los domingos. Una charla sí. Claude escucha, pregunta lo que falta y convierte lo que cuentas en motivos para saludar a alguien. También te propone cómo empezar y, al acabar, ordena lo que habéis acordado.

## Quién paga

**Quien organiza el evento.** Para los asistentes es gratis: la mitad de los encuestados (100 de 200) no pagaría por una herramienta así. Quien organiza se lleva:

- **Pruebas de que su evento funciona:** cuánta gente ha conocido a alguien, en cuántos encuentros les sirvió a los dos y un resumen listo para patrocinadores.
- **Una sala que se mueve sola:** el mapa de grupos y cuánta gente falta por hablar con alguien.
- **Posibles asistentes para invitar:** perfiles que encajan con su evento, elegidos por su sector y los eventos a los que han ido.

Funciona dentro de la página del evento, así que nadie tiene que descargar otra app.

![Panel de quien organiza, con los resultados y el mapa de la sala](docs/organizador.jpg)

> **In English:** people go to events to meet someone and leave having talked to almost nobody. Coincide shows each attendee who they have something in common with and why, helps them find each other in the room, and reminds both what they agreed on. Claude turns a short chat into reasons to say hi, and into next steps afterwards. Organizers pay; attendees don't. The app runs in English by default.

Prototipo del hackathon Claude Community × Nova, *Reinventing Networking in the AI Era* (Madrid, 11-13 de diciembre de 2026).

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

## Dónde está Claude en el código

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
- Los perfiles recomendados para invitar son inventados. Con gente real, solo saldría quien haya aceptado recibir invitaciones; ese permiso aún no está hecho.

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
