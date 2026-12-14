// Planes de Kurku. Precios y límites son provisorios: se ajustan acá cuando
// estén definidos (y la pasarela de pago usará estos mismos códigos).

export const PLANS = {
  prueba: { label: "Prueba", athleteLimit: null as number | null },
  gratis: { label: "Gratis (cortesía)", athleteLimit: null as number | null },
  basico: { label: "Básico", athleteLimit: 15 as number | null },
  pro: { label: "Pro", athleteLimit: 40 as number | null },
  club: { label: "Club", athleteLimit: null as number | null },
} as const;
export type PlanCode = keyof typeof PLANS;

export const STATUSES = {
  trial: { label: "En prueba", tone: "info" },
  active: { label: "Activo", tone: "ok" },
  past_due: { label: "Pago pendiente", tone: "warn" },
  paused: { label: "Pausado", tone: "neutral" },
  canceled: { label: "Cancelado", tone: "bad" },
} as const;
export type StatusCode = keyof typeof STATUSES;

export const isPlan = (v: string): v is PlanCode => v in PLANS;
export const isStatus = (v: string): v is StatusCode => v in STATUSES;
