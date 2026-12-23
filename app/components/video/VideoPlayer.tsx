import React, { useEffect, useRef, useState, useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Video, ResizeMode, type AVPlaybackStatus } from "expo-av";

import { useTheme } from "../../hooks/useTheme";
import { telemetry } from "../../services/telemetry";

type VideoSource = number | { uri: string };

type VideoPlayerProps = {
  source?: VideoSource;
  muted?: boolean;
  shouldLoop?: boolean;

  /**
   * UX - control global de reproducción
   * (focus + foreground)
   */
  shouldPlay: boolean;
};

export function VideoPlayer({
  source,
  muted = true,
  shouldLoop = true,
  shouldPlay,
}: VideoPlayerProps) {
  const { colors } = useTheme();

  const videoRef = useRef<Video | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);

  /**
   * Refs de observabilidad (no provocan renders)
   */
  const wasPlayingRef = useRef(false);
  const endReportedRef = useRef(false);

  /**
   * Importante para memoria:
   * Solo montamos el reproductor real cuando el item debe reproducirse.
   * Si dejamos <Video /> montado en items inactivos del FlatList,
   * Android puede bufferizar/decodificar varios videos y quedarse sin memoria.
   */
  const shouldRenderVideo = Boolean(source) && shouldPlay;

  const unloadVideo = useCallback(async () => {
    try {
      await videoRef.current?.stopAsync();
      await videoRef.current?.unloadAsync();
    } catch {
      // Silencioso: unload puede fallar si el video ya fue desmontado.
    } finally {
      videoRef.current = null;
      wasPlayingRef.current = false;
      endReportedRef.current = false;
      setIsReady(false);
      setHasEnded(false);
    }
  }, []);

  /**
   * Limpieza al desmontar el componente.
   */
  useEffect(() => {
    return () => {
      void unloadVideo();
    };
  }, [unloadVideo]);

  /**
   * Si el item deja de estar activo, descargamos el video de memoria.
   */
  useEffect(() => {
    if (!shouldRenderVideo) {
      void unloadVideo();
    }
  }, [shouldRenderVideo, unloadVideo]);

  const safePlay = useCallback(async () => {
    try {
      await videoRef.current?.playAsync();
    } catch {
      // Silencioso: evitamos crashes por estados intermedios.
    }
  }, []);

  const safePause = useCallback(async () => {
    try {
      await videoRef.current?.pauseAsync();
    } catch {
      // Silencioso.
    }
  }, []);

  const safeRestart = useCallback(async () => {
    try {
      if (!videoRef.current) return;

      await videoRef.current.setPositionAsync(0);
      await videoRef.current.playAsync();
    } catch {
      // Silencioso.
    }
  }, []);

  /**
   * Fuente única de verdad para playback.
   */
  const shouldPlayFinal = shouldRenderVideo && isReady && !hasError;

  useEffect(() => {
    if (!videoRef.current) return;

    if (shouldPlayFinal) {
      if (!wasPlayingRef.current) {
        telemetry.track("video_play");
        wasPlayingRef.current = true;
      }

      if (hasEnded) {
        safeRestart();
        setHasEnded(false);
        endReportedRef.current = false;
      } else {
        safePlay();
      }

      return;
    }

    if (wasPlayingRef.current) {
      telemetry.track("video_pause");
      wasPlayingRef.current = false;
    }

    safePause();
  }, [shouldPlayFinal, hasEnded, safePlay, safePause, safeRestart]);

  if (!source || !shouldRenderVideo) {
    return (
      <View
        style={[
          styles.placeholder,
          {
            backgroundColor: colors.background.card,
          },
        ]}
      >
        <Text
          style={[styles.placeholderText, { color: colors.text.secondary }]}
        >
          Loading video...
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background.card }]}
    >
      <Video
        ref={(ref) => {
          videoRef.current = ref;
        }}
        style={styles.video}
        source={source}
        resizeMode={ResizeMode.COVER}
        isMuted={muted}
        shouldPlay={false}
        isLooping={shouldLoop}
        progressUpdateIntervalMillis={1000}
        onLoad={() => {
          setHasError(false);
        }}
        onReadyForDisplay={() => {
          setIsReady(true);
          telemetry.track("video_status", { ready: true });
        }}
        onError={(error) => {
          setHasError(true);
          telemetry.track("video_error", {
            message: String(error),
          });
        }}
        onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
          if (!status.isLoaded) return;

          if (status.didJustFinish && !endReportedRef.current) {
            telemetry.track("video_end");
            endReportedRef.current = true;
            setHasEnded(true);
          }
        }}
      />

      {hasError ? (
        <View style={styles.overlay}>
          <Text style={[styles.errorText, { color: colors.text.primary }]}>
            Error loading video
          </Text>
        </View>
      ) : null}

      {!isReady && !hasError ? (
        <View style={styles.overlay}>
          <Text style={[styles.loadingText, { color: colors.text.secondary }]}>
            Loading...
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  video: {
    flex: 1,
  },

  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  placeholderText: {
    opacity: 0.55,
  },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },

  errorText: {
    opacity: 0.9,
  },

  loadingText: {
    opacity: 0.6,
  },
});
