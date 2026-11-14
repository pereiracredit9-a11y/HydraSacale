import { createHash } from 'node:crypto';

// Shared by short-lived clients in the same worker; never mix credentials.
const reads = new Map();
const scopeOf = credential => createHash('sha256').update(credential).digest('hex');
export function invalidarLeituras(credential) {
  const scope = scopeOf(credential);
  for (const [key, entry] of reads) if (entry.scope === scope) reads.delete(key);
}
export function cachedRead(credential, url, ttl, fetcher) {
  const key = createHash('sha256').update(credential + '\n' + url).digest('hex');
  const now = Date.now();
  const cached = reads.get(key);
  if (cached && (cached.pending || cached.until > now)) return cached.promise.then(structuredClone);
  for (const [k, v] of reads) if (!v.pending && v.until <= now) reads.delete(k);
  if (reads.size > 500) reads.delete(reads.keys().next().value);
  const entry = { pending: true, until: 0, promise: null, scope: scopeOf(credential) };
  entry.promise = Promise.resolve().then(fetcher).then(value => {
    entry.pending = false;
    entry.until = Date.now() + ttl;
    return value;
  }, error => { reads.delete(key); throw error; });
  reads.set(key, entry);
  return entry.promise.then(structuredClone);
}

export function retrySeconds(headers, data, now = Date.now()) {
  const header = headers.get('retry-after');
  let value = header === null ? NaN : Number(header);
  if (!Number.isFinite(value) && header) value = (Date.parse(header) - now) / 1000;
  if (!Number.isFinite(value)) value = Number(data?.details?.retryAfterSeconds ?? data?.retryAfter);
  if (!Number.isFinite(value) || value <= 0) value = 60;
  return Math.max(1, Math.ceil(value));
}
