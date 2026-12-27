// How long any cached data lives in Redis. Reading it does not extend this.
export const CACHE_TTL_SECONDS = 60;

// How long a cache group's version lives. Must stay longer than CACHE_TTL_SECONDS,
// so a group's old copies are gone before its version is forgotten.
export const CACHE_VERSION_TTL_SECONDS = 60 * 60;

// The most items a list API returns in one page
export const MAX_PAGE_LIMIT = 100;
