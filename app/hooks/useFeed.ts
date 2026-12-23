import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ViewToken } from "react-native";
import { telemetry } from "../services/telemetry";
import { reportsStore } from "../stores";
import type { ModerationState } from "../stores";

/**
 * Hook encargado de aislar TODA la lógica del feed.
 * React-safe, determinista, sin backend.
 */
export function useFeed<T extends { id: string }>(initialFeed: T[]) {
  /**
   * Feed base INMUTABLE
   */
  const [baseFeed, setBaseFeed] = useState<T[]>(initialFeed);

  /**
   * Sincronizar cuando cambian los ports reales
   */
  useEffect(() => {
    setBaseFeed(initialFeed);
  }, [initialFeed]);

  /**
   * Índice activo (state -> render)
   */
  const [activeIndex, setActiveIndex] = useState(0);

  /**
   * Refs de control (NO provocan renders)
   */
  const activeIndexRef = useRef(0);
  const prevActiveIndexRef = useRef(0);

  /**
   * Sincronizar state -> ref
   */
  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  /**
   * Config FlatList
   */
  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80,
  });

  /**
   * Snapshot REAL de moderación
   */
  const [moderationSnapshot, setModerationSnapshot] = useState<
    Record<string, ModerationState>
  >({});

  /**
   * ID del video que fue moderado mientras estaba activo
   */
  const [justModeratedVideoId, setJustModeratedVideoId] = useState<
    string | null
  >(null);

  /**
   * Suscripción ÚNICA al reportsStore
   */
  useEffect(() => {
    const unsubscribe = reportsStore.subscribe(() => {
      setModerationSnapshot(reportsStore.listResolvedModerations());
    });

    // snapshot inicial
    setModerationSnapshot(reportsStore.listResolvedModerations());
    return unsubscribe;
  }, []);

  /**
   * IDs bloqueados (solo hidden | deleted)
   */
  const blockedIds = useMemo(() => {
    const ids = new Set<string>();

    Object.entries(moderationSnapshot).forEach(([id, state]) => {
      if (state === "hidden" || state === "deleted") {
        ids.add(id);
      }
    });

    return ids;
  }, [moderationSnapshot]);

  /**
   * Feed visible FINAL
   */
  const feedData = useMemo(() => {
    return blockedIds.size
      ? baseFeed.filter((item) => !blockedIds.has(item.id))
      : baseFeed;
  }, [baseFeed, blockedIds]);

  /**
   * Detecta si el item activo fue moderado
   */
  useEffect(() => {
    const currentItem = feedData[activeIndexRef.current];
    if (!currentItem) return;

    const state = moderationSnapshot[currentItem.id];
    if (!state) return;

    if (
      (state === "hidden" || state === "deleted") &&
      justModeratedVideoId !== currentItem.id
    ) {
      setJustModeratedVideoId(currentItem.id);

      telemetry.track("feed_item_auto_skipped_due_to_moderation", {
        videoId: currentItem.id,
        moderationState: state,
      });
    }
  }, [moderationSnapshot, feedData, justModeratedVideoId]);

  /**
   * Ajuste de índice si desaparece el activo
   */
  useEffect(() => {
    if (feedData.length === 0) {
      prevActiveIndexRef.current = 0;
      activeIndexRef.current = 0;
      setActiveIndex(0);
      return;
    }

    if (activeIndexRef.current > feedData.length - 1) {
      const next = feedData.length - 1;
      prevActiveIndexRef.current = next;
      activeIndexRef.current = next;
      setActiveIndex(next);
    }
  }, [feedData]);

  /**
   * Callback FlatList
   */
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (!viewableItems.length) return;

      const nextIndex = viewableItems[0].index;
      if (nextIndex === null) return;

      const currentIndex = activeIndexRef.current;

      // No hay cambio real -> NO HACER NADA
      if (nextIndex === currentIndex) return;

      telemetry.track("feed_active_index_changed", {
        prevIndex: currentIndex,
        nextIndex,
      });

      prevActiveIndexRef.current = currentIndex;
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
    },
    [],
  );

  return {
    feedData,
    activeIndex,
    onViewableItemsChanged,
    viewabilityConfig,
    justModeratedVideoId,
  };
}
