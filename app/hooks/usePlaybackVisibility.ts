import { useEffect, useMemo, useRef } from "react";

import { useAppForeground } from "./useAppForeground";
import { telemetry } from "../services/telemetry";

/**
 * UX hook
 * Deriva si el vídeo DEBE reproducirse
 * según foco de pantalla + visibilidad de la app
 *
 * NO controla el player directamente
 * NO introduce timers
 * NO introduce lógica de negocio
 */
export function usePlaybackVisibility(isScreenFocused: boolean) {
  /**
   * Señal lectora de foreground / background
   */
  const { isForeground } = useAppForeground();

  /**
   * Estado derivado único de UX
   */
  const shouldPlay = useMemo(() => {
    return isScreenFocused && isForeground;
  }, [isScreenFocused, isForeground]);

  /**
   * Ref para evitar duplicar telemetry
   */
  const previousValueRef = useRef<boolean | null>(null);

  /**
   * Telemetry UX
   * Solo cuando cambia el estado derivado
   */
  useEffect(() => {
    if (previousValueRef.current === shouldPlay) return;

    previousValueRef.current = shouldPlay;

    telemetry.track(
      shouldPlay
        ? "playback_resumed_due_to_visibility"
        : "playback_paused_due_to_visibility",
    );
  }, [shouldPlay]);

  return {
    shouldPlay,
  };
}
