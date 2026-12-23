import { useEffect, useState } from "react";
import { AppState, AppStateStatus } from "react-native";

/**
 * Hook lector de foreground / background
 *
 * - SOLO lectura de estado
 * - NO registra telemetry
 * - No interfiere con useAppVisibility
 * - Uso exclusivo para UX derivada
 */
export function useAppForeground() {
  const [isForeground, setIsForeground] = useState(
    AppState.currentState === "active",
  );

  useEffect(() => {
    const handleChange = (nextState: AppStateStatus) => {
      setIsForeground(nextState === "active");
    };

    const subscription = AppState.addEventListener("change", handleChange);

    return () => {
      subscription.remove();
    };
  }, []);

  return {
    isForeground,
  };
}
