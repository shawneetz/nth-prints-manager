/**
 * pricing formulas used by the quote builder and the server
 */

/**
 * rates and rules edited on the settings page
 * percentages are stored as decimals, 0.1 means 10%
 */
export type Settings = {
  machineRate: number;
  wasteRate: number;
  downPaymentRate: number;
  minMultiplier: number;
  quoteValidDays: number;
  packagingCost: number;
  filaments: Record<string, number>;
  markups: Record<string, { normal: number; small: number }>;
  split: { name: string; rate: number }[];
  paymentDetails: string;
};

/**
 * one product line typed in the quote builder, all values are per piece
 */
export type ItemInput = {
  product: string;
  quantity: number;
  hours: number;
  grams: number;
  filament: string;
  orderType: string;
  unitPrice: number;
};
/**
 * item with its cost saved, so later rate changes do not affect old quotes
 */
export type QuoteItem = ItemInput & { baseCost: number };

/**
 * rounds money to two decimals
 */
export const roundToCents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

/**
 * filament plus machine time for one piece
 * adds the allowance for failed prints
 */
export function calculateBaseCost(
  item: Pick<ItemInput, "hours" | "grams" | "filament">,
  settings: Settings,
) {
  const pricePerGram = settings.filaments[item.filament] ?? settings.filaments.Other ?? 0;
  return roundToCents(
    (item.grams * pricePerGram + item.hours * settings.machineRate) * (1 + settings.wasteRate),
  );
}

/**
 * cost times markup, rounded up to the next 5 pesos
 * items under 100 pesos use the small item markup
 */
export function calculateSuggestedPrice(baseCost: number, orderType: string, settings: Settings) {
  const markup = settings.markups[orderType];
  if (!markup) return 0;
  return (
    Math.ceil(roundToCents(baseCost * (baseCost < 100 ? markup.small : markup.normal)) / 5) * 5
  );
}

/**
 * true when the price is under the minimum multiple of the cost
 */
export const isBelowFloor = (price: number, baseCost: number, settings: Settings) =>
  baseCost > 0 && price < roundToCents(baseCost * settings.minMultiplier);

/**
 * amount is what the client pays
 * cost is what the order costs the business
 * net is the income left after costs
 */
export function calculateQuoteTotals(
  items: QuoteItem[],
  extraCharge: number,
  packagingCost: number,
) {
  const amount = roundToCents(
    items.reduce((total, item) => total + item.unitPrice * item.quantity, 0) + extraCharge,
  );
  const cost = roundToCents(
    items.reduce((total, item) => total + item.baseCost * item.quantity, 0) + packagingCost,
  );
  return { amount, cost, net: roundToCents(amount - cost) };
}
