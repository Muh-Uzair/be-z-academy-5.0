import { getPublicS3Url } from "../services/s3Service";
import type { CategoryWithImageKey } from "../types/categoryType";

export const formatCategoryWithImageUrl = <T extends CategoryWithImageKey>(
  category: T,
): Omit<T, "imageKey"> & { imageUrl: string } => {
  const { imageKey, ...rest } = category;
  return {
    ...rest,
    imageUrl: getPublicS3Url(imageKey),
  };
};
