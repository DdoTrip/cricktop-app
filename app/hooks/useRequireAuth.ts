import { useContext } from "react";

import { AuthGateContext } from "../providers/AuthGateProvider";

export function useRequireAuth() {
  const context = useContext(AuthGateContext);

  if (!context) {
    throw new Error("useRequireAuth must be used inside AuthGateProvider");
  }

  return context;
}
