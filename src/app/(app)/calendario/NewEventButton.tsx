"use client";

import { useState } from "react";
import { Button } from "../ui";
import type { EventKind } from "@/lib/events";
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
  kinds?: EventKind[];
}) {
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  return (
    <>
      <Button variant="primary" size="sm" className="min-h-9" onClick={() => setRange({ from: day, to: day })}>
        {props.kinds?.length === 1 && props.kinds[0] === "injury" ? "+ Lesión" : "+ Evento"}
      </Button>
      <EventDialog {...props} range={range} onClose={() => setRange(null)} onSaved={() => setRange(null)} />
    </>
  );
}
