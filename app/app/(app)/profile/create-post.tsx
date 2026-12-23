import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  type GestureResponderEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
} from "expo-camera";
import { File } from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as VideoThumbnails from "expo-video-thumbnails";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VideoView, useVideoPlayer } from "expo-video";

import {
  Body,
  Caption,
  Title,
} from "../../../components/typography/Typography";
import { Button } from "../../../components/Button";
import { useTheme } from "../../../hooks/useTheme";
import { componentSize, radius, spacing } from "../../../theme/tokens";
import { supabase } from "../../../lib/supabase";
import {
  createMuxUpload,
  uploadVideoToMuxDirectUpload,
} from "../../../services/mux";

const RECORD_DURATION_SECONDS = 30;
const MAX_VIDEO_DURATION_MS = RECORD_DURATION_SECONDS * 1000;
const MAX_VIDEO_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_CAPTION_LENGTH = 2200;
const CAMERA_MAX_ZOOM = 0.5;
const CAMERA_ZOOM_SENSITIVITY = 220;

type SelectedVideo = {
  uri: string;
  fileName: string;
  mimeType: string;
  durationMs: number | null;
  fileSizeBytes: number | null;
};

type PublishingStatus = "idle" | "preparing" | "uploading" | "publishing";

type CreatePostMode = "camera" | "edit";

type CameraFacing = "front" | "back";

type BrandColorsWithAccent = {
  primary: string;
  secondary: string;
  accent?: string;
};

const FALLBACK_BRAND_ACCENT = "#BDFD00";

const CRICKTOP_CT_LOGO_WHITE = require("../../../assets/logo/ct-logo-white.png");
const CRICKTOP_CT_LOGO_BLACK = require("../../../assets/logo/ct-logo-black.png");

const PUBLISHING_STATUS_LABELS: Record<PublishingStatus, string> = {
  idle: "Post",
  preparing: "Preparing video",
  uploading: "Uploading video",
  publishing: "Publishing post",
};

function getFileExtensionFromUri(uri: string): string {
  const cleanUri = uri.split("?")[0] ?? uri;
  const segments = cleanUri.split(".");
  const extension = segments[segments.length - 1]?.trim().toLowerCase();

  if (!extension || extension.includes("/")) {
    return "mp4";
  }

  if (extension === "mov") {
    return "mov";
  }

  if (extension === "m4v") {
    return "m4v";
  }

  if (extension === "webm") {
    return "webm";
  }

  return "mp4";
}

function getMimeTypeFromExtension(extension: string): string {
  if (extension === "mov") {
    return "video/quicktime";
  }

  if (extension === "m4v") {
    return "video/x-m4v";
  }

  if (extension === "webm") {
    return "video/webm";
  }

  return "video/mp4";
}

function isVideoTooLong(durationMs: number | null): boolean {
  if (!durationMs) return false;

  return durationMs > MAX_VIDEO_DURATION_MS;
}

function isVideoTooLarge(fileSizeBytes: number | null): boolean {
  if (!fileSizeBytes) return false;

  return fileSizeBytes > MAX_VIDEO_SIZE_BYTES;
}

function getVideoValidationMessage(video: SelectedVideo): string | null {
  if (isVideoTooLong(video.durationMs)) {
    return `Please choose a video up to ${RECORD_DURATION_SECONDS} seconds.`;
  }

  if (isVideoTooLarge(video.fileSizeBytes)) {
    return "Please choose a video smaller than 20 MB.";
  }

  return null;
}

function formatDuration(durationMs: number | null): string {
  if (!durationMs) {
    return `Up to ${RECORD_DURATION_SECONDS}s`;
  }

  const seconds = Math.max(1, Math.round(durationMs / 1000));

  return `${seconds}s`;
}

function formatFileSize(fileSizeBytes: number | null): string {
  if (!fileSizeBytes) {
    return "Size unknown";
  }

  const sizeMb = fileSizeBytes / (1024 * 1024);

  if (sizeMb < 1) {
    return `${Math.max(1, Math.round(sizeMb * 1024))} KB`;
  }

  return `${sizeMb.toFixed(1)} MB`;
}

function clampCameraZoom(zoom: number): number {
  return Math.min(CAMERA_MAX_ZOOM, Math.max(0, zoom));
}

function formatCameraZoom(zoom: number): string {
  return `${(1 + zoom * 2).toFixed(1)}x`;
}

async function readLocalFileAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const file = new File(uri);

  return file.arrayBuffer();
}

async function uploadThumbnailFromVideo({
  videoUri,
  userId,
}: {
  videoUri: string;
  userId: string;
}): Promise<string | null> {
  try {
    const thumbnail = await VideoThumbnails.getThumbnailAsync(videoUri, {
      time: 1000,
      quality: 0.75,
    });

    const thumbnailBuffer = await readLocalFileAsArrayBuffer(thumbnail.uri);

    const thumbnailPath = `${userId}/thumbnail-${Date.now()}.jpg`;

    const { error: thumbnailUploadError } = await supabase.storage
      .from("post-thumbnails")
      .upload(thumbnailPath, thumbnailBuffer, {
        contentType: "image/jpeg",
      });

    if (thumbnailUploadError) {
      console.error(
        "[create-post] thumbnail upload error:",
        thumbnailUploadError.message,
      );

      return null;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("post-thumbnails").getPublicUrl(thumbnailPath);

    return publicUrl || null;
  } catch (error) {
    console.error("[create-post] thumbnail generation error:", error);

    return null;
  }
}

function GuestCreatePostState({
  logoSource,
  onLogin,
  onCreateAccount,
  onExplore,
}: {
  logoSource: number;
  onLogin: () => void;
  onCreateAccount: () => void;
  onExplore: () => void;
}) {
  return (
    <View style={styles.guestScreen}>
      <LinearGradient
        colors={["rgba(189,253,0,0.20)", "rgba(0,0,0,0.00)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.guestGlowTop}
      />

      <View style={styles.guestCard}>
        <Image source={logoSource} style={styles.guestLogo} />

        <Title align="center" style={styles.guestTitle}>
          Share your cricket moments
        </Title>

        <Body align="center" style={styles.guestText}>
          Log in or create an account to upload videos, build your profile, and
          join the CrickTop community.
        </Body>

        <View style={styles.guestActions}>
          <Button label="Log in" variant="primary" onPress={onLogin} />

          <Button
            label="Create account"
            variant="secondary"
            onPress={onCreateAccount}
          />

          <Pressable onPress={onExplore} style={styles.guestTertiaryButton}>
            <Caption align="center" style={styles.guestTertiaryText}>
              Continue exploring
            </Caption>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function ProfileCreatePostScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode: themeMode } = useTheme();

  const cameraRef = useRef<CameraView | null>(null);

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] =
    useMicrophonePermissions();

  const brandAccent =
    (colors.brand as BrandColorsWithAccent).accent ?? FALLBACK_BRAND_ACCENT;

  const ui = useMemo(
    () => ({
      background: "#000000",
      cameraPanel: "rgba(255,255,255,0.14)",
      cameraPanelStrong: "rgba(255,255,255,0.22)",
      cameraPanelSoft: "rgba(255,255,255,0.08)",
      panel: "rgba(255,255,255,0.075)",
      panelStrong: "rgba(255,255,255,0.12)",
      panelSoft: "rgba(255,255,255,0.045)",
      border: "rgba(255,255,255,0.13)",
      borderStrong: "rgba(255,255,255,0.24)",
      textPrimary: colors.text.inverse,
      textSecondary: "rgba(255,255,255,0.72)",
      textMuted: "rgba(255,255,255,0.48)",
      black: "#000000",
      lime: brandAccent,
      danger: colors.status.danger,
    }),
    [brandAccent, colors.status.danger, colors.text.inverse],
  );

  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  const [mode, setMode] = useState<CreatePostMode>("camera");
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>("back");
  const [isFlashEnabled, setIsFlashEnabled] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<SelectedVideo | null>(
    null,
  );
  const [caption, setCaption] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [cameraZoom, setCameraZoom] = useState(0);
  const [isPublishing, setIsPublishing] = useState(false);

  const recordingTouchStartYRef = useRef(0);
  const recordingTouchStartZoomRef = useRef(0);
  const [publishingStatus, setPublishingStatus] =
    useState<PublishingStatus>("idle");

  const player = useVideoPlayer(selectedVideo?.uri ?? null, (videoPlayer) => {
    videoPlayer.loop = true;
    videoPlayer.muted = true;
  });

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (cancelled) {
        return;
      }

      setIsGuest(!session);
      setIsCheckingSession(false);
    }

    void loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsGuest(!session);
      setIsCheckingSession(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const canPublish = Boolean(selectedVideo) && !isPublishing;
  const hasCameraPermission = Boolean(cameraPermission?.granted);
  const hasMicrophonePermission = Boolean(microphonePermission?.granted);
  const captionLength = caption.trim().length;

  const resetPublishingState = () => {
    setIsPublishing(false);
    setPublishingStatus("idle");
  };

  const goBack = () => {
    if (isPublishing || isRecording) return;

    router.back();
  };

  const goToProfileAfterPublish = () => {
    router.replace("/(tabs)/profile");
  };

  const goToLogin = () => {
    router.push("/auth/login" as never);
  };

  const goToCreateAccount = () => {
    router.push("/auth/sign-in" as never);
  };

  const goExplore = () => {
    router.replace("/(tabs)" as never);
  };

  const goBackToCamera = () => {
    if (isPublishing) return;

    setMode("camera");
    setSelectedVideo(null);
  };

  const clearSelectedVideo = () => {
    if (isPublishing) return;

    setSelectedVideo(null);
    setMode("camera");
  };

  const toggleCameraFacing = () => {
    if (isRecording) return;

    setIsFlashEnabled(false);
    setCameraFacing((currentFacing) =>
      currentFacing === "back" ? "front" : "back",
    );
  };

  const toggleFlash = () => {
    if (isRecording || cameraFacing !== "back") return;

    setIsFlashEnabled((currentValue) => !currentValue);
  };

  const setVideoFromAsset = (asset: ImagePicker.ImagePickerAsset) => {
    if (!asset.uri) {
      Alert.alert("Video error", "Could not read the selected video.");
      return;
    }

    const durationMs = asset.duration ?? null;
    const fileSizeBytes = asset.fileSize ?? null;

    const extension = getFileExtensionFromUri(asset.uri);
    const mimeType = asset.mimeType ?? getMimeTypeFromExtension(extension);
    const fileName = asset.fileName ?? `video-${Date.now()}.${extension}`;

    const nextVideo: SelectedVideo = {
      uri: asset.uri,
      fileName,
      mimeType,
      durationMs,
      fileSizeBytes,
    };

    const validationMessage = getVideoValidationMessage(nextVideo);

    if (validationMessage) {
      Alert.alert("Video not supported", validationMessage);
      return;
    }

    setSelectedVideo(nextVideo);
    setMode("edit");
  };

  const setVideoFromCameraRecording = useCallback((recordingUri: string) => {
    const extension = getFileExtensionFromUri(recordingUri);

    const nextVideo: SelectedVideo = {
      uri: recordingUri,
      fileName: `cricktop-recording-${Date.now()}.${extension}`,
      mimeType: getMimeTypeFromExtension(extension),
      durationMs: null,
      fileSizeBytes: null,
    };

    setSelectedVideo(nextVideo);
    setMode("edit");
  }, []);

  const requestCreatePostPermissions =
    useCallback(async (): Promise<boolean> => {
      const nextCameraPermission = hasCameraPermission
        ? cameraPermission
        : await requestCameraPermission();

      if (!nextCameraPermission?.granted) {
        Alert.alert(
          "Camera permission required",
          "Please allow camera access to record videos for your posts.",
        );
        return false;
      }

      const nextMicrophonePermission = hasMicrophonePermission
        ? microphonePermission
        : await requestMicrophonePermission();

      if (!nextMicrophonePermission?.granted) {
        Alert.alert(
          "Microphone permission required",
          "Please allow microphone access so your recorded videos include audio.",
        );
        return false;
      }

      return true;
    }, [
      cameraPermission,
      hasCameraPermission,
      hasMicrophonePermission,
      microphonePermission,
      requestCameraPermission,
      requestMicrophonePermission,
    ]);

  const pickVideoFromGallery = async () => {
    if (isPublishing || isRecording) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow photo library access to choose a video.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsEditing: false,
      quality: 1,
    });

    if (result.canceled || result.assets.length === 0) {
      return;
    }

    const asset = result.assets[0];

    if (!asset) {
      Alert.alert("Video error", "Could not read the selected video.");
      return;
    }

    setVideoFromAsset(asset);
  };

  const startRecording = useCallback(async () => {
    if (isRecording || isPublishing) return;

    const permissionsGranted = await requestCreatePostPermissions();

    if (!permissionsGranted) return;

    const camera = cameraRef.current;

    if (!camera) {
      Alert.alert("Camera error", "Camera is not ready yet.");
      return;
    }

    try {
      setIsRecording(true);

      const recording = await camera.recordAsync({
        maxDuration: RECORD_DURATION_SECONDS,
        maxFileSize: MAX_VIDEO_SIZE_BYTES,
      });

      if (!recording?.uri) {
        Alert.alert("Video error", "Could not save the recorded video.");
        return;
      }

      setVideoFromCameraRecording(recording.uri);
    } catch (error) {
      console.error("[create-post] camera recording error:", error);

      Alert.alert("Recording error", "Could not record the video.");
    } finally {
      setIsRecording(false);
    }
  }, [
    isPublishing,
    isRecording,
    requestCreatePostPermissions,
    setVideoFromCameraRecording,
  ]);

  const stopRecording = useCallback(() => {
    if (!isRecording) return;

    cameraRef.current?.stopRecording();
  }, [isRecording]);

  const handleRecordGestureStart = useCallback(
    (event: GestureResponderEvent) => {
      if (isPublishing) return;

      recordingTouchStartYRef.current = event.nativeEvent.pageY;
      recordingTouchStartZoomRef.current = cameraZoom;
      void startRecording();
    },
    [cameraZoom, isPublishing, startRecording],
  );

  const handleRecordGestureMove = useCallback(
    (event: GestureResponderEvent) => {
      if (isPublishing) return;

      const dragDistance =
        recordingTouchStartYRef.current - event.nativeEvent.pageY;
      const nextZoom =
        recordingTouchStartZoomRef.current +
        dragDistance / CAMERA_ZOOM_SENSITIVITY;

      setCameraZoom(clampCameraZoom(nextZoom));
    },
    [isPublishing],
  );

  const handleRecordGestureEnd = useCallback(() => {
    stopRecording();
  }, [stopRecording]);

  const publishPost = async () => {
    if (!selectedVideo) {
      Alert.alert("Select a video", "Choose or record a video before posting.");
      return;
    }

    const validationMessage = getVideoValidationMessage(selectedVideo);

    if (validationMessage) {
      Alert.alert("Video not supported", validationMessage);
      return;
    }

    if (isPublishing) {
      return;
    }

    setIsPublishing(true);
    setPublishingStatus("preparing");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      resetPublishingState();
      Alert.alert(
        "Session error",
        userError?.message ?? "You need to be logged in to create a post.",
      );
      return;
    }

    const thumbnailUrl = await uploadThumbnailFromVideo({
      videoUri: selectedVideo.uri,
      userId: user.id,
    });

    let fileBuffer: ArrayBuffer;

    try {
      fileBuffer = await readLocalFileAsArrayBuffer(selectedVideo.uri);
    } catch (error) {
      console.error("[create-post] video read error:", error);
      resetPublishingState();
      Alert.alert("Upload error", "Could not read the selected video.");
      return;
    }

    setPublishingStatus("uploading");

    let muxUploadId: string | null = null;
    let muxStatus: string | null = null;

    const muxUpload = await createMuxUpload();

    if (muxUpload.ok) {
      const muxDirectUpload = await uploadVideoToMuxDirectUpload({
        uploadUrl: muxUpload.uploadUrl,
        fileBuffer,
        mimeType: selectedVideo.mimeType,
      });

      if (muxDirectUpload.ok) {
        muxUploadId = muxUpload.uploadId;
        muxStatus = "uploading";
      } else if (__DEV__) {
        console.warn(
          "[create-post] Mux upload failed, using storage fallback:",
          {
            message: muxDirectUpload.message,
            status: muxDirectUpload.status,
          },
        );
      }
    } else if (__DEV__) {
      console.warn(
        "[create-post] Mux upload creation failed, using storage fallback:",
        {
          message: muxUpload.message,
        },
      );
    }

    const extension = getFileExtensionFromUri(selectedVideo.fileName);
    const storagePath = `${user.id}/video-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("post-videos")
      .upload(storagePath, fileBuffer, {
        contentType: selectedVideo.mimeType,
      });

    if (uploadError) {
      console.error("[create-post] upload error:", uploadError.message);
      resetPublishingState();
      Alert.alert("Upload error", uploadError.message);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("post-videos").getPublicUrl(storagePath);

    if (!publicUrl) {
      resetPublishingState();
      Alert.alert("Upload error", "Could not generate the video URL.");
      return;
    }

    setPublishingStatus("publishing");

    const cleanCaption = caption.trim();

    const { error: insertError } = await supabase.from("posts").insert({
      user_id: user.id,
      video_url: publicUrl,
      thumbnail_url: thumbnailUrl,
      caption: cleanCaption.length > 0 ? cleanCaption : null,
      mux_upload_id: muxUploadId,
      mux_status: muxStatus,
    });

    if (insertError) {
      console.error("[create-post] insert post error:", insertError.message);
      resetPublishingState();
      Alert.alert("Post error", insertError.message);
      return;
    }

    setSelectedVideo(null);
    setCaption("");
    resetPublishingState();
    goToProfileAfterPublish();
  };

  if (isCheckingSession) {
    return (
      <View style={[styles.screen, { backgroundColor: ui.background }]}>
        <View style={styles.loadingSessionState}>
          <ActivityIndicator size="small" color={ui.lime} />
        </View>
      </View>
    );
  }

  if (isGuest) {
    return (
      <GuestCreatePostState
        logoSource={
          themeMode === "dark" ? CRICKTOP_CT_LOGO_WHITE : CRICKTOP_CT_LOGO_BLACK
        }
        onLogin={goToLogin}
        onCreateAccount={goToCreateAccount}
        onExplore={goExplore}
      />
    );
  }

  if (mode === "camera") {
    return (
      <View style={[styles.screen, { backgroundColor: ui.background }]}>
        {hasCameraPermission ? (
          <CameraView
            ref={cameraRef}
            style={styles.cameraView}
            facing={cameraFacing}
            mode="video"
            zoom={cameraZoom}
            enableTorch={cameraFacing === "back" && isFlashEnabled}
          />
        ) : (
          <View style={styles.permissionFallback}>
            <View
              style={[
                styles.permissionIcon,
                {
                  borderColor: ui.borderStrong,
                  backgroundColor: ui.panel,
                },
              ]}
            >
              <Feather name="camera" size={34} color={ui.lime} />
            </View>

            <Title style={styles.permissionTitle}>Camera access required</Title>

            <Body align="center" style={styles.permissionText}>
              Allow camera and microphone access to record videos for your
              CrickTop posts.
            </Body>

            <Pressable
              onPress={() => {
                void requestCreatePostPermissions();
              }}
              style={[
                styles.permissionButton,
                {
                  backgroundColor: ui.lime,
                },
              ]}
            >
              <Body weight="medium" style={styles.permissionButtonText}>
                Allow access
              </Body>
            </Pressable>
          </View>
        )}

        <LinearGradient
          colors={["rgba(0,0,0,0.72)", "rgba(0,0,0,0.00)"]}
          style={styles.cameraTopGradient}
        />

        <LinearGradient
          colors={["rgba(0,0,0,0.00)", "rgba(0,0,0,0.92)"]}
          style={styles.cameraBottomGradient}
        />

        <View
          style={[
            styles.cameraTopBar,
            {
              paddingTop: insets.top + spacing.sm,
            },
          ]}
        >
          <Pressable
            onPress={goBack}
            disabled={isRecording}
            style={[
              styles.cameraIconButton,
              {
                backgroundColor: ui.cameraPanelSoft,
                borderColor: ui.border,
              },
            ]}
          >
            <Feather name="x" size={21} color={ui.textPrimary} />
          </Pressable>

          <View style={styles.cameraRightTools}>
            <Pressable
              onPress={toggleCameraFacing}
              disabled={isRecording}
              style={[
                styles.cameraToolButton,
                {
                  backgroundColor: ui.cameraPanelSoft,
                  borderColor: ui.border,
                },
              ]}
            >
              <Feather name="refresh-cw" size={17} color={ui.textPrimary} />
            </Pressable>

            {cameraFacing === "back" ? (
              <Pressable
                onPress={toggleFlash}
                disabled={isRecording}
                style={[
                  styles.cameraToolButton,
                  {
                    backgroundColor: isFlashEnabled
                      ? "rgba(189,253,0,0.20)"
                      : ui.cameraPanelSoft,
                    borderColor: isFlashEnabled ? ui.lime : ui.border,
                  },
                ]}
              >
                <Feather
                  name={isFlashEnabled ? "zap" : "zap-off"}
                  size={17}
                  color={isFlashEnabled ? ui.lime : ui.textPrimary}
                />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.cameraCenterHint}>
          <Caption style={styles.cameraCenterHintText}>
            {isRecording ? "Slide up to zoom" : "Hold to record"}
          </Caption>
        </View>

        <View
          style={[
            styles.cameraControls,
            {
              paddingBottom: Math.max(insets.bottom, spacing.sm) + spacing.sm,
            },
          ]}
        >
          <View
            style={[
              styles.recordingHint,
              {
                backgroundColor: isRecording
                  ? "rgba(189,253,0,0.18)"
                  : "rgba(0,0,0,0.50)",
                borderColor: isRecording ? ui.lime : ui.border,
              },
            ]}
          >
            <View
              style={[
                styles.recordingStatusDot,
                {
                  backgroundColor: isRecording ? ui.danger : ui.lime,
                },
              ]}
            />

            <Caption style={styles.recordingHintText}>
              {isRecording
                ? "Release to stop · Slide up/down to zoom"
                : `Hold to record · Max ${RECORD_DURATION_SECONDS}s`}
            </Caption>
          </View>

          <View
            style={[
              styles.zoomFloatingPill,
              {
                backgroundColor: isRecording
                  ? "rgba(189,253,0,0.18)"
                  : "rgba(0,0,0,0.42)",
                borderColor: isRecording ? ui.lime : ui.border,
              },
            ]}
          >
            <Caption
              style={[
                styles.zoomFloatingText,
                {
                  color:
                    isRecording || cameraZoom > 0 ? ui.lime : ui.textPrimary,
                },
              ]}
            >
              {formatCameraZoom(cameraZoom)}
            </Caption>
          </View>

          <View style={styles.cameraControlsRow}>
            <Pressable
              onPress={pickVideoFromGallery}
              disabled={isRecording}
              style={[
                styles.galleryButton,
                {
                  backgroundColor: ui.cameraPanelSoft,
                  borderColor: "rgba(189,253,0,0.42)",
                },
              ]}
            >
              <Feather name="image" size={19} color={ui.lime} />
            </Pressable>

            <View
              onStartShouldSetResponder={() => !isPublishing}
              onMoveShouldSetResponder={() => !isPublishing}
              onResponderTerminationRequest={() => false}
              onResponderGrant={handleRecordGestureStart}
              onResponderMove={handleRecordGestureMove}
              onResponderRelease={handleRecordGestureEnd}
              onResponderTerminate={handleRecordGestureEnd}
              style={styles.recordTouchTarget}
            >
              <View
                style={[
                  styles.recordButtonOuter,
                  {
                    borderColor: isRecording ? ui.lime : ui.textPrimary,
                    shadowColor: ui.lime,
                    backgroundColor: isRecording
                      ? "rgba(189,253,0,0.18)"
                      : "rgba(255,255,255,0.10)",
                  },
                ]}
              >
                <View
                  style={[
                    styles.recordButtonMiddle,
                    {
                      backgroundColor: isRecording
                        ? "rgba(189,253,0,0.16)"
                        : "rgba(255,255,255,0.18)",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.recordButtonInner,
                      {
                        backgroundColor: isRecording ? ui.lime : ui.textPrimary,
                        borderRadius: isRecording ? radius.sm : radius.pill,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: ui.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.figmaEditTopLayer,
            {
              paddingTop: insets.top + spacing.sm,
            },
          ]}
        >
          <Pressable
            onPress={goBackToCamera}
            disabled={isPublishing}
            style={styles.figmaCloseButton}
          >
            <Feather name="x" size={22} color={ui.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.figmaEditContent,
            {
              paddingTop: insets.top + 62,
              paddingBottom: Math.max(insets.bottom + 96, 118),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.figmaPreviewArea}>
            <View
              style={[
                styles.figmaPreviewCard,
                {
                  backgroundColor: ui.panelSoft,
                  borderColor: selectedVideo ? ui.borderStrong : ui.border,
                },
              ]}
            >
              {selectedVideo ? (
                <>
                  <VideoView
                    player={player}
                    style={styles.videoPreview}
                    contentFit="cover"
                    nativeControls={false}
                  />

                  <LinearGradient
                    colors={[
                      "rgba(0,0,0,0.00)",
                      "rgba(0,0,0,0.05)",
                      "rgba(0,0,0,0.68)",
                    ]}
                    locations={[0, 0.52, 1]}
                    style={styles.previewOverlay}
                  />

                  <Pressable
                    onPress={clearSelectedVideo}
                    disabled={isPublishing}
                    style={[
                      styles.figmaRemoveVideoButton,
                      {
                        backgroundColor: "rgba(0,0,0,0.46)",
                        borderColor: ui.border,
                      },
                    ]}
                  >
                    <Feather name="x" size={16} color={ui.textPrimary} />
                  </Pressable>

                  <View style={styles.figmaVideoFooter}>
                    <Body
                      weight="medium"
                      numberOfLines={1}
                      style={styles.figmaVideoTitle}
                    >
                      {selectedVideo.fileName}
                    </Body>

                    <Caption style={styles.figmaVideoMeta}>
                      {formatDuration(selectedVideo.durationMs)} ·{" "}
                      {formatFileSize(selectedVideo.fileSizeBytes)}
                    </Caption>
                  </View>

                  {isPublishing ? (
                    <View style={styles.publishingOverlay}>
                      <View
                        style={[
                          styles.figmaPublishingCard,
                          {
                            backgroundColor: "rgba(0,0,0,0.78)",
                            borderColor: ui.borderStrong,
                          },
                        ]}
                      >
                        <ActivityIndicator size="small" color={ui.lime} />

                        <Body
                          weight="medium"
                          align="center"
                          style={styles.publishingText}
                        >
                          {PUBLISHING_STATUS_LABELS[publishingStatus]}
                        </Body>

                        <Caption align="center" style={styles.publishingHint}>
                          Keep this screen open.
                        </Caption>
                      </View>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.emptyPreview}>
                  <View
                    style={[
                      styles.emptyIconCircle,
                      {
                        borderColor: "rgba(189,253,0,0.32)",
                        backgroundColor: "rgba(189,253,0,0.10)",
                      },
                    ]}
                  >
                    <Feather name="video" size={30} color={ui.lime} />
                  </View>

                  <Body
                    weight="medium"
                    align="center"
                    style={styles.emptyTitle}
                  >
                    Create your next clip
                  </Body>

                  <Body align="center" style={styles.emptyPreviewText}>
                    Record a new video or upload one from your gallery.
                  </Body>
                </View>
              )}
            </View>
          </View>

          <View style={styles.figmaCaptionSection}>
            <Caption style={styles.figmaCaptionLabel}>Caption</Caption>

            <View
              style={[
                styles.figmaCaptionInputWrap,
                {
                  backgroundColor: ui.panel,
                  borderColor: ui.border,
                },
              ]}
            >
              <TextInput
                value={caption}
                onChangeText={setCaption}
                editable={!isPublishing}
                placeholder="Add caption for your post"
                placeholderTextColor={ui.textMuted}
                multiline
                maxLength={MAX_CAPTION_LENGTH}
                style={styles.figmaCaptionInput}
              />

              <Caption style={styles.figmaCaptionCounter}>
                {captionLength}/{MAX_CAPTION_LENGTH}
              </Caption>
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.figmaBottomBar,
            {
              paddingBottom: Math.max(insets.bottom, spacing.sm),
              backgroundColor: "rgba(0,0,0,0.96)",
            },
          ]}
        >
          <Pressable
            onPress={goBackToCamera}
            disabled={isPublishing}
            style={[
              styles.figmaDraftButton,
              {
                backgroundColor: ui.panelStrong,
              },
            ]}
          >
            <Body weight="medium" style={styles.discardButtonText}>
              Retake
            </Body>
          </Pressable>

          <Pressable
            onPress={() => {
              void publishPost();
            }}
            disabled={!canPublish}
            style={[
              styles.figmaPostButton,
              {
                backgroundColor: canPublish ? ui.lime : ui.panelStrong,
              },
            ]}
          >
            {isPublishing ? (
              <View style={styles.postButtonLoadingContent}>
                <ActivityIndicator size="small" color={ui.black} />

                <Body weight="medium" style={styles.postButtonLoadingText}>
                  {PUBLISHING_STATUS_LABELS[publishingStatus]}
                </Body>
              </View>
            ) : (
              <Body
                weight="medium"
                style={[
                  styles.postButtonText,
                  {
                    color: canPublish ? ui.black : ui.textMuted,
                  },
                ]}
              >
                Post
              </Body>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  loadingSessionState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  guestScreen: {
    flex: 1,
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },

  guestGlowTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },

  guestCard: {
    width: "100%",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: "center",
  },

  guestLogo: {
    width: 112,
    height: 112,
    resizeMode: "contain",
    marginBottom: spacing.md,
  },

  guestTitle: {
    color: "#FFFFFF",
    marginBottom: spacing.sm,
  },

  guestText: {
    color: "rgba(255,255,255,0.74)",
    maxWidth: 310,
    marginBottom: spacing.lg,
  },

  guestActions: {
    width: "100%",
    rowGap: spacing.sm,
  },

  guestTertiaryButton: {
    minHeight: componentSize.buttonHeight - spacing.sm,
    alignItems: "center",
    justifyContent: "center",
  },

  guestTertiaryText: {
    color: "rgba(255,255,255,0.74)",
    fontWeight: "600",
    textDecorationLine: "underline",
  },

  keyboardView: {
    flex: 1,
  },

  cameraView: {
    ...StyleSheet.absoluteFillObject,
  },

  cameraTopGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 190,
  },

  cameraBottomGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 300,
  },

  cameraTopBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  cameraIconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  cameraRightTools: {
    alignItems: "center",
    gap: spacing.sm,
  },

  cameraToolButton: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledToolButton: {
    opacity: 0.68,
  },

  cameraZoomToolText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "600",
  },

  cameraCenterHint: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },

  cameraCenterHintText: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 11,
    lineHeight: 14,
  },

  permissionFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },

  permissionIcon: {
    width: 78,
    height: 78,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },

  permissionTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    lineHeight: 27,
    marginBottom: spacing.xs,
  },

  permissionText: {
    color: "rgba(255,255,255,0.70)",
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 300,
  },

  permissionButton: {
    minHeight: 46,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.lg,
  },

  permissionButtonText: {
    color: "#000000",
    fontSize: 14,
    lineHeight: 18,
  },

  cameraControls: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: spacing.md,
  },

  recordingHint: {
    minHeight: 28,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },

  recordingStatusDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    marginRight: spacing.xs,
  },

  recordingHintText: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 11,
    lineHeight: 14,
  },

  recordingZoomRail: {
    position: "absolute",
    right: spacing.lg,
    bottom: 122,
    alignItems: "center",
    gap: spacing.xs,
  },

  recordingZoomRailTrack: {
    width: 4,
    height: 112,
    borderRadius: radius.pill,
    justifyContent: "flex-end",
    overflow: "hidden",
  },

  recordingZoomRailFill: {
    width: "100%",
    borderRadius: radius.pill,
  },

  recordingZoomLabel: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },

  cameraControlsRow: {
    width: "100%",
    minHeight: 86,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  galleryButton: {
    position: "absolute",
    left: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  recordTouchTarget: {
    position: "absolute",
    left: "50%",
    width: 142,
    height: 162,
    marginLeft: -71,
    alignItems: "center",
    justifyContent: "center",
  },

  zoomFloatingPill: {
    minWidth: 44,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xs,
  },

  zoomFloatingText: {
    fontSize: 10,
    lineHeight: 13,
  },

  recordButtonOuter: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    elevation: 8,
  },

  recordButtonMiddle: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },

  recordButtonInner: {
    width: 45,
    height: 45,
  },

  sideCaptureDots: {
    position: "absolute",
    right: spacing.md,
    flexDirection: "row",
    gap: spacing.sm,
  },

  captureDot: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
  },

  cameraModeTabs: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.lg,
    marginTop: spacing.xs,
  },

  cameraModeItem: {
    alignItems: "center",
  },

  cameraModeTextActive: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 14,
  },

  cameraModeText: {
    color: "rgba(255,255,255,0.64)",
    fontSize: 11,
    lineHeight: 14,
  },

  cameraModeIndicator: {
    width: 18,
    height: 2,
    borderRadius: radius.pill,
    marginTop: spacing.xs,
  },

  editTopBar: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  editIconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  editTopTitleBlock: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: 2,
  },

  editTopTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 19,
  },

  editTopSubtitle: {
    color: "rgba(255,255,255,0.48)",
    marginTop: 2,
  },

  editRightTools: {
    alignItems: "center",
    gap: spacing.sm,
  },

  editToolButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.85,
  },

  editContent: {
    paddingHorizontal: spacing.md,
  },

  previewShell: {
    marginBottom: spacing.md,
  },

  previewCard: {
    height: 460,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },

  videoPreview: {
    width: "100%",
    height: "100%",
  },

  previewOverlay: {
    ...StyleSheet.absoluteFillObject,
  },

  videoMetaPill: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    minHeight: 30,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
  },

  videoMetaPillText: {
    color: "#000000",
    fontSize: 12,
    lineHeight: 15,
    marginLeft: 4,
  },

  removeVideoButton: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  videoInfoBlock: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
  },

  videoFileName: {
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 19,
  },

  videoFileMeta: {
    color: "rgba(255,255,255,0.70)",
    marginTop: 2,
  },

  publishingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.58)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },

  publishingCard: {
    width: "82%",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    alignItems: "center",
  },

  publishingText: {
    color: "#FFFFFF",
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 19,
  },

  publishingHint: {
    color: "rgba(255,255,255,0.58)",
    marginTop: spacing.xs,
    maxWidth: 230,
  },

  emptyPreview: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },

  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },

  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    lineHeight: 24,
    marginBottom: spacing.xs,
  },

  emptyPreviewText: {
    color: "rgba(255,255,255,0.68)",
    maxWidth: 260,
    fontSize: 13,
    lineHeight: 19,
  },

  postReadinessRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },

  readinessPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },

  readinessText: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 11,
    lineHeight: 14,
  },

  captionCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },

  captionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
  },

  captionLabel: {
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 19,
  },

  captionHelper: {
    color: "rgba(255,255,255,0.44)",
    marginTop: 2,
  },

  captionCounter: {
    color: "rgba(255,255,255,0.46)",
  },

  captionInput: {
    minHeight: 112,
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 21,
    padding: 0,
    textAlignVertical: "top",
  },

  locationCard: {
    minHeight: 42,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },

  locationText: {
    color: "rgba(255,255,255,0.50)",
  },

  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    gap: spacing.sm,
  },

  discardButton: {
    flex: 0.78,
    minHeight: 50,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  discardButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 18,
  },

  postButton: {
    flex: 1.22,
    minHeight: 50,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },

  postButtonLoadingContent: {
    flexDirection: "row",
    alignItems: "center",
  },

  postButtonText: {
    fontSize: 15,
    lineHeight: 19,
  },

  postButtonLoadingText: {
    color: "#000000",
    fontSize: 14,
    lineHeight: 18,
    marginLeft: 6,
  },

  zoomPill: {
    minHeight: 24,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },

  zoomPillText: {
    fontSize: 11,
    lineHeight: 14,
  },

  figmaEditTopLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    pointerEvents: "box-none",
  },

  figmaCloseButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },

  figmaEditTools: {
    alignItems: "center",
    gap: spacing.sm,
  },

  figmaToolButton: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.92,
  },

  figmaEditContent: {
    paddingHorizontal: spacing.md,
  },

  figmaPreviewArea: {
    alignItems: "center",
    marginBottom: spacing.md,
  },

  figmaPreviewCard: {
    width: "52%",
    minWidth: 188,
    maxWidth: 236,
    aspectRatio: 9 / 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },

  figmaRemoveVideoButton: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  figmaVideoFooter: {
    position: "absolute",
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
  },

  figmaVideoTitle: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 15,
  },

  figmaVideoMeta: {
    color: "rgba(255,255,255,0.58)",
    marginTop: 2,
    fontSize: 10,
    lineHeight: 13,
  },

  figmaPublishingCard: {
    width: "78%",
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    alignItems: "center",
  },

  figmaCaptionSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },

  figmaCaptionLabel: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 14,
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },

  figmaCaptionInputWrap: {
    minHeight: 104,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },

  figmaCaptionInput: {
    minHeight: 66,
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 18,
    padding: 0,
    textAlignVertical: "top",
  },

  figmaCaptionCounter: {
    alignSelf: "flex-end",
    color: "rgba(255,255,255,0.42)",
    fontSize: 10,
    lineHeight: 13,
  },

  figmaBottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    gap: spacing.sm,
  },

  figmaDraftButton: {
    flex: 0.78,
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },

  figmaPostButton: {
    flex: 1.22,
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
});
