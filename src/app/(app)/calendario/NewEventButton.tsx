"use client";

import { useState } from "react";
import { Button } from "../ui";
import EventDialog, { type EventTemplate } from "./EventDialog";

export default function NewEventButton({
  day,
  ...props
}: {
  /** fecha propuesta (YYYY-MM-DD) */
  day: string;
  athletes: { id: string; full_name: string }[];
  groups?: { id: string; name: string }[];
  templates?: EventTemplate[];
  defaultAthleteId?: string;
}) {
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  return (
    <>
      <Button variant="primary" size="sm" className="min-h-9" onClick={() => setRange({ from: day, to: day })}>
        + Evento
      </Button>
      <EventDialog {...props} range={range} onClose={() => setRange(null)} onSaved={() => setRange(null)} />
    </>
  );
}
