"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { syncWearables } from "./cuenta/wearable-actions";

/** Trae los datos del reloj al abrir la app (el servidor lo hace como mucho cada 3 horas). */
export default function AutoSync() {
  const router = useRouter();
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    syncWearables(true)
      .then((r) => r.message && router.refresh())
      .catch(() => {});
  }, [router]);
  return null;
}
