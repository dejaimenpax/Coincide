import { t } from "./i18n.ts";
export type Category = "evento" | "origen" | "vivido" | "viaje" | "hobby" | "estudios" | "trabajo" | "tema" | "busca" | "ofrece" | "otro";

export interface Fact {
  id: string;
  category: Category;
  label: string;
  year?: number | null;
  /** Último año en una empresa; con year, sirve para saber si coincidisteis. null: sigue allí. */
  until?: number | null;
  detail?: string;
  visible: boolean;
  /** Curiosidad que invita a acercarse; la elige Claude en el onboarding. */
  fun?: boolean;
  source?: "usuario" | "claude" | "dataset" | "sintetico";
  /** De dónde salió un dato del borrador: "Inscripción", "LinkedIn", "GitHub" o "prueba". */
  from?: string;
  /** Temas parecidos de la sala que encontró Claude (Berlín ~ Múnich). "{nombre}" se cambia por el de la otra persona. */
  near?: { category: Category; label: string; es: string; en: string }[];
}

export interface Attendee {
  id: string;
  eventCode: string;
  name: string;
  photo: string;
  facts: Fact[];
  seed?: boolean;
  demoMe?: boolean;
  /** Solo en el servidor: lo que rellenó al inscribirse en Luma (perfiles de demo, datos inventados). */
  registration?: Registration;
  /** Solo en el servidor: datos profesionales para el buscador. Nunca se envían al cliente. */
  work?: Record<string, string>;
  /** Código de 4 cifras para confirmar que habéis hablado. Solo lo ve su dueño. */
  pin?: string;
  /** No quiere que le busquen en la sala. */
  noFind?: boolean;
  /** Deja ver su LinkedIn a quien haya confirmado que han hablado. */
  shareLinkedin?: boolean;
  /** Permisos aceptados en el onboarding. Tampoco se envían a otros asistentes. */
  consent?: { coincide: true; host: string; keep: boolean; share?: Record<string, boolean>; at: string };
}

/** Algo en lo que habéis quedado. owner: quién lo hace, desde el punto de vista de quien escribe la nota. */
export interface Step {
  id: string; text: string; owner: "me" | "other" | "both"; due: string; done: boolean;
  /** El mismo paso escrito para la otra persona. Le llega si le toca a ella o a los dos. */
  theirs?: string;
  /** La otra persona lo ha eliminado de su perfil. */
  dropped?: boolean;
  /** Solo en el servidor: la otra persona lo ha dejado para otro día. */
  theirDue?: string;
}
export interface Note { summary: string; topics: string[]; steps: Step[] }
export interface Meeting { eventCode: string; ids: [string, string]; at: string; notes: Record<string, Note>; messages?: { from: string; day: string; text: string }[];
  /** A cada uno, si le ha sido útil. Solo lo ve quien contesta. */
  useful?: Record<string, boolean> }
export interface Talked { id: string; name: string; photo: string; at: string; common: string; note: Note | null;
  /** Pasos que ha apuntado la otra persona y te tocan, ya escritos para ti. */
  received: Step[];
  /** Comparte su LinkedIn contigo. */
  linkedin: boolean;
  /** Mi respuesta a "¿te ha sido útil?"; sin contestar, no viene. */
  useful?: boolean;
  messages: { mine: boolean; day: string; text: string }[] }
export interface Reminder extends Step { personId: string; name: string; photo: string; late: boolean; received: boolean }
export interface PeopleResponse { pin: string; points: number; people: Talked[]; reminders: Reminder[] }

/** Alguien busca a alguien en el evento. "declined" solo lo sabe el servidor. */
export interface Search { /** Ya se han encontrado; falta que hablen y lo confirmen con el código. */ together?: boolean; eventCode: string; from: string; to: string; at: string; status: "pending" | "accepted" | "declined"; messages: FindMsg[] }
interface FindMsg { from: string; at: string; text: string; simulated?: boolean }
/** Una búsqueda vista desde mi lado. */
export interface Finding { person: { id: string; name: string; photo: string }; common: string; sent: boolean; status: "waiting" | "accepted" | "expired"; typing: boolean; together: boolean; messages: (Omit<FindMsg, "from"> & { mine: boolean })[] }

/** Puntos por persona: confirmar con su código, contar de qué hablasteis y cumplir al menos un paso. */
export const POINTS = { meet: 10, note: 5, step: 5 };

export interface EventInfo {
  code: string;
  name: string;
  organizer: string;
  date: string;
  venue: string;
  city?: string;
}

/** Vocabulario de "busco" y "puedo ayudar", para que casen. */
export const GOALS = ["Analítica de datos", "Marketing digital", "Diseño de producto", "Automatizar pruebas", "Liderar equipos", "Selección de personal", "Montar un proyecto", "Marca y contenido", "Finanzas", "Inteligencia artificial"];

export const CATEGORIES: Record<Category, { emoji: string; title: string; verb: string }> = {
  evento: { emoji: "🎟️", title: t("Eventos", "Events"), verb: t("Estuvo en", "Was at") },
  origen: { emoji: "🏡", title: t("Origen", "From"), verb: t("Es de", "Is from") },
  vivido: { emoji: "🌍", title: t("Ha vivido en", "Has lived in"), verb: t("Vivió en", "Lived in") },
  viaje: { emoji: "✈️", title: t("Viajes", "Trips"), verb: t("Viajó a", "Travelled to") },
  hobby: { emoji: "🎯", title: t("Aficiones", "Hobbies"), verb: t("Le gusta", "Likes") },
  estudios: { emoji: "🎓", title: t("Estudios", "Studies"), verb: "" },
  busca: { emoji: "🔎", title: t("Busca ayuda con", "Looking for help with"), verb: t("Busca", "Looking for") },
  ofrece: { emoji: "🤝", title: t("Puede ayudar con", "Can help with"), verb: t("Ayuda con", "Helps with") },
  trabajo: { emoji: "🏢", title: t("Ha trabajado en", "Has worked at"), verb: t("Ha trabajado en", "Has worked at") },
  tema: { emoji: "💬", title: t("Hablaría horas de", "Could talk for hours about"), verb: t("Hablaría horas de", "Could talk for hours about") },
  otro: { emoji: "✨", title: t("Curiosidades", "Fun facts"), verb: "" },
};

/** Lo que ve quien aún no se ha apuntado: recuentos de temas con 3 personas o más. */
export type PreviewKind = "area" | "gusto" | "vivido" | "evento" | "viaje";
export interface Preview { people: number; topics: { key: string; kind: PreviewKind; label: string; n: number }[] }

/** Lo que ve quien organiza. Todo son recuentos: sin nombres ni identificadores. */
export interface Insights {
  people: number; withMatch: number; pairs: number;
  /** Parejas que ya se conocían antes del evento, y gente que no conocía a nadie. */
  known: number; alone: number;
  talks: number; live: number; simulated: number; fresh: number; met: number;
  /** Encuentros entre gente de grupos distintos del mapa. */
  crossed: number;
  noted: number; steps: number; done: number;
  /** Encuentros en los que han contestado los dos, y en cuántos les ha servido a ambos. */
  rated: number; useful: number;
  hours: { at: string; n: number }[];
  /** waiting: de esa gente, quién no ha hablado aún con nadie. */
  topics: { label: string; people: number; waiting: number }[];
  map: { groups: { label: string; n: number; met: number }[]; nodes: { g: number; met: boolean }[]; before: [number, number][]; possible: [number, number][]; now: [number, number][] };
}

export interface Registration {
  submittedAt: string;
  answers: { q: string; a: string }[];
  linkedin?: {
    url: string; headline: string; location: string;
    education: { school: string; city: string; degree: string; from: number; to: number | null }[];
    experience: { title: string; company: string; city: string; from: number; to: number | null }[];
    volunteering: { role: string; org: string; year: number }[];
    languages: string[];
  };
  github?: { url: string; location: string; repos: { name: string; description: string }[] };
}
