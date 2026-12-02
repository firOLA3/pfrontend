import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = '@pulsefit_cache:';
const memoryCache = new Map<string, any>();

/**
 * Synchronously reads a cached value already hydrated in memory for 0ms initial screen render.
 */
export function getMemoryCache<T>(key: string): T | null {
  return memoryCache.has(key) ? (memoryCache.get(key) as T) : null;
}

/**
 * Reads from memory first, then falls back to AsyncStorage so cold restarts render instantly
 * while fresh network data loads in the background.
 */
export async function getPersistentCache<T>(key: string): Promise<T | null> {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) as T;
  }

  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    memoryCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Writes a value to both the fast in-memory cache and AsyncStorage.
 */
export async function setCache<T>(key: string, value: T): Promise<void> {
  memoryCache.set(key, value);
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota / serialization issues
  }
}

/**
 * Wipes all cached user screens and session state on logout or account deletion.
 */
export async function clearAllCaches(): Promise<void> {
  memoryCache.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch {
    // Ignore cleanup errors
  }
}
