import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import {
  getMyEditableProfileData,
  updateMyProfile,
  uploadMyAvatar,
  type EditableProfileData,
} from "../../../services/profile";
import { Body, Title } from "../../../components/typography/Typography";
import { useTheme } from "../../../hooks/useTheme";
import { radius, spacing } from "../../../theme/tokens";

import ProfileBackIcon from "../../../assets/profile/profile-back.svg";

const DEFAULT_AVATAR = require("../../../assets/avatar/default.png");

type FormState = {
  full_name: string;
  username: string;
  email: string;
  phone_country_code: string;
  phone_number: string;
  pronouns: string;
  bio: string;
};

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mode, colors } = useTheme();

  const isDark = mode === "dark";

  const ui = useMemo(
    () => ({
      background: colors.background.main,
      textPrimary: colors.text.primary,
      textSecondary: colors.text.secondary,
      inputBackground: isDark ? "rgba(255,255,255,0.08)" : "#F1F1F3",
      inputBorder: isDark ? "rgba(255,255,255,0.10)" : "#E7E7EA",
      placeholder: isDark ? "rgba(255,255,255,0.22)" : "#9A9AA1",
      lime: "#BDFD00",
      black: "#000000",
      danger: "#FF6B6B",
    }),
    [colors, isDark],
  );

  const [profile, setProfile] = useState<EditableProfileData | null>(null);
  const [form, setForm] = useState<FormState>({
    full_name: "",
    username: "",
    email: "",
    phone_country_code: "+00",
    phone_number: "",
    pronouns: "",
    bio: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [selectedAvatarUri, setSelectedAvatarUri] = useState<string | null>(
    null,
  );

  const avatarSource = selectedAvatarUri
    ? { uri: selectedAvatarUri }
    : profile?.avatar_url && profile.avatar_url.trim() !== ""
      ? { uri: profile.avatar_url }
      : DEFAULT_AVATAR;

  const loadEditableProfile = useCallback(async () => {
    setLoading(true);
    setGeneralError(null);
    setUsernameError(null);
    setEmailError(null);

    const result = await getMyEditableProfileData();

    if (!result) {
      setGeneralError("Failed to load profile");
      setLoading(false);
      return;
    }

    setProfile(result);
    setForm({
      full_name: result.full_name,
      username: result.username,
      email: result.email,
      phone_country_code: result.phone_country_code,
      phone_number: result.phone_number,
      pronouns: result.pronouns,
      bio: result.bio,
    });
    setSelectedAvatarUri(null);

    setLoading(false);
  }, []);

  useEffect(() => {
    loadEditableProfile();
  }, [loadEditableProfile]);

  const updateField = useCallback(
    (field: keyof FormState, value: string) => {
      if (field === "username") {
        setUsernameError(null);
      }

      if (field === "email") {
        setEmailError(null);
      }

      if (generalError) {
        setGeneralError(null);
      }

      setForm((prev) => ({
        ...prev,
        [field]: value,
      }));
    },
    [generalError],
  );

  const openPhotoLibrary = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow photo library access to choose a profile picture.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets?.[0];

    if (!asset?.uri) {
      Alert.alert("Image error", "We could not read the selected image.");
      return;
    }

    setSelectedAvatarUri(asset.uri);
  }, []);

  const openCamera = useCallback(async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow camera access to take a profile picture.",
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      cameraType: ImagePicker.CameraType.front,
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets?.[0];

    if (!asset?.uri) {
      Alert.alert("Image error", "We could not read the captured image.");
      return;
    }

    setSelectedAvatarUri(asset.uri);
  }, []);

  const handleUploadPhoto = useCallback(() => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Cancel", "Take Photo", "Choose from Library"],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            void openCamera();
          }

          if (buttonIndex === 2) {
            void openPhotoLibrary();
          }
        },
      );

      return;
    }

    Alert.alert("Upload photo", "Choose how you want to update your photo.", [
      {
        text: "Take Photo",
        onPress: () => {
          void openCamera();
        },
      },
      {
        text: "Choose from Library",
        onPress: () => {
          void openPhotoLibrary();
        },
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  }, [openCamera, openPhotoLibrary]);

  const handleSubmit = useCallback(async () => {
    setSaving(true);
    setGeneralError(null);
    setUsernameError(null);
    setEmailError(null);

    let nextAvatarUrl = profile?.avatar_url ?? null;

    if (selectedAvatarUri) {
      const uploadResult = await uploadMyAvatar(selectedAvatarUri);

      if (!uploadResult.ok) {
        setSaving(false);
        setGeneralError(uploadResult.message);
        return;
      }

      nextAvatarUrl = uploadResult.publicUrl;
    }

    const result = await updateMyProfile({
      full_name: form.full_name,
      username: form.username,
      email: form.email,
      phone_country_code: form.phone_country_code,
      phone_number: form.phone_number,
      pronouns: form.pronouns,
      bio: form.bio,
      avatar_url: nextAvatarUrl,
    });

    setSaving(false);

    if (!result.ok) {
      if (result.field === "username") {
        setUsernameError(result.message);
        return;
      }

      if (result.field === "email") {
        setEmailError(result.message);
        return;
      }

      setGeneralError(result.message);
      return;
    }

    Alert.alert(
      "Profile updated",
      "Your profile was updated successfully. If you changed your email, please check your inbox in case confirmation is required.",
      [
        {
          text: "OK",
          onPress: () => {
            router.replace("/(tabs)/profile");
          },
        },
      ],
    );
  }, [form, profile?.avatar_url, router, selectedAvatarUri]);

  if (loading) {
    return (
      <View style={[styles.centerState, { backgroundColor: ui.background }]}>
        <ActivityIndicator color={ui.lime} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: ui.background }]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + 8,
              paddingBottom: Math.max(insets.bottom + 16, spacing.xl),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <ProfileBackIcon width={26} height={26} color={ui.textPrimary} />
            </Pressable>

            <Title style={[styles.title, { color: ui.textPrimary }]}>
              Edit profile
            </Title>
          </View>

          <View style={styles.photoRow}>
            <View style={styles.avatarFrame}>
              <Image
                source={avatarSource}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            </View>

            <View style={styles.photoContent}>
              <Body
                weight="medium"
                style={[styles.photoLabel, { color: ui.textPrimary }]}
              >
                Profile Picture
              </Body>

              <Pressable
                onPress={handleUploadPhoto}
                style={[styles.uploadButton, { backgroundColor: ui.lime }]}
              >
                <Body
                  weight="medium"
                  style={[styles.uploadButtonText, { color: ui.black }]}
                >
                  Upload New Photo
                </Body>
              </Pressable>
            </View>
          </View>

          <View style={styles.formBlock}>
            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Name
            </Body>
            <TextInput
              value={form.full_name}
              onChangeText={(value) => updateField("full_name", value)}
              placeholder="E.g. john doe"
              placeholderTextColor={ui.placeholder}
              style={[
                styles.input,
                {
                  backgroundColor: ui.inputBackground,
                  borderColor: ui.inputBorder,
                  color: ui.textPrimary,
                },
              ]}
            />

            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Username
            </Body>
            <TextInput
              value={form.username}
              onChangeText={(value) => updateField("username", value)}
              placeholder="E.g. john doe"
              placeholderTextColor={ui.placeholder}
              style={[
                styles.input,
                {
                  backgroundColor: ui.inputBackground,
                  borderColor: ui.inputBorder,
                  color: ui.textPrimary,
                },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {usernameError ? (
              <Body style={[styles.inlineError, { color: ui.danger }]}>
                {usernameError}
              </Body>
            ) : null}

            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Email
            </Body>
            <TextInput
              value={form.email}
              onChangeText={(value) => updateField("email", value)}
              placeholder="demo@example.com"
              placeholderTextColor={ui.placeholder}
              style={[
                styles.input,
                {
                  backgroundColor: ui.inputBackground,
                  borderColor: ui.inputBorder,
                  color: ui.textPrimary,
                },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            {emailError ? (
              <Body style={[styles.inlineError, { color: ui.danger }]}>
                {emailError}
              </Body>
            ) : null}

            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Phone number
            </Body>
            <View style={styles.phoneRow}>
              <TextInput
                value={form.phone_country_code}
                onChangeText={(value) =>
                  updateField("phone_country_code", value)
                }
                placeholder="+00"
                placeholderTextColor={ui.placeholder}
                style={[
                  styles.countryCodeInput,
                  {
                    backgroundColor: ui.inputBackground,
                    borderColor: ui.inputBorder,
                    color: ui.textPrimary,
                  },
                ]}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <TextInput
                value={form.phone_number}
                onChangeText={(value) => updateField("phone_number", value)}
                placeholder="9999-999-999"
                placeholderTextColor={ui.placeholder}
                style={[
                  styles.phoneInput,
                  {
                    backgroundColor: ui.inputBackground,
                    borderColor: ui.inputBorder,
                    color: ui.textPrimary,
                  },
                ]}
                keyboardType="phone-pad"
              />
            </View>

            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Pronouns
            </Body>
            <TextInput
              value={form.pronouns}
              onChangeText={(value) => updateField("pronouns", value)}
              placeholder="He, She, They...."
              placeholderTextColor={ui.placeholder}
              style={[
                styles.input,
                {
                  backgroundColor: ui.inputBackground,
                  borderColor: ui.inputBorder,
                  color: ui.textPrimary,
                },
              ]}
            />

            <Body
              weight="medium"
              style={[styles.fieldLabel, { color: ui.textPrimary }]}
            >
              Bio
            </Body>
            <TextInput
              value={form.bio}
              onChangeText={(value) => updateField("bio", value)}
              placeholder="Tell people about yourself"
              placeholderTextColor={ui.placeholder}
              style={[
                styles.input,
                styles.bioInput,
                {
                  backgroundColor: ui.inputBackground,
                  borderColor: ui.inputBorder,
                  color: ui.textPrimary,
                },
              ]}
              multiline
              textAlignVertical="top"
            />

            {generalError ? (
              <Body style={[styles.generalError, { color: ui.danger }]}>
                {generalError}
              </Body>
            ) : null}
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={saving}
            style={[
              styles.confirmButton,
              { backgroundColor: ui.lime },
              saving && styles.confirmButtonDisabled,
            ]}
          >
            {saving ? (
              <ActivityIndicator color={ui.black} />
            ) : (
              <Body
                weight="medium"
                style={[styles.confirmButtonText, { color: ui.black }]}
              >
                Confirm
              </Body>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  backButton: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  avatarFrame: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    marginRight: 12,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  photoContent: {
    flex: 1,
    justifyContent: "center",
  },
  photoLabel: {
    marginBottom: 6,
    fontSize: 14,
    lineHeight: 18,
  },
  uploadButton: {
    alignSelf: "flex-start",
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  uploadButtonText: {
    fontSize: 14,
    lineHeight: 18,
  },
  formBlock: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 14,
    lineHeight: 18,
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    minHeight: 50,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
    marginBottom: 10,
  },
  bioInput: {
    minHeight: 90,
    paddingTop: 14,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  countryCodeInput: {
    width: 76,
    minHeight: 50,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    marginRight: 10,
  },
  phoneInput: {
    flex: 1,
    minHeight: 50,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  inlineError: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: -2,
    marginBottom: 8,
  },
  generalError: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  confirmButton: {
    alignSelf: "center",
    width: "46%",
    minHeight: 42,
    borderRadius: radius.pill,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmButtonText: {
    fontSize: 15,
    lineHeight: 18,
  },
});
