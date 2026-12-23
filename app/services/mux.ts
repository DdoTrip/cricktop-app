import { supabase } from "../lib/supabase";

const MUX_PLAYBACK_BASE_URL = "https://stream.mux.com";

export type CreateMuxUploadSuccess = {
  ok: true;
  uploadId: string;
  uploadUrl: string;
};

export type CreateMuxUploadFailure = {
  ok: false;
  message: string;
};

export type CreateMuxUploadResult =
  | CreateMuxUploadSuccess
  | CreateMuxUploadFailure;

export type UploadVideoToMuxDirectUploadParams = {
  uploadUrl: string;
  fileBuffer: ArrayBuffer;
  mimeType: string;
};

export type UploadVideoToMuxDirectUploadSuccess = {
  ok: true;
};

export type UploadVideoToMuxDirectUploadFailure = {
  ok: false;
  message: string;
  status?: number;
};

export type UploadVideoToMuxDirectUploadResult =
  | UploadVideoToMuxDirectUploadSuccess
  | UploadVideoToMuxDirectUploadFailure;

type CreateMuxUploadFunctionResponse = {
  uploadId?: unknown;
  uploadUrl?: unknown;
  error?: unknown;
};

type ValidMuxUploadResponse = {
  uploadId: string;
  uploadUrl: string;
};

export function getMuxPlaybackUrl(playbackId: string | null): string | null {
  const safePlaybackId = playbackId?.trim();

  if (!safePlaybackId) {
    return null;
  }

  return `${MUX_PLAYBACK_BASE_URL}/${safePlaybackId}.m3u8`;
}

function parseMuxUploadResponse(
  value: CreateMuxUploadFunctionResponse | null,
): ValidMuxUploadResponse | null {
  if (
    !value ||
    typeof value.uploadId !== "string" ||
    value.uploadId.trim().length === 0 ||
    typeof value.uploadUrl !== "string" ||
    value.uploadUrl.trim().length === 0
  ) {
    return null;
  }

  return {
    uploadId: value.uploadId,
    uploadUrl: value.uploadUrl,
  };
}

export async function createMuxUpload(): Promise<CreateMuxUploadResult> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("[mux] createMuxUpload getUser error:", userError.message);

    return {
      ok: false,
      message: userError.message,
    };
  }

  if (!user) {
    return {
      ok: false,
      message: "User not authenticated",
    };
  }

  const { data, error } =
    await supabase.functions.invoke<CreateMuxUploadFunctionResponse>(
      "create-mux-upload",
      {
        method: "POST",
      },
    );

  if (error) {
    console.error("[mux] createMuxUpload function error:", error.message);

    return {
      ok: false,
      message: error.message,
    };
  }

  const muxUpload = parseMuxUploadResponse(data ?? null);

  if (!muxUpload) {
    console.error("[mux] createMuxUpload invalid response:", data);

    return {
      ok: false,
      message: "Invalid Mux upload response",
    };
  }

  return {
    ok: true,
    uploadId: muxUpload.uploadId,
    uploadUrl: muxUpload.uploadUrl,
  };
}

export async function uploadVideoToMuxDirectUpload({
  uploadUrl,
  fileBuffer,
  mimeType,
}: UploadVideoToMuxDirectUploadParams): Promise<UploadVideoToMuxDirectUploadResult> {
  try {
    const response = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": mimeType,
      },
      body: fileBuffer,
    });

    if (!response.ok) {
      const responseText = await response.text().catch(() => "");

      console.error("[mux] Direct upload failed:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      });

      return {
        ok: false,
        status: response.status,
        message:
          responseText.trim().length > 0
            ? responseText
            : `Mux upload failed with status ${response.status}`,
      };
    }

    return {
      ok: true,
    };
  } catch (error) {
    console.error("[mux] Direct upload error:", error);

    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not upload video to Mux",
    };
  }
}
