import { createCacheKey } from "../utils/redisUtil";

// All public course caches belong to this group, so they can be cleared together
export const PUBLIC_COURSES_CACHE_GROUP = "courses:public";

export const FEATURED_COURSES_KEY = "featured";
export const TRENDING_COURSES_KEY = "trending";

export const getPublicCoursesKey = (query: Record<string, unknown>): string =>
  createCacheKey("list", query);

export const getPublicCourseDetailsKey = (id: string): string =>
  `details:${id}`;
