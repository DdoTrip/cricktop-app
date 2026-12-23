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

export default function SignInScreen() {
  const { colors, mode } = useTheme();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const canContinue =
    email.trim().length > 0 &&
    password.length >= 8 &&
    confirmPassword.length >= 8 &&
    password === confirmPassword &&
    !loading;

  const goToApp = async () => {
    await ensureProfileExists();
    router.replace("/(tabs)" as never);
  };

  const continueAsGuest = () => {
    router.replace("/(tabs)" as never);
  };

  const openLegalLink = async (url: string) => {
    await WebBrowser.openBrowserAsync(url);
  };

  const handleEmailRegister = async () => {
    try {
      if (loading) return;

      setLoading(true);

      const normalizedEmail = email.trim().toLowerCase();

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
      });

      if (error) {
        console.error("[register] error:", error.message);
        Alert.alert("Registration error", error.message);
        return;
      }

      if (!data.session) {
        Alert.alert(
          "Check your email",
          "We sent you a confirmation link. Please verify your account.",
        );
        router.replace("/auth/login");
        return;
      }

      await goToApp();
    } catch (err: unknown) {
      console.error("[register] unexpected error:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    try {
      if (loading) return;

      setLoading(true);

      const redirectTo = Linking.createURL("auth/callback");

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (error) {
        console.error("[register] OAuth error:", error.message);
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
            console.error("[register] setSession error:", sessionError.message);
            Alert.alert("Session error", sessionError.message);
            return;
          }

          await goToApp();
        }
      }
    } catch (err: unknown) {
      console.error("[register] unexpected OAuth error:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignUp = async () => {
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
      console.error("[register] apple login error:", error);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background.main,
        paddingHorizontal: spacing.md,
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
            marginBottom: spacing.xl * 1.2,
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

        <Title align="center">Create your account</Title>

        <Body
          secondary
          align="center"
          style={{ marginTop: spacing.xs, marginBottom: spacing.xl }}
        >
          Enter your email to sign up
        </Body>

        <Input
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          height={componentSize.inputHeight}
        />

        <View style={{ height: spacing.md }} />

        <Input
          placeholder="Password (min 8 characters)"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          height={componentSize.inputHeight}
        />

        <View style={{ height: spacing.md }} />

        <Input
          placeholder="Confirm password"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          height={componentSize.inputHeight}
        />

        <View style={{ height: spacing.xl }} />

        <Button
          label={loading ? "Creating account..." : "Create account"}
          variant="primary"
          disabled={!canContinue}
          height={componentSize.buttonHeight}
          onPress={handleEmailRegister}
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
              height: 0.6,
              backgroundColor: colors.border.subtle,
              opacity: 0.6,
            }}
          />

          <Caption
            style={{ marginHorizontal: spacing.sm, opacity: opacity.muted }}
          >
            or
          </Caption>

          <View
            style={{
              flex: 1,
              height: 0.6,
              backgroundColor: colors.border.subtle,
              opacity: 0.6,
            }}
          />
        </View>

        <Button
          label="Continue with Google"
          variant="oauth"
          disabled={loading}
          height={componentSize.buttonHeight}
          icon={require("../../assets/icons/google-icon.png")}
          onPress={handleGoogleSignUp}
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
          onPress={handleAppleSignUp}
        />

        <View style={{ height: spacing.xl }} />

        <View
          style={{
            alignItems: "center",
          }}
        >
          <Pressable onPress={() => router.push("/auth/login")}>
            <Caption style={{ opacity: opacity.muted }}>
              Already have an account? Log in
            </Caption>
          </Pressable>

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
            style={{
              textAlign: "center",
              opacity: opacity.muted,
            }}
          >
            By clicking, you agree to our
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
