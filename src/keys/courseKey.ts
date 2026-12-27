import { createCacheKey } from "../utils/redisUtil";

// Every public course list key starts with this
export const PUBLIC_COURSES_KEY_PREFIX = "courses:public";

export const getPublicCoursesKey = (query: Record<string, unknown>): string =>
  createCacheKey(PUBLIC_COURSES_KEY_PREFIX, query);
