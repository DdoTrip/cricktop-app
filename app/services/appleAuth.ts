import * as AppleAuthentication from "expo-apple-authentication";

import { supabase } from "../lib/supabase";
import { ensureProfileExists } from "./profile";

export type AppleAuthResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      reason:
        | "unavailable"
        | "cancelled"
        | "missing_token"
        | "supabase_error"
        | "unknown";
      message: string;
    };

function getAppleFullName(
  fullName: AppleAuthentication.AppleAuthenticationFullName | null,
): string | null {
  const parts = [
    fullName?.givenName,
    fullName?.middleName,
    fullName?.familyName,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  if (parts.length === 0) {
    return null;
  }

  return parts.join(" ");
}

export async function signInWithApple(): Promise<AppleAuthResult> {
  try {
    const isAvailable = await AppleAuthentication.isAvailableAsync();

    if (!isAvailable) {
      return {
        ok: false,
        reason: "unavailable",
        message:
          "Sign in with Apple is only available on supported Apple devices.",
      };
    }

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      return {
        ok: false,
        reason: "missing_token",
        message: "Apple did not return a valid identity token.",
      };
    }

    const { error: signInError } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: credential.identityToken,
    });

    if (signInError) {
      return {
        ok: false,
        reason: "supabase_error",
        message: signInError.message,
      };
    }

    const fullName = getAppleFullName(credential.fullName);

    if (credential.email || fullName) {
      const { error: updateUserError } = await supabase.auth.updateUser({
        data: {
          email: credential.email ?? undefined,
          full_name: fullName ?? undefined,
          provider: "apple",
        },
      });

      if (updateUserError) {
        console.error(
          "[appleAuth] updateUser metadata error:",
          updateUserError.message,
        );
      }
    }

    await ensureProfileExists();

    return {
      ok: true,
    };
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ERR_REQUEST_CANCELED"
    ) {
      return {
        ok: false,
        reason: "cancelled",
        message: "Apple sign in was cancelled.",
      };
    }

    console.error("[appleAuth] signInWithApple error:", error);

    return {
      ok: false,
      reason: "unknown",
      message: "Something went wrong with Apple sign in.",
    };
  }
}
