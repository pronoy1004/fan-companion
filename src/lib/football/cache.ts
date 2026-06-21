import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Two-tier TTL cache: a hot in-memory map plus an on-disk fallback under .cache/.
 * The disk tier survives dev-server restarts (and serverless warm reuse), which
 * is what keeps us under the football-data.org free-tier limit (~10 req/min).
 *
 * Data here changes slowly (standings, fixtures, finished results), so a 30-min
 * default TTL is plenty fresh while collapsing many requests into one fetch.
 */

const CACHE_DIR = path.join(process.cwd(), ".cache");
const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes

interface Entry<T> {
  value: T;
  expiresAt: number;
}

const memory = new Map<string, Entry<unknown>>();

function keyToFile(key: string): string {
  const hash = crypto.createHash("sha1").update(key).digest("hex");
  return path.join(CACHE_DIR, `${hash}.json`);
}

async function readDisk<T>(key: string): Promise<Entry<T> | null> {
  try {
    const raw = await fs.readFile(keyToFile(key), "utf8");
    return JSON.parse(raw) as Entry<T>;
  } catch {
    return null;
  }
}

async function writeDisk<T>(key: string, entry: Entry<T>): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(keyToFile(key), JSON.stringify(entry), "utf8");
  } catch {
    // Disk cache is best-effort; ignore failures (e.g. read-only FS on Vercel).
  }
}

/**
 * Return a cached value or compute, cache, and return it.
 * Both tiers are checked (memory first) and honored only while unexpired.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const now = Date.now();

  const hot = memory.get(key) as Entry<T> | undefined;
  if (hot && hot.expiresAt > now) return hot.value;

  const disk = await readDisk<T>(key);
  if (disk && disk.expiresAt > now) {
    memory.set(key, disk);
    return disk.value;
  }

  const value = await fetcher();
  const entry: Entry<T> = { value, expiresAt: now + (ttlMs || DEFAULT_TTL_MS) };
  memory.set(key, entry);
  await writeDisk(key, entry);
  return value;
}

export const CACHE_TTL = {
  standings: 30 * 60 * 1000,
  matches: 30 * 60 * 1000,
  teams: 24 * 60 * 60 * 1000, // team lists barely change within a season
  matchDetail: 6 * 60 * 60 * 1000, // a finished match never changes
} as const;
