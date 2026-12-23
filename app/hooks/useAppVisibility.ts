import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { telemetry } from "../services/telemetry";

/**
 * Hook UX-only para observar la visibilidad de la app.
 * - Detecta transiciones foreground / background
 * - Dispara eventos de telemetry deterministas
 * - No expone estado
 * - No ejecuta acciones
 */
export function useAppVisibility() {
  const lastAppState = useRef<AppStateStatus | null>(null);

  useEffect(() => {
    // Estado inicial al montar el hook
    lastAppState.current = AppState.currentState;

    const handleAppStateChange = (nextState: AppStateStatus) => {
      const prevState = lastAppState.current;

      if (prevState === nextState) {
        return;
      }

      // Foreground
      if (
        (prevState === "background" || prevState === "inactive") &&
        nextState === "active"
      ) {
        telemetry.track("app_foregrounded");
      }

      // Background
      if (
        prevState === "active" &&
        (nextState === "background" || nextState === "inactive")
      ) {
        telemetry.track("app_backgrounded");
      }

      lastAppState.current = nextState;
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );

    return () => {
      subscription.remove();
    };
  }, []);
}
