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
    tabs: ["Overview", "Guests", "Coincide", "Registration", "Messages", "Insights"],
    shares: "Your name, your photo and that you're coming.",
    message: "Link in the confirmation email",
  },
  eventbrite: {
    id: "eventbrite", name: "Eventbrite",
    tabs: ["Dashboard", "Orders", "Coincide", "Attendees", "Marketing"],
    shares: "Your name, your email and that you have a ticket for this event.",
    message: "Link in the order confirmation",
  },
  meetup: {
    id: "meetup", name: "Meetup",
    tabs: ["Event", "Attendees", "Coincide", "Messages"],
    shares: "Your name and that you're going to this event.",
    message: "Link in the message to attendees",
  },
};
export const HOST_IDS = Object.keys(HOSTS) as HostId[];
export const isHost = (s: string | null | undefined): s is HostId => !!s && s in HOSTS;

// El mismo evento de demo en las tres plataformas.
export const CODE = "nova-claude";
export const TITLE = "Claude Community × Nova Hackathon — Reinventing Networking";
export const COVER = "https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,dpr=2,background=white,quality=75,width=400,height=400/uploads/om/d1e0c386-8918-42c6-8a78-e70ee73f9ddf.png";

export const DESCRIPTION = "Claude Code hackathon at the Nova office in Madrid. Each team picks its approach and shows a prototype on Sunday.";
