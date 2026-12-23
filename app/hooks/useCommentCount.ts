import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export function useCommentCount(videoId: string, refreshKey?: number) {
  const [count, setCount] = useState<number>(0);

  useEffect(() => {
    if (!videoId) return;

    let isMounted = true;

    const fetchCount = async () => {
      const { count, error } = await supabase
        .from("comments")
        .select("*", { count: "exact", head: true })
        .eq("video_id", videoId);

      if (!error && isMounted && typeof count === "number") {
        setCount(count);
      }
    };

    fetchCount();

    return () => {
      isMounted = false;
    };
  }, [videoId, refreshKey]);

  return count;
}
