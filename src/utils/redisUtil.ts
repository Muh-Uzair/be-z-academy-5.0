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

// Every cache group (e.g. "categories") has a version number, and that number
// is part of each key in the group. Clearing a group just increases its
// version: the old copies are never read again and expire on their own.
const getVersionKey = (group: string): string => `${group}:version`;

// FUNCTION
// Returns the group's current version, or null if Redis can't be used.
const getCacheVersion = async (group: string): Promise<string | null> => {
  if (redis.status !== "ready") {
    return null;
  }

  try {
    // A group that was never cleared has no version yet
    return (await redis.get(getVersionKey(group))) ?? "0";
  } catch (error) {
    console.error(`Redis version read failed for ${group}:`, error);
    return null;
  }
};

// FUNCTION
// Returns the cached value, or fetches it from the database and caches it.
export const getOrSetCache = async <T>(
  group: string,
  key: string,
  ttlInSeconds: number,
  getFreshData: () => Promise<T>,
): Promise<T> => {
  // Read before the database, so if the group is cleared while the query is
  // running, the outdated result is saved under the old version.
  const version = await getCacheVersion(group);

  if (version === null) {
    return getFreshData();
  }

  const versionedKey = `${group}:v${version}:${key}`;
  const cachedData = await getFromCache<T>(versionedKey);

  if (cachedData !== null) {
    return cachedData;
  }

  const freshData = await getFreshData();
  // Not awaited: the response shouldn't wait for the cache write
  void setInCache(versionedKey, freshData, ttlInSeconds);

  return freshData;
};

// FUNCTION
// Clears every cached copy in the group. Call it after the database write is
// saved. If Redis is unavailable, the old copies stay until their TTL ends.
export const clearCacheGroup = async (group: string): Promise<void> => {
  if (redis.status !== "ready") {
    console.error(`Redis not ready, cache group ${group} was not cleared`);
    return;
  }

  try {
    await redis.incr(getVersionKey(group));
  } catch (error) {
    console.error(`Redis cache clear failed for ${group}:`, error);
  }
};
