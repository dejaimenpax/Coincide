import { t } from "../lib/i18n";
// Cada plataforma pone su página y su estilo; los datos salen siempre de la misma API de Coincide.
export type HostId = "luma" | "eventbrite" | "meetup";
export interface Host {
  id: HostId;
  name: string;
  tabs: string[]; // pestañas del panel del organizador
  shares: string; // qué recibe Coincide de la plataforma
  message: string; // dónde va el enlace de Coincide
}

export const HOSTS: Record<HostId, Host> = {
  luma: {
    id: "luma", name: "Luma",
    tabs: [t("Resumen", "Overview"), t("Invitados", "Guests"), "Coincide", t("Inscripción", "Registration"), t("Mensajes", "Messages"), t("Estadísticas", "Insights")],
    shares: t("Tu nombre, tu foto y que vienes.", "Your name, your photo and that you're coming."),
    message: t("Enlace en el correo de confirmación", "Link in the confirmation email"),
  },
  eventbrite: {
    id: "eventbrite", name: "Eventbrite",
    tabs: [t("Panel", "Dashboard"), t("Pedidos", "Orders"), "Coincide", t("Asistentes", "Attendees"), "Marketing"],
    shares: t("Tu nombre, tu correo y que tienes entrada para este evento.", "Your name, your email and that you have a ticket for this event."),
    message: t("Enlace en la confirmación del pedido", "Link in the order confirmation"),
  },
  meetup: {
    id: "meetup", name: "Meetup",
    tabs: [t("Evento", "Event"), t("Asistentes", "Attendees"), "Coincide", t("Mensajes", "Messages")],
    shares: t("Tu nombre y que vas a este evento.", "Your name and that you're going to this event."),
    message: t("Enlace en el mensaje a los asistentes", "Link in the message to attendees"),
  },
};
export const HOST_IDS = Object.keys(HOSTS) as HostId[];
export const isHost = (s: string | null | undefined): s is HostId => !!s && s in HOSTS;

// El mismo evento de demo en las tres plataformas.
export const CODE = "nova-claude";
export const TITLE = "Claude Community × Nova Hackathon — Reinventing Networking";
export const COVER = "https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,dpr=2,background=white,quality=75,width=400,height=400/uploads/om/d1e0c386-8918-42c6-8a78-e70ee73f9ddf.png";

export const DESCRIPTION = t("Hackathon de Claude Code en la oficina de Nova en Madrid. Cada equipo elige su enfoque y enseña un prototipo el domingo.", "Claude Code hackathon at the Nova office in Madrid. Each team picks its approach and demos a prototype on Sunday.");
