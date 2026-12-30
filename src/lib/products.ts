/**
 * product rules shared by the quote form and the server
 */

import type { Product } from "./cache";
import { formatPeso } from "./format";
import { roundToCents } from "./pricing";

export const MAXIMUM_QUANTITY = 10000;

/**
 * ready-made products skip the description question
 * custom products need it because the design comes from the customer
 */
export const isReadyMade = (product: Pick<Product, "family"> | undefined) =>
  !!product && product.family !== "custom";

/**
 * returns null when there is no price or the quantity is not valid
 */
export function describeEstimate(product: Pick<Product, "price" | "price_from">, quantity: number) {
  if (product.price === null) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAXIMUM_QUANTITY) return null;
  const total = formatPeso(roundToCents(product.price * quantity));
  return product.price_from
    ? `From ${total} for ${quantity}`
    : `${quantity} × ${formatPeso(product.price)} = ${total}`;
}
