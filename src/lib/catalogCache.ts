import type { Branch, CoverageArea, FaqItem, ServiceCategory, ServiceItem } from '../types/domain';

interface CacheEntry<T> {
  value?: T;
  promise?: Promise<T>;
  expiresAt: number;
}

const TTL_MS = 60_000;
const cache = new Map<string, CacheEntry<unknown>>();

async function cachedJson<T>(url: string): Promise<T> {
  const now = Date.now();
  const existing = cache.get(url) as CacheEntry<T> | undefined;
  if (existing?.value !== undefined && existing.expiresAt > now) {
    return existing.value;
  }
  if (existing?.promise && existing.expiresAt > now) {
    return existing.promise;
  }

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    })
    .then((data) => {
      cache.set(url, { value: data, expiresAt: Date.now() + TTL_MS });
      return data;
    })
    .catch((err) => {
      cache.delete(url);
      throw err;
    });

  cache.set(url, { promise, expiresAt: now + TTL_MS });
  return promise;
}

export function getCachedCategories() {
  return cachedJson<{ categories: ServiceCategory[] }>('/api/v1/catalog/categories');
}

export function getCachedServices() {
  return cachedJson<{ services: ServiceItem[] }>('/api/v1/catalog/services');
}

export function getCachedCoverage() {
  return cachedJson<{ branches: Branch[]; coverageAreas: CoverageArea[] }>('/api/v1/catalog/coverage');
}

export function getCachedFaqs() {
  return cachedJson<{ faqs: FaqItem[] }>('/api/v1/catalog/faqs');
}
