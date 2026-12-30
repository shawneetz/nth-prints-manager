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
 * one customization line the client sees, like Colour and Mint
 */
export type ItemOption = { label: string; value: string };

/**
 * one product line typed in the quote builder, all values are per piece
 * options is missing in quotes made before customization was added
 */
export type ItemInput = {
  product: string;
  quantity: number;
  hours: number;
  grams: number;
  filament: string;
  orderType: string;
  unitPrice: number;
  options?: ItemOption[];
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

type ComparedItem = Pick<ItemInput, "product" | "quantity" | "unitPrice" | "options">;

/**
 * finds what is different from the previous quote, one result per item
 * items are matched by name, repeated names are matched in order
 */
export function compareItems(items: ComparedItem[], previousItems: ComparedItem[]) {
  const unmatchedItems = [...previousItems];
  return items.map((item) => {
    const matchIndex = unmatchedItems.findIndex((other) => other.product === item.product);
    const previous = matchIndex >= 0 ? unmatchedItems.splice(matchIndex, 1)[0] : undefined;
    const previousOptions = previous?.options ?? [];
    return {
      isNew: previousItems.length > 0 && !previous,
      isPriceChanged:
        !!previous &&
        (previous.quantity !== item.quantity || previous.unitPrice !== item.unitPrice),
      // nothing is marked when the previous quote had no customization to compare with
      changedOptions: previousOptions.length
        ? (item.options ?? []).filter(
            (option) =>
              !previousOptions.some(
                (other) => other.label === option.label && other.value === option.value,
              ),
          )
        : [],
    };
  });
}
