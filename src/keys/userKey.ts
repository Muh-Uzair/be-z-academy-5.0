import { createCacheKey } from "../utils/redisUtil";

export const PUBLIC_INSTRUCTORS_CACHE_GROUP = "instructors:public";

export const getPublicInstructorsKey = (
  query: Record<string, unknown>,
): string => createCacheKey("list", query);
