import { View, Pressable, Alert, Image } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";

import { useTheme } from "../../hooks/useTheme";
import { Input } from "../../components/Input";
import { Button } from "../../components/Button";
import { Title, Body, Caption } from "../../components/typography/Typography";

import { LEGAL_LINKS } from "../../constants/legalLinks";
import { spacing, componentSize, opacity } from "../../theme/tokens";
import { supabase } from "../../lib/supabase";
import { ensureProfileExists } from "../../services/profile";
import { signInWithApple } from "../../services/appleAuth";

WebBrowser.maybeCompleteAuthSession();

async function reactivateProfileIfNeeded() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[login] getUser error:", userError.message);
    return;
  }

  if (!user) return;

  await ensureProfileExists();

  const { error } = await supabase
    .from("profiles")
    .update({
      is_deactivated: false,
      deactivated_at: null,
    })
    .eq("id", user.id);

  if (error) {
    console.error("[login] reactivate profile error:", error.message);
  }
}

export default function LoginScreen() {
  const { colors, mode } = useTheme();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const canContinue =
    email.trim().length > 0 && password.trim().length > 0 && !loading;

  const goToApp = async () => {
    await reactivateProfileIfNeeded();
    router.replace("/(tabs)" as never);
  };

  const continueAsGuest = () => {
    router.replace("/(tabs)" as never);
  };

  const openLegalLink = async (url: string) => {
    await WebBrowser.openBrowserAsync(url);
  };

  const handleEmailLogin = async () => {
    try {
      if (loading) return;

      setLoading(true);

      const normalizedEmail = email.trim().toLowerCase();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        Alert.alert("Login failed", error.message);
        return;
      }

      if (data.session) {
        await goToApp();
      }
    } catch (error) {
      console.error("[login] email login error:", error);
      Alert.alert("Login error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      if (loading) return;

      setLoading(true);

      const redirectTo = Linking.createURL("auth/callback");

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (error) {
        Alert.alert("OAuth error", error.message);
        return;
      }

      if (data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(
          data.url,
          redirectTo,
        );

        if (result.type === "success" && result.url) {
          const hash = result.url.split("#")[1];

          if (!hash) {
            Alert.alert("Login error", "Could not complete Google login.");
            return;
          }

          const params = new URLSearchParams(hash);
          const accessToken = params.get("access_token");
          const refreshToken = params.get("refresh_token");

          if (!accessToken || !refreshToken) {
            Alert.alert("Login error", "Could not read Google session.");
            return;
          }

          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            Alert.alert("Session error", sessionError.message);
            return;
          }

          await goToApp();
        }
      }
    } catch (error) {
      console.error("[login] google login error:", error);
      Alert.alert("Login error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    try {
      if (loading) return;

      setLoading(true);

      const result = await signInWithApple();

      if (result.ok) {
        await goToApp();
        return;
      }

      if (result.reason === "cancelled") {
        return;
      }

      Alert.alert("Apple login error", result.message);
    } catch (error) {
      console.error("[login] apple login error:", error);
      Alert.alert("Login error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
        paddingHorizontal: spacing.lg,
      }}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            alignItems: "center",
            marginBottom: spacing.xl * 1.1,
          }}
        >
          <Image
            source={
              mode === "dark"
                ? require("../../assets/logo/ct-logo-white.png")
                : require("../../assets/logo/ct-logo-black.png")
            }
            style={{
              width: 135,
              height: 135,
              resizeMode: "contain",
            }}
          />
        </View>

        <Title align="center">Log in to your account</Title>

        <Body
          secondary
          align="center"
          style={{ marginTop: spacing.xs, marginBottom: spacing.xl }}
        >
          Enter your email and password to log in
        </Body>

        <Input
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          height={componentSize.inputHeight}
        />

        <View style={{ height: spacing.md }} />

        <Input
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          height={componentSize.inputHeight}
        />

        <View style={{ height: spacing.xl }} />

        <Button
          label={loading ? "Loading..." : "Continue"}
          variant="primary"
          disabled={!canContinue}
          height={componentSize.buttonHeight}
          onPress={handleEmailLogin}
        />

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginVertical: spacing.xl,
          }}
        >
          <View
            style={{
              flex: 1,
              height: 0.5,
              backgroundColor: colors.border.subtle,
              opacity: opacity.muted,
            }}
          />

          <Caption style={{ marginHorizontal: spacing.sm, opacity: 0.6 }}>
            or
          </Caption>

          <View
            style={{
              flex: 1,
              height: 0.5,
              backgroundColor: colors.border.subtle,
              opacity: 0.6,
            }}
          />
        </View>

        <Button
          label="Continue with Google"
          variant="oauth"
          height={componentSize.buttonHeight}
          disabled={loading}
          icon={require("../../assets/icons/google-icon.png")}
          onPress={handleGoogleLogin}
        />

        <View style={{ height: spacing.md }} />

        <Button
          label="Continue with Apple"
          variant="oauth"
          height={componentSize.buttonHeight}
          disabled={loading}
          icon={
            mode === "dark"
              ? require("../../assets/icons/apple-icon-white.png")
              : require("../../assets/icons/apple-icon-black.png")
          }
          onPress={handleAppleLogin}
        />

        <View style={{ height: spacing.xl }} />

        <Button
          label="Create account"
          variant="secondary"
          height={componentSize.buttonHeight}
          disabled={loading}
          onPress={() => router.push("/auth/sign-in")}
        />

        <Pressable
          onPress={continueAsGuest}
          disabled={loading}
          style={{
            minHeight: 40,
            alignItems: "center",
            justifyContent: "center",
            marginTop: spacing.sm,
          }}
        >
          <Caption
            align="center"
            style={{
              color: colors.text.secondary,
              fontWeight: "600",
              textDecorationLine: "underline",
              opacity: loading ? opacity.disabled : 1,
            }}
          >
            Continue as guest
          </Caption>
        </Pressable>
      </View>

      <View
        style={{
          paddingBottom: spacing.xl,
          alignItems: "center",
        }}
      >
        <View
          style={{
            alignItems: "center",
          }}
        >
          <Caption
            align="center"
            style={{
              opacity: opacity.muted,
            }}
          >
            By clicking continue, you agree to our
          </Caption>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              marginTop: spacing.xs,
            }}
          >
            <Pressable
              onPress={() => {
                void openLegalLink(LEGAL_LINKS.terms);
              }}
            >
              <Caption
                style={{
                  color: colors.brand.primary,
                  opacity: 1,
                }}
              >
                Terms of Service
              </Caption>
            </Pressable>

            <Caption
              style={{
                marginHorizontal: spacing.xs,
                opacity: opacity.muted,
              }}
            >
              and
            </Caption>

            <Pressable
              onPress={() => {
                void openLegalLink(LEGAL_LINKS.privacy);
              }}
            >
              <Caption
                style={{
                  color: colors.brand.primary,
                  opacity: 1,
                }}
              >
                Privacy Policy
              </Caption>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
