import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Image, StyleSheet, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";

import { iconSize, opacity } from "../../theme/tokens";

import { HapticTab } from "../haptic-tab";
import { supabase } from "../../lib/supabase";

import InicioIcon from "../../assets/iconsNav/inicio.svg";
import BuscarIcon from "../../assets/iconsNav/buscar.svg";
import CalendarioIcon from "../../assets/iconsNav/calendario.svg";
import NotificacionesIcon from "../../assets/iconsNav/notificaciones.svg";
import MensajesIcon from "../../assets/iconsNav/mensajes.svg";

type RouteName =
  | "index"
  | "search"
  | "calendar"
  | "notifications"
  | "messages"
  | "profile";

type FloatingTabItem = {
  name: RouteName;
  path: string;
};

const FLOATING_TABS: FloatingTabItem[] = [
  {
    name: "index",
    path: "/(tabs)",
  },
  {
    name: "search",
    path: "/(tabs)/search",
  },
  {
    name: "calendar",
    path: "/(tabs)/calendar",
  },
  {
    name: "notifications",
    path: "/(tabs)/notifications",
  },
  {
    name: "messages",
    path: "/(tabs)/messages",
  },
  {
    name: "profile",
    path: "/(tabs)/profile",
  },
];

const defaultAvatar = require("../../assets/avatar/default.png");

const inactiveColor = "rgba(255,255,255,0.75)";
const activeColor = "#BDFD00";

const blurTint = "dark";
const blurIntensity = 50;

const baseBackground = "rgba(0,0,0,0.55)";
const borderColor = "rgba(255,255,255,0.12)";

function getIconByRoute(routeName: RouteName) {
  switch (routeName) {
    case "index":
      return InicioIcon;
    case "search":
      return BuscarIcon;
    case "calendar":
      return CalendarioIcon;
    case "notifications":
      return NotificacionesIcon;
    case "messages":
      return MensajesIcon;
    default:
      return null;
  }
}

function useViewerAvatar() {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const lastLoadedUserIdRef = useRef<string | null>(null);

  const loadProfileAvatar = useCallback(async (providedUserId?: string) => {
    let userId = providedUserId ?? null;

    if (!userId) {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        setAvatarUrl(null);
        lastLoadedUserIdRef.current = null;
        return;
      }

      userId = user?.id ?? null;
    }

    if (!userId) {
      setAvatarUrl(null);
      lastLoadedUserIdRef.current = null;
      return;
    }

    lastLoadedUserIdRef.current = userId;

    const { data, error } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", userId)
      .maybeSingle();

    if (lastLoadedUserIdRef.current !== userId) {
      return;
    }

    if (error) {
      setAvatarUrl(null);
      return;
    }

    setAvatarUrl(data?.avatar_url ?? null);
  }, []);

  useEffect(() => {
    void loadProfileAvatar();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user?.id ?? null;

      if (!nextUserId) {
        lastLoadedUserIdRef.current = null;
        setAvatarUrl(null);
        return;
      }

      void loadProfileAvatar(nextUserId);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadProfileAvatar]);

  return {
    avatarUrl,
    loadProfileAvatar,
  };
}

function PillAvatar({
  avatarUrl,
  isFocused,
}: {
  avatarUrl: string | null;
  isFocused: boolean;
}) {
  return (
    <View
      style={[
        styles.avatarRing,
        {
          borderColor: isFocused ? activeColor : "transparent",
        },
      ]}
    >
      <Image
        key={avatarUrl ?? "default-avatar"}
        source={avatarUrl ? { uri: avatarUrl } : defaultAvatar}
        style={styles.avatar}
        resizeMode="cover"
      />
    </View>
  );
}

function PillIcon({
  routeName,
  isFocused,
}: {
  routeName: RouteName;
  isFocused: boolean;
}) {
  const Icon = getIconByRoute(routeName);

  return (
    <View style={styles.iconWrap}>
      {Icon ? (
        <Icon
          width={iconSize.md}
          height={iconSize.md}
          color={isFocused ? activeColor : inactiveColor}
          opacity={isFocused ? 1 : opacity.muted}
        />
      ) : null}
    </View>
  );
}

export function PillTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  const { avatarUrl, loadProfileAvatar } = useViewerAvatar();

  useEffect(() => {
    const focusedRouteName = state.routes[state.index]?.name;

    if (focusedRouteName === "profile") {
      void loadProfileAvatar();
    }
  }, [loadProfileAvatar, state.index, state.routes]);

  const bottomOffset = useMemo(() => {
    return insets.bottom + 8;
  }, [insets.bottom]);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.root, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.backgroundLayer,
          { backgroundColor: baseBackground, borderColor },
        ]}
      >
        <BlurView
          intensity={blurIntensity}
          tint={blurTint}
          style={styles.blurLayer}
        >
          {state.routes.map((route, index) => {
            const routeName = route.name as RouteName;
            const isFocused = state.index === index;
            const { options } = descriptors[route.key];

            const onPress = () => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: "tabLongPress",
                target: route.key,
              });
            };

            return (
              <HapticTab
                key={route.key}
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.tabButton}
              >
                {routeName === "profile" ? (
                  <PillAvatar avatarUrl={avatarUrl} isFocused={isFocused} />
                ) : (
                  <PillIcon routeName={routeName} isFocused={isFocused} />
                )}
              </HapticTab>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

export function PillTabBarOverlay({
  activeRouteName = "profile",
}: {
  activeRouteName?: RouteName;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { avatarUrl } = useViewerAvatar();

  const bottomOffset = useMemo(() => {
    return insets.bottom + 8;
  }, [insets.bottom]);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.root, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.backgroundLayer,
          { backgroundColor: baseBackground, borderColor },
        ]}
      >
        <BlurView
          intensity={blurIntensity}
          tint={blurTint}
          style={styles.blurLayer}
        >
          {FLOATING_TABS.map((tab) => {
            const isFocused = activeRouteName === tab.name;

            const onPress = () => {
              router.push(tab.path as any);
            };

            return (
              <HapticTab
                key={tab.name}
                accessibilityState={isFocused ? { selected: true } : {}}
                onPress={onPress}
                style={styles.tabButton}
              >
                {tab.name === "profile" ? (
                  <PillAvatar avatarUrl={avatarUrl} isFocused={isFocused} />
                ) : (
                  <PillIcon routeName={tab.name} isFocused={isFocused} />
                )}
              </HapticTab>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  backgroundLayer: {
    width: "88%",
    maxWidth: 420,
    height: 56,
    borderRadius: 999,
    borderWidth: 1,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
    overflow: "hidden",
  },
  blurLayer: {
    flex: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
});
