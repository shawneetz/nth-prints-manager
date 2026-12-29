/**
 * product list cache and request limits
 * keeps the public pages fast without asking the database on every visit
 */

import "server-only";
import { Redis } from "ioredis";
import { sql } from "./db";

export type Product = {
  id: number;
  slug: string;
  name: string;
  family: "cute" | "frames" | "desk" | "custom";
  spec: string;
  price: number | null;
  price_from: boolean;
  price_unit: string;
  badge: string;
  photo: string | null;
  active: boolean;
  sort: number;
};

const PRODUCTS_KEY = "nth:products:v1";
const TEN_MINUTES = 10 * 60 * 1000;
/**
 * kept on globalThis so page code and startup code share one connection and timer
 */
const sharedState = globalThis as unknown as {
  nthRedis?: Redis | null;
  nthProducts?: { at: number; rows: Product[] };
  nthTimer?: NodeJS.Timeout;
};

/**
 * returns the Redis client, or null when it is not set up or disconnected
 */
function getRedis() {
  if (sharedState.nthRedis === undefined) {
    sharedState.nthRedis = process.env.REDIS_URL
      ? new Redis(process.env.REDIS_URL, {
          maxRetriesPerRequest: 1,
          connectTimeout: 2000,
          commandTimeout: 1000,
        })
      : null;
    sharedState.nthRedis?.on("error", () => {}); // memory is used when Redis is down
  }
  // skips Redis while disconnected so visitors do not wait for a timeout
  return sharedState.nthRedis &&
    ["reconnecting", "close", "end"].includes(sharedState.nthRedis.status)
    ? null
    : sharedState.nthRedis;
}

/**
 * loads all active products and saves the full list in memory and Redis
 */
export async function refreshProducts() {
  const products = [
    ...(await sql<Product[]>`select * from products where active order by sort, id`),
  ];
  sharedState.nthProducts = { at: Date.now(), rows: products };
  // kept for twice the refresh time in case one refresh fails
  await getRedis()
    ?.set(PRODUCTS_KEY, JSON.stringify(products), "PX", TEN_MINUTES * 2)
    .catch(() => {});
  return products;
}

/**
 * looks in Redis first, then memory, then the database
 */
export async function getProducts(): Promise<Product[]> {
  const cachedProducts = await getRedis()
    ?.get(PRODUCTS_KEY)
    .catch(() => null);
  if (cachedProducts) return JSON.parse(cachedProducts);
  if (sharedState.nthProducts && Date.now() - sharedState.nthProducts.at < TEN_MINUTES)
    return sharedState.nthProducts.rows;
  return refreshProducts();
}

/**
 * loads the products now and again every 10 minutes
 */
export function startProductRefresh() {
  const refreshSafely = () =>
    refreshProducts().catch((error) => console.error("Product refresh failed:", error.message));
  clearInterval(sharedState.nthTimer);
  sharedState.nthTimer = setInterval(refreshSafely, TEN_MINUTES);
  return refreshSafely();
}

/**
 * counts tries within a time window
 * returns true while under the limit
 * allows everyone when Redis is down
 */
export async function underLimit(limitName: string, maximumCount: number, seconds: number) {
  const redisClient = getRedis();
  if (!redisClient) return true;
  try {
    const key = `nth:limit:${limitName}`;
    const [[, count]] = (await redisClient.multi().incr(key).expire(key, seconds, "NX").exec()) as [
      [null, number],
    ];
    return count <= maximumCount;
  } catch {
    return true;
  }
}
