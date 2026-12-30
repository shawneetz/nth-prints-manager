/**
 * form for making a new quote version
 */

"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { formatPeso } from "@/lib/format";
import {
  calculateBaseCost,
  isBelowFloor,
  calculateQuoteTotals,
  calculateSuggestedPrice,
  type ItemInput,
  type Settings,
} from "@/lib/pricing";
import { sendQuote } from "../../actions";

/**
 * common customization lines, offered as buttons
 */
const SUGGESTED_OPTIONS = ["Colour", "Size", "Name or text", "Style", "Material"];
type OptionRow = { key: number; label: string; value: string };
/**
 * key for a line added to a list, always higher than the ones in use
 */
const nextKey = (rows: { key: number }[]) => Math.max(-1, ...rows.map((row) => row.key)) + 1;

/**
 * form values stay as text while typing
 */
type Row = {
  key: number;
  product: string;
  quantity: string;
  hours: string;
  grams: string;
  filament: string;
  orderType: string;
  unitPrice: string;
  options: OptionRow[];
};
/**
 * changes the typed text into numbers
 * customization lines left empty are not saved
 */
const toInput = (row: Row): ItemInput => ({
  product: row.product,
  filament: row.filament,
  orderType: row.orderType,
  quantity: Number(row.quantity),
  hours: Number(row.hours),
  grams: Number(row.grams),
  unitPrice: Number(row.unitPrice),
  options: row.options
    .filter((option) => option.value.trim())
    .map(({ label, value }) => ({ label, value })),
});

/**
 * customization lines of one item, shown to the client under the item name
 */
function OptionFields({
  options,
  onChange,
}: {
  options: OptionRow[];
  onChange: (options: OptionRow[]) => void;
}) {
  const updateOption = (key: number, changes: Partial<OptionRow>) =>
    onChange(options.map((option) => (option.key === key ? { ...option, ...changes } : option)));
  const addOption = (label: string) =>
    onChange([...options, { key: nextKey(options), label, value: "" }]);
  const unusedSuggestions = SUGGESTED_OPTIONS.filter(
    (label) => !options.some((option) => option.label === label),
  );
  return (
    <div className="mt-4" role="group" aria-label="Customization">
      <p className="label">
        Customization <span className="hint">client sees this</span>
      </p>
      {options.length > 0 && (
        <ul className="mb-3 space-y-2">
          {options.map((option) => (
            <li key={option.key} className="flex items-center gap-2">
              <input
                aria-label="Customization name"
                placeholder="Name"
                maxLength={40}
                value={option.label}
                onChange={(event) => updateOption(option.key, { label: event.target.value })}
                className="field !w-2/5 !text-sm"
              />
              <input
                aria-label={option.label || "Customization value"}
                autoFocus={!option.value && !!option.label}
                maxLength={500}
                value={option.value}
                onChange={(event) => updateOption(option.key, { value: event.target.value })}
                className="field min-w-0 flex-1 !text-sm"
              />
              <button
                type="button"
                aria-label={`Remove ${option.label || "customization"}`}
                className="min-h-11 shrink-0 px-2 text-sm underline"
                onClick={() => onChange(options.filter((other) => other.key !== option.key))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {[...unusedSuggestions, "Other"].map((label) => (
          <button
            key={label}
            type="button"
            className="min-h-11 rounded-full border-2 border-graphite/40 px-4 text-sm font-semibold hover:bg-cream"
            onClick={() => addOption(label === "Other" ? "" : label)}
          >
            + {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * starts from the last quote when there is one
 * shows cost, suggested price and net income while typing
 */
export function QuoteBuilder({
  orderId,
  settings,
  canGoBelowMinimum,
  start,
  startExtra,
  startPackaging,
  name,
  version,
}: {
  orderId: number;
  settings: Settings;
  canGoBelowMinimum: boolean;
  start: ItemInput[];
  startExtra: number;
  startPackaging: number;
  name: string;
  version: number;
}) {
  // empty item row
  const blank = (key: number, product = ""): Row => ({
    key,
    product,
    quantity: "1",
    hours: "",
    grams: "",
    filament: Object.keys(settings.filaments)[0],
    orderType: "We design",
    unitPrice: "",
    options: [],
  });
  const [rows, setRows] = useState<Row[]>(() =>
    start.length
      ? start.map((item, key) => ({
          key,
          product: item.product,
          filament: item.filament,
          orderType: item.orderType,
          quantity: String(item.quantity),
          hours: String(item.hours),
          grams: String(item.grams),
          unitPrice: String(item.unitPrice),
          options: (item.options ?? []).map((option, optionKey) => ({ key: optionKey, ...option })),
        }))
      : [blank(0, name)],
  );
  const [extraCharge, setExtraCharge] = useState(String(startExtra));
  const [packagingCost, setPackagingCost] = useState(String(startPackaging));
  // changes one row and keeps the others
  const updateRow = (key: number, changes: Partial<Row>) =>
    setRows((currentRows) =>
      currentRows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );

  const items = rows.map((row) => {
    const input = toInput(row);
    return { ...input, baseCost: calculateBaseCost(input, settings) };
  });
  const hasLowPrice = items.some(
    (item) => item.unitPrice > 0 && isBelowFloor(item.unitPrice, item.baseCost, settings),
  );
  const totals = calculateQuoteTotals(items, Number(extraCharge) || 0, Number(packagingCost) || 0);

  return (
    <ActionForm action={sendQuote} submit={`Save quote V${version}`}>
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="items" value={JSON.stringify(rows.map(toInput))} />
      <div className="space-y-4">
        {rows.map((row, itemIndex) => {
          const item = items[itemIndex];
          const suggestion = calculateSuggestedPrice(item.baseCost, row.orderType, settings);
          const isBelowMinimum =
            item.unitPrice > 0 && isBelowFloor(item.unitPrice, item.baseCost, settings);
          // number input for one field of this row
          const numberField = (
            fieldName: "quantity" | "hours" | "grams" | "unitPrice",
            label: string,
            step = "any",
          ) => (
            <label className="label">
              {label}
              <input
                type="number"
                min={0}
                step={step}
                inputMode="decimal"
                value={row[fieldName]}
                onChange={(event) => updateRow(row.key, { [fieldName]: event.target.value })}
                className="field mt-1.5 font-normal"
              />
            </label>
          );
          return (
            <fieldset key={row.key} className="rounded-card border-2 border-graphite/20 p-4">
              <legend className="spec px-1">Item {itemIndex + 1}</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="label col-span-2">
                  Product
                  <input
                    value={row.product}
                    onChange={(event) => updateRow(row.key, { product: event.target.value })}
                    className="field mt-1.5 font-normal"
                  />
                </label>
                {numberField("quantity", "Quantity", "1")}
                <label className="label">
                  Type
                  <select
                    value={row.orderType}
                    onChange={(event) => updateRow(row.key, { orderType: event.target.value })}
                    className="field mt-1.5 font-normal"
                  >
                    {Object.keys(settings.markups).map((orderType) => (
                      <option key={orderType}>{orderType}</option>
                    ))}
                  </select>
                </label>
                {numberField("hours", "Print hours each")}
                {numberField("grams", "Grams each")}
                <label className="label">
                  Filament
                  <select
                    value={row.filament}
                    onChange={(event) => updateRow(row.key, { filament: event.target.value })}
                    className="field mt-1.5 font-normal"
                  >
                    {Object.keys(settings.filaments).map((filamentName) => (
                      <option key={filamentName}>{filamentName}</option>
                    ))}
                  </select>
                </label>
                {numberField("unitPrice", "Price each (₱)")}
              </div>
              <OptionFields
                options={row.options}
                onChange={(options) => updateRow(row.key, { options })}
              />
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                {item.baseCost > 0 && (
                  <>
                    <span>Cost {formatPeso(item.baseCost)} each</span>
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => updateRow(row.key, { unitPrice: String(suggestion) })}
                    >
                      Use suggested {formatPeso(suggestion)}
                    </button>
                  </>
                )}
                {isBelowMinimum && (
                  <span className="tag bg-blush text-blush-ink">
                    Below your {settings.minMultiplier}× minimum of{" "}
                    {formatPeso(Math.ceil(item.baseCost * settings.minMultiplier))}
                  </span>
                )}
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="ml-auto underline"
                    onClick={() => setRows(rows.filter((otherRow) => otherRow.key !== row.key))}
                  >
                    Remove
                  </button>
                )}
              </div>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="btn-quiet"
          onClick={() => setRows([...rows, blank(nextKey(rows))])}
        >
          Add item
        </button>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Extra charge <span className="hint">client pays</span>
            <input
              name="extra_charge"
              type="number"
              min={0}
              step="any"
              value={extraCharge}
              onChange={(event) => setExtraCharge(event.target.value)}
              className="field mt-1.5 font-normal"
            />
          </label>
          <label className="label">
            Packaging <span className="hint">your cost</span>
            <input
              name="packaging_cost"
              type="number"
              min={0}
              step="any"
              value={packagingCost}
              onChange={(event) => setPackagingCost(event.target.value)}
              className="field mt-1.5 font-normal"
            />
          </label>
        </div>
        <label className="label">
          Note to client <span className="hint">(optional)</span>
          <textarea name="note" rows={2} className="field mt-1.5 font-normal" />
        </label>
        <p className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-live="polite">
          <span className="price !text-lg">{formatPeso(totals.amount)}</span>
          <span>Your cost {formatPeso(totals.cost)}</span>
          <span className="font-semibold">
            {totals.net < 0 ? "Loss" : "Net income"} {formatPeso(totals.net)}
          </span>
        </p>
        {hasLowPrice && !canGoBelowMinimum && (
          <p className="error">A price is below the minimum. Only the master can send it.</p>
        )}
        {hasLowPrice && canGoBelowMinimum && (
          <label className="error flex items-center gap-2">
            <input type="checkbox" name="low_ok" className="size-5 accent-graphite" />
            Send it below our minimum anyway
          </label>
        )}
      </div>
    </ActionForm>
  );
}
