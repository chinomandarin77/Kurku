import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** window.location.origin sin romper la hidratación ("" en el servidor). */
export const useOrigin = () => useSyncExternalStore(noop, () => window.location.origin, () => "");
