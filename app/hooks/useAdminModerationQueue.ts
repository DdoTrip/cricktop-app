/**
 * Inicialización INTENCIONALMENTE one-shot.
 * - NO depende de filter (hay otro effect)
 * - NO depende de videoIds (seed solo una vez)
 */
import { useEffect, useState, useCallback } from "react";

import {
    ModerationFilter,
    ModerationQueueItem,
    moderationQueueEnsureSeeded,
    moderationQueueList,
    moderationQueueApprove,
    moderationQueueHide,
    moderationQueueDelete,
} from "../stores/moderationQueueStore";

import { reportsStore } from "../stores";
import { telemetry } from "../services/telemetry";

/**
 * Hook que expone la cola de moderación al admin.
 * NO contiene UI.
 * NO sabe de navegación.
 * SOLO conecta React <-> Store <-> telemetry.
 */
export function useAdminModerationQueue(videoIds: string[]) {
    /**
     * Estado local de React
     */
    const [items, setItems] = useState<ModerationQueueItem[]>([]);
    const [filter, setFilter] = useState<ModerationFilter>("all");
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<Error | null>(null);

    /**
     * Inicialización (seed del store)
     * Se ejecuta ima sola vez al montar el hook.
     */
    useEffect(() => {
        try {
            moderationQueueEnsureSeeded(videoIds);

            const initialItems = moderationQueueList({
                filter,
                sort: "score_desc",
            });

            setItems(initialItems);
            setLoading(false);

            telemetry.track("admin_moderation_opened", {
                totalItems: initialItems.length,
            });
        } catch (err) {
            setError(err as Error);
            setLoading(false);
        }
        // eslint-disale-next-line react-hooks/exhaustive-deps
    }, []); // <- array vacío = se ejecuta solo una vez

    /**
     * Recalcula la lista cuando cambia el filtro.
     */
    useEffect(() => {
        setItems(
            moderationQueueList({
                filter,
                sort: "score_desc",
            })
        )
    }, [filter]);

    /**
     * Acción: approve
     * (NO afecta al feed)
     */
    const onApprove = useCallback(
        (item: ModerationQueueItem) => {
            moderationQueueApprove(item.id);

            telemetry.track("admin_moderation_action", {
                action: "approve",
                itemId: item.id,
                videoId: item.videoId,
                score: item.score,
                filter,
            });

            setItems(
                moderationQueueList({
                    filter,
                    sort: "score_desc",
                })
            );
        },
        [filter]
    );

    /**
     * Acción: hide
     * SINCRONIZA con el estado REAL del video (reportsStore)
     */
    const onHide = useCallback(
        (item: ModerationQueueItem) => {
            moderationQueueHide(item.id);

            // Reflejamos a acción en el estado REAL del video
            reportsStore.applyModerationForVideo(
                item.videoId,
                "hidden"
            );

            telemetry.track("admin_moderation_action", {
                action: "hide",
                itemId: item.id,
                videoId: item.videoId,
                score: item.score,
                filter,
            });

            setItems(
                moderationQueueList({
                    filter,
                    sort: "score_desc",
                })
            );
        },
        [filter]
    );

    /**
     * Acción: delete
     * SINCRONIZA con el estado REAL del video (reportsStore)
     */
    const onDelete = useCallback(
        (item: ModerationQueueItem) => {
            moderationQueueDelete(item.id);

            // Reflejamos la acción en el estado REAL del video
            reportsStore.applyModerationForVideo(
                item.videoId,
                "deleted"
            );

            telemetry.track("admin_moderation_action", {
                action: "delete",
                itemId: item.id,
                videoId: item.videoId,
                score: item.score,
                filter,
            });

            setItems(
                moderationQueueList({
                    filter,
                    sort: "score_desc",
                })
            );
        },
        [filter]
    );

    return {
        loading,
        error,
        items,
        filter,
        setFilter,
        onApprove,
        onHide,
        onDelete,
    };
}