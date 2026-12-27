import { createCacheKey } from "../utils/redisUtil";

// All public review caches belong to this group, so they can be cleared together
export const PUBLIC_REVIEWS_CACHE_GROUP = "reviews:public";

export const getReviewsKey = (query: Record<string, unknown>): string =>
  createCacheKey("list", query);

export const getReviewDetailsKey = (id: string): string => `details:${id}`;
