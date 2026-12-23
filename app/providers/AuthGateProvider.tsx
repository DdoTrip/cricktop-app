import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSegments } from "expo-router";

import {
  AuthRequiredReason,
  AuthRequiredSheet,
} from "../components/auth/AuthRequiredSheet";
import { supabase } from "../lib/supabase";

type AuthGateContextValue = {
  openAuthGate: (reason?: AuthRequiredReason) => void;
  closeAuthGate: () => void;
  requireAuth: (reason?: AuthRequiredReason) => Promise<boolean>;
};

type AuthGateProviderProps = {
  children: ReactNode;
};

export const AuthGateContext = createContext<AuthGateContextValue | null>(null);

export function AuthGateProvider({ children }: AuthGateProviderProps) {
  const router = useRouter();
  const segments = useSegments();

  const [visible, setVisible] = useState(false);
  const [reason, setReason] = useState<AuthRequiredReason>("default");

  const hasShownWelcomeRef = useRef(false);
  const welcomeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const closeAuthGate = useCallback(() => {
    setVisible(false);
  }, []);

  const openAuthGate = useCallback(
    (nextReason: AuthRequiredReason = "default") => {
      setReason(nextReason);
      setVisible(true);
    },
    [],
  );

  const requireAuth = useCallback(
    async (nextReason: AuthRequiredReason = "default") => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        return true;
      }

      openAuthGate(nextReason);
      return false;
    },
    [openAuthGate],
  );

  const handleLogin = useCallback(() => {
    closeAuthGate();
    router.push("/auth/login" as never);
  }, [closeAuthGate, router]);

  const handleCreateAccount = useCallback(() => {
    closeAuthGate();
    router.push("/auth/sign-in" as never);
  }, [closeAuthGate, router]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        closeAuthGate();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [closeAuthGate]);

  useEffect(() => {
    const rootSegment = segments[0];
    const isTabsRoute = rootSegment === "(tabs)";

    if (!isTabsRoute) {
      return;
    }

    if (hasShownWelcomeRef.current) {
      return;
    }

    let cancelled = false;

    async function maybeShowWelcome() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (cancelled || session || hasShownWelcomeRef.current) {
        return;
      }

      welcomeTimerRef.current = setTimeout(() => {
        if (cancelled || hasShownWelcomeRef.current) {
          return;
        }

        hasShownWelcomeRef.current = true;
        openAuthGate("welcome");
      }, 900);
    }

    void maybeShowWelcome();

    return () => {
      cancelled = true;

      if (welcomeTimerRef.current) {
        clearTimeout(welcomeTimerRef.current);
        welcomeTimerRef.current = null;
      }
    };
  }, [openAuthGate, segments]);

  const value = useMemo<AuthGateContextValue>(
    () => ({
      openAuthGate,
      closeAuthGate,
      requireAuth,
    }),
    [closeAuthGate, openAuthGate, requireAuth],
  );

  return (
    <AuthGateContext.Provider value={value}>
      {children}

      <AuthRequiredSheet
        visible={visible}
        reason={reason}
        onClose={closeAuthGate}
        onLogin={handleLogin}
        onCreateAccount={handleCreateAccount}
      />
    </AuthGateContext.Provider>
  );
}
