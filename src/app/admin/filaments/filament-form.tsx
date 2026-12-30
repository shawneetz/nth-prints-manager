/**
 * form for adding, editing or removing one filament color
 */

"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import type { Filament } from "@/lib/filaments";
import { removeFilament, saveFilament } from "./actions";

const MAXIMUM_COLORS = 4;

/**
 * text field that suggests names already in the list
 */
const SuggestField = ({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: string[];
}) => (
  <label className="label">
    {label}
    <input
      name={name}
      required
      defaultValue={value}
      list={`${name}-options`}
      autoComplete="off"
      className="field mt-1.5 font-normal"
    />
    <datalist id={`${name}-options`}>
      {options.map((option) => (
        <option key={option} value={option} />
      ))}
    </datalist>
  </label>
);

/**
 * adds a new color when no filament is given
 */
export function FilamentForm({
  filament,
  brands,
  materials,
  variants,
  onRemoved,
}: {
  filament?: Filament;
  brands: string[];
  materials: string[];
  variants: string[];
  onRemoved: () => void;
}) {
  const [hexes, setHexes] = useState(filament?.hexes ?? ["#26282c"]);
  return (
    <>
      <ActionForm action={saveFilament} submit={filament ? "Save" : "Add color"}>
        <input type="hidden" name="id" value={filament?.id ?? ""} />
        <div className="grid gap-3 sm:grid-cols-2">
          <SuggestField name="brand" label="Brand" value={filament?.brand} options={brands} />
          <SuggestField
            name="material"
            label="Material"
            value={filament?.material}
            options={materials}
          />
          <SuggestField
            name="variant"
            label="Variant"
            value={filament?.variant}
            options={variants}
          />
          <label className="label">
            Color name
            <input
              name="color"
              required
              defaultValue={filament?.color}
              className="field mt-1.5 font-normal"
            />
          </label>
        </div>
        <fieldset className="mt-3">
          <legend className="label">
            Swatch <span className="hint">up to {MAXIMUM_COLORS} for multicolor</span>
          </legend>
          <div className="flex flex-wrap items-center gap-3">
            {hexes.map((hex, index) => (
              <input
                key={index}
                name="hex"
                type="color"
                aria-label={`Swatch color ${index + 1}`}
                value={hex}
                onChange={(event) =>
                  setHexes(hexes.map((old, i) => (i === index ? event.target.value : old)))
                }
                className="h-11 w-14 cursor-pointer"
              />
            ))}
            {hexes.length < MAXIMUM_COLORS && (
              <button
                type="button"
                className="py-2 text-sm underline"
                onClick={() => setHexes([...hexes, "#ffffff"])}
              >
                Add another
              </button>
            )}
            {hexes.length > 1 && (
              <button
                type="button"
                className="py-2 text-sm underline"
                onClick={() => setHexes(hexes.slice(0, -1))}
              >
                Remove last
              </button>
            )}
          </div>
        </fieldset>
        <label className="label mt-3">
          Notes <span className="hint">(optional)</span>
          <input
            name="notes"
            maxLength={300}
            defaultValue={filament?.notes}
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            name="available"
            defaultChecked={filament?.available ?? true}
            className="size-5 accent-graphite"
          />
          Available
        </label>
      </ActionForm>
      {filament && (
        <ActionForm
          action={async (formData) => {
            const result = await removeFilament(formData);
            if (result?.ok) onRemoved();
            return result;
          }}
          submit="Remove from list"
          quiet
          confirm={`Remove ${filament.variant} ${filament.color} from the list? This cannot be undone.`}
        >
          <input type="hidden" name="id" value={filament.id} />
        </ActionForm>
      )}
    </>
  );
}
