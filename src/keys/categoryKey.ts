import { createCacheKey } from "../utils/redisUtil";

// All category caches belong to this group, so they can be cleared together
export const CATEGORIES_CACHE_GROUP = "categories";

export const TOP_CATEGORIES_KEY = "top";

export const getCategoriesKey = (query: Record<string, unknown>): string =>
  createCacheKey("list", query);

export const getCategoryDetailsKey = (id: string): string => `details:${id}`;
