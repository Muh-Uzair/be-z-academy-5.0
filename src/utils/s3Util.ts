import { env } from "../lib/env";
import { MIME_TYPE_TO_EXTENSION } from "../constants/s3Constant";

export const buildS3ObjectKey = (
  folder: string,
  fileName: string,
  fileType: string,
  uniqueId: string,
): string => {
  const baseName = fileName.replace(/\.[^/.]+$/, "");
  const extension = MIME_TYPE_TO_EXTENSION[fileType];

  return `${folder}/${uniqueId}-${baseName}.${extension}`;
};

export const getPublicS3Url = (key: string): string => {
  if (!key || typeof key !== "string") {
    return "";
  }

  // Path-style URLs support dotted bucket names with S3 TLS certificates.
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");

  return `https://s3.${env.AWS_REGION}.amazonaws.com/${env.AWS_S3_BUCKET_NAME}/${encodedKey}`;
};
