import redis from "../lib/redis";

// The cache is optional: if Redis is down or a command fails, these functions
// log it and let the request carry on with the database.

// FUNCTION
// Builds the same key for the same query, whatever order the params came in.
export const createCacheKey = (
  prefix: string,
  query: Record<string, unknown>,
): string => {
  const sortedEntries = Object.entries(query).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return `${prefix}:${JSON.stringify(sortedEntries)}`;
};

// FUNCTION
// Returns the cached value, or null on a cache miss.
export const getFromCache = async <T>(key: string): Promise<T | null> => {
  // Skip straight to the database instead of waiting for a reconnect
  if (redis.status !== "ready") {
    return null;
  }

  try {
    const cachedValue = await redis.get(key);
    return cachedValue ? (JSON.parse(cachedValue) as T) : null;
  } catch (error) {
    console.error(`Redis cache read failed for ${key}:`, error);
    return null;
  }
};

// FUNCTION
export const setInCache = async (
  key: string,
  value: unknown,
  ttlInSeconds: number,
): Promise<void> => {
  if (redis.status !== "ready") {
    return;
  }

  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlInSeconds);
  } catch (error) {
    console.error(`Redis cache write failed for ${key}:`, error);
  }
};
