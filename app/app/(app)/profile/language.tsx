import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

type LanguageCode = "en-GB" | "es" | "ur" | "fr" | "en-US";

type LanguageOption = {
  code: LanguageCode;
  label: string;
};

type UserPreferenceRow = {
  user_id: string;
  language_code: string | null;
  updated_at: string | null;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

const DEFAULT_LANGUAGE: LanguageCode = "en-GB";

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: "en-GB",
    label: "English (UK)",
  },
  {
    code: "es",
    label: "Español",
  },
  {
    code: "ur",
    label: "Urdu",
  },
  {
    code: "fr",
    label: "French",
  },
  {
    code: "en-US",
    label: "English (US)",
  },
];

function isSupportedLanguageCode(value: string | null): value is LanguageCode {
  if (!value) return false;

  return LANGUAGE_OPTIONS.some((option) => option.code === value);
}

export default function ProfileLanguageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const [userId, setUserId] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] =
    useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [savedLanguage, setSavedLanguage] =
    useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [isDropdownOpen, setIsDropdownOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = selectedLanguage !== savedLanguage;

  const selectedLanguageLabel =
    LANGUAGE_OPTIONS.find((option) => option.code === selectedLanguage)
      ?.label ?? "English (UK)";

  const goBack = () => {
    if (isSaving) return;

    router.back();
  };

  useEffect(() => {
    let cancelled = false;

    async function loadLanguagePreference() {
      setIsLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError || !user) {
        setIsLoading(false);

        Alert.alert(
          "Session error",
          userError?.message ?? "Could not read your active session.",
        );
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("user_preferences")
        .select("user_id, language_code, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setIsLoading(false);
        Alert.alert("Language error", error.message);
        return;
      }

      if (!data) {
        const { error: insertError } = await supabase
          .from("user_preferences")
          .insert({
            user_id: user.id,
            language_code: DEFAULT_LANGUAGE,
          });

        if (cancelled) return;

        setIsLoading(false);

        if (insertError) {
          Alert.alert("Language error", insertError.message);
          return;
        }

        setSelectedLanguage(DEFAULT_LANGUAGE);
        setSavedLanguage(DEFAULT_LANGUAGE);
        return;
      }

      const preferenceRow = data as UserPreferenceRow;
      const rawLanguageCode = String(preferenceRow.language_code ?? "");

      const languageCode: LanguageCode = isSupportedLanguageCode(
        rawLanguageCode,
      )
        ? rawLanguageCode
        : DEFAULT_LANGUAGE;

      setSelectedLanguage(languageCode);
      setSavedLanguage(languageCode);
      setIsLoading(false);
    }

    void loadLanguagePreference();

    return () => {
      cancelled = true;
    };
  }, []);

  const saveLanguagePreference = async () => {
    if (!userId || isSaving) return;

    setIsSaving(true);

    const { error } = await supabase
      .from("user_preferences")
      .update({
        language_code: selectedLanguage,
      })
      .eq("user_id", userId);

    setIsSaving(false);

    if (error) {
      Alert.alert("Language error", error.message);
      return;
    }

    setSavedLanguage(selectedLanguage);
    router.back();
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background.main,
          paddingTop: insets.top + spacing.sm,
        },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable
          onPress={goBack}
          disabled={isSaving}
          style={styles.backButton}
        >
          <ProfileBackIcon width={26} height={26} color={colors.text.primary} />
        </Pressable>

        <Title style={[styles.title, { color: colors.text.primary }]}>
          Language & Translation
        </Title>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color={brandAccent} />

            <Body
              align="center"
              style={[styles.loadingText, { color: colors.text.secondary }]}
            >
              Loading language preferences...
            </Body>
          </View>
        ) : (
          <>
            <Body
              weight="medium"
              style={[styles.label, { color: colors.text.primary }]}
            >
              Select Language
            </Body>

            <View
              style={[
                styles.dropdown,
                {
                  backgroundColor: colors.background.card,
                  borderColor:
                    mode === "dark"
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(0,0,0,0.06)",
                },
              ]}
            >
              <Pressable
                onPress={() => setIsDropdownOpen((previous) => !previous)}
                style={styles.dropdownHeader}
              >
                <Body
                  weight="medium"
                  style={[
                    styles.dropdownHeaderText,
                    { color: colors.text.primary },
                  ]}
                >
                  {selectedLanguageLabel}
                </Body>

                <Body
                  weight="medium"
                  style={[
                    styles.dropdownArrow,
                    { color: colors.text.secondary },
                  ]}
                >
                  {isDropdownOpen ? "⌃" : "⌄"}
                </Body>
              </Pressable>

              {isDropdownOpen ? (
                <View>
                  {LANGUAGE_OPTIONS.map((option, index) => {
                    const isSelected = option.code === selectedLanguage;
                    const isLast = index === LANGUAGE_OPTIONS.length - 1;

                    return (
                      <Pressable
                        key={option.code}
                        onPress={() => setSelectedLanguage(option.code)}
                        style={[
                          styles.languageRow,
                          !isLast && {
                            borderBottomColor:
                              mode === "dark"
                                ? "rgba(255,255,255,0.06)"
                                : "rgba(0,0,0,0.06)",
                            borderBottomWidth: 1,
                          },
                        ]}
                      >
                        <Body
                          weight={isSelected ? "medium" : "regular"}
                          style={[
                            styles.languageText,
                            {
                              color: isSelected
                                ? colors.text.primary
                                : colors.text.secondary,
                            },
                          ]}
                        >
                          {option.label}
                        </Body>

                        {isSelected ? (
                          <View
                            style={[
                              styles.selectedDot,
                              { backgroundColor: brandAccent },
                            ]}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={saveLanguagePreference}
              disabled={isSaving || !hasChanges}
              style={[
                styles.confirmButton,
                {
                  backgroundColor: brandAccent,
                  opacity: isSaving || !hasChanges ? 0.55 : 1,
                },
              ]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <Body weight="medium" style={styles.confirmButtonText}>
                  Confirm
                </Body>
              )}
            </Pressable>

            {!hasChanges ? (
              <Body
                align="center"
                style={[styles.savedHint, { color: colors.text.secondary }]}
              >
                Current language is already selected.
              </Body>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    marginRight: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: 22,
    lineHeight: 28,
  },
  content: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  loadingState: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  dropdown: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: spacing.lg,
  },
  dropdownHeader: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
  },
  dropdownHeaderText: {
    fontSize: 14,
    lineHeight: 20,
  },
  dropdownArrow: {
    fontSize: 18,
    lineHeight: 22,
  },
  languageRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
  },
  languageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  selectedDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  confirmButton: {
    alignSelf: "center",
    minWidth: 150,
    minHeight: 38,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  confirmButtonText: {
    color: "#000000",
    fontSize: 14,
    lineHeight: 18,
  },
  savedHint: {
    marginTop: spacing.sm,
    fontSize: 12,
    lineHeight: 17,
  },
});
