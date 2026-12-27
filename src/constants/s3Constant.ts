export const MIME_TYPE_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export const ALLOWED_IMAGE_FILE_TYPES = ["image/jpeg", "image/png"] as const;
export const ALLOWED_VIDEO_FILE_TYPES = ["video/mp4", "video/webm"] as const;

export const PRESIGNED_POST_EXPIRES_IN_SECONDS = 900;
export const PRESIGNED_GET_DEFAULT_EXPIRES_IN_SECONDS = 3600;
