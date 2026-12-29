/**
 * settings page of the back office
 */

import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { requirePartner } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { saveSettings } from "../actions";

export const metadata: Metadata = { title: "Settings" };
/**
 * changes 0.1 into 10
 */
const toPercent = (rate: number) => Math.round(rate * 10000) / 100;
/**
 * number input with a label
 */
const NumberField = ({ name, label, value }: { name: string; label: string; value: number }) => (
  <label className="label">
    {label}
    <input
      name={name}
      type="number"
      step="any"
      min="0"
      defaultValue={value}
      className="field mt-1.5 font-normal"
    />
  </label>
);

/**
 * edits the rates, rules, profit split and payment details
 */
export default async function SettingsPage() {
  await requirePartner();
  const settings = await getSettings();
  const gridClasses = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
  return (
    <div className="max-w-4xl">
      <h1 className="mb-2 text-3xl">Settings</h1>
      <p className="mb-6 text-muted">
        Changes apply to new quotes. Quotes already sent keep their numbers.
      </p>
      <ActionForm action={saveSettings} submit="Save settings">
        <div className="space-y-5">
          <section className="card">
            <h2 className="mb-4 text-lg">Payment details</h2>
            <label className="label">
              Shown to clients after they approve a quote
              <textarea
                name="paymentDetails"
                rows={3}
                defaultValue={settings.paymentDetails}
                placeholder="GCash name and number, or bank details"
                className="field mt-1.5 font-normal"
              />
            </label>
          </section>
          <section className="card">
            <h2 className="mb-4 text-lg">Costs and rules</h2>
            <div className={gridClasses}>
              <NumberField
                name="machineRate"
                label="Machine time (₱ per hour)"
                value={settings.machineRate}
              />
              <NumberField
                name="wasteRate"
                label="Failed prints and waste (%)"
                value={toPercent(settings.wasteRate)}
              />
              <NumberField
                name="packagingCost"
                label="Packaging (₱ per order)"
                value={settings.packagingCost}
              />
              <NumberField
                name="downPaymentRate"
                label="Down payment (%)"
                value={toPercent(settings.downPaymentRate)}
              />
              <NumberField
                name="minMultiplier"
                label="Minimum price (× cost)"
                value={settings.minMultiplier}
              />
              <NumberField
                name="quoteValidDays"
                label="Quote is good for (days)"
                value={settings.quoteValidDays}
              />
            </div>
          </section>
          <section className="card">
            <h2 className="mb-4 text-lg">Filament (₱ per gram)</h2>
            <div className={gridClasses}>
              {Object.entries(settings.filaments).map(([filamentName, price]) => (
                <NumberField
                  key={filamentName}
                  name={`filament:${filamentName}`}
                  label={filamentName}
                  value={price}
                />
              ))}
            </div>
          </section>
          <section className="card">
            <h2 className="mb-4 text-lg">Markup (× cost)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(settings.markups).flatMap(([orderType, markup]) => [
                <NumberField
                  key={`${orderType}n`}
                  name={`normal:${orderType}`}
                  label={orderType}
                  value={markup.normal}
                />,
                <NumberField
                  key={`${orderType}s`}
                  name={`small:${orderType}`}
                  label={`${orderType}, if cost is under ₱100`}
                  value={markup.small}
                />,
              ])}
            </div>
          </section>
          <section className="card">
            <h2 className="mb-4 text-lg">Net income split (%)</h2>
            <div className={gridClasses}>
              {settings.split.map((share, shareIndex) => (
                <NumberField
                  key={share.name}
                  name={`split:${shareIndex}`}
                  label={share.name}
                  value={toPercent(share.rate)}
                />
              ))}
            </div>
          </section>
        </div>
      </ActionForm>
    </div>
  );
}
