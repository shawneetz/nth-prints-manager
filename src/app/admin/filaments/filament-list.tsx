/**
 * searchable filament list with ticks and an edit form
 */

"use client";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { filterFilaments, groupFilaments, type Filament } from "@/lib/filaments";
import { setAvailable } from "./actions";
import { FilamentForm } from "./filament-form";

/**
 * shows one color, or stripes for multicolor filament
 */
function Swatch({ hexes }: { hexes: string[] }) {
  const stripeWidth = 100 / hexes.length;
  const stripes = hexes.map(
    (hex, index) => `${hex} ${index * stripeWidth}% ${(index + 1) * stripeWidth}%`,
  );
  return (
    <span
      aria-hidden
      className="size-7 shrink-0 rounded-full border-2 border-graphite/20"
      style={{ background: `linear-gradient(90deg, ${stripes.join(", ")})` }}
    />
  );
}

/**
 * managers start with only the available colors
 */
export function FilamentList({ filaments, canEdit }: { filaments: Filament[]; canEdit: boolean }) {
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [material, setMaterial] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(!canEdit);
  const [editedFilament, setEditedFilament] = useState<Filament | "new" | null>(null);
  const [error, setError] = useState("");
  const [, startSaving] = useTransition();
  const dialogReference = useRef<HTMLDialogElement>(null);
  // shows the tick right away, goes back to the saved value if saving fails
  const [shownFilaments, showTicks] = useOptimistic(
    filaments,
    (current, change: { ids: number[]; available: boolean }) =>
      current.map((filament) =>
        change.ids.includes(filament.id) ? { ...filament, available: change.available } : filament,
      ),
  );

  const saveTicks = (ids: number[], available: boolean) =>
    startSaving(async () => {
      showTicks({ ids, available });
      try {
        setError((await setAvailable(ids, available))?.error ?? "");
      } catch {
        setError("The change was not saved. Check your connection and try again.");
      }
    });
  const openForm = (filament: Filament | "new") => {
    setEditedFilament(filament);
    dialogReference.current?.showModal();
  };

  const listOptions = (field: "brand" | "material" | "variant") => [
    ...new Set(filaments.map((filament) => filament[field])),
  ];
  const matches = filterFilaments(shownFilaments, { search, brand, material, onlyAvailable });
  const groups = groupFilaments(matches);
  // groups start closed because the full list is long
  const openGroups = onlyAvailable || search.trim() !== "";

  return (
    <>
      <div className="card mb-6 flex flex-wrap items-end gap-3">
        <label className="label !mb-0 min-w-48 flex-1">
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="matte green"
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="label !mb-0">
          Brand
          <select
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            className="field mt-1.5 font-normal"
          >
            <option value="">All brands</option>
            {listOptions("brand").map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="label !mb-0">
          Material
          <select
            value={material}
            onChange={(event) => setMaterial(event.target.value)}
            className="field mt-1.5 font-normal"
          >
            <option value="">All materials</option>
            {listOptions("material").map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(event) => setOnlyAvailable(event.target.checked)}
            className="size-5 accent-graphite"
          />
          Available only
        </label>
        {canEdit && (
          <button type="button" className="btn" onClick={() => openForm("new")}>
            Add a color
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="error mb-4">
          {error}
        </p>
      )}
      <p className="spec mb-3" aria-live="polite">
        {matches.length} colors shown ·{" "}
        {shownFilaments.filter((filament) => filament.available).length} available in total
      </p>
      {!matches.length && (
        <p className="card">
          {onlyAvailable && !search && !brand && !material
            ? "No colors are ticked as available yet."
            : "No colors match. Try another word or filter."}
        </p>
      )}

      <ul className="space-y-2">
        {groups.map(({ key, colors }) => {
          const availableCount = colors.filter((filament) => filament.available).length;
          const areAllAvailable = availableCount === colors.length;
          return (
            <li key={`${key}-${openGroups}`}>
              <details className="card !p-4" open={openGroups}>
                <summary className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="spec">{colors[0].brand}</span>
                  <span className="flex-1 font-semibold">{colors[0].variant}</span>
                  <span className={`tag ${availableCount ? "bg-mint text-mint-ink" : ""}`}>
                    {availableCount} of {colors.length} available
                  </span>
                </summary>
                {canEdit && (
                  <button
                    type="button"
                    className="btn-quiet mt-4"
                    onClick={() =>
                      saveTicks(
                        colors.map((filament) => filament.id),
                        !areAllAvailable,
                      )
                    }
                  >
                    {areAllAvailable ? "Untick" : "Tick"} all {colors.length} shown here
                  </button>
                )}
                <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {colors.map((filament) => (
                    <li
                      key={filament.id}
                      className="flex min-h-12 items-center gap-2 rounded-xl bg-cream px-3 py-1.5"
                    >
                      <label className="flex min-w-0 flex-1 items-center gap-3">
                        {canEdit && (
                          <input
                            type="checkbox"
                            checked={filament.available}
                            onChange={(event) => saveTicks([filament.id], event.target.checked)}
                            className="size-5 shrink-0 accent-graphite"
                          />
                        )}
                        <Swatch hexes={filament.hexes} />
                        <span className="min-w-0 text-sm">
                          <span className="font-semibold">{filament.color}</span>
                          {filament.approximate && <span className="hint"> · approx.</span>}
                          {!canEdit && !filament.available && (
                            <span className="hint"> · not available</span>
                          )}
                          {filament.notes && (
                            <span className="spec block break-words">{filament.notes}</span>
                          )}
                        </span>
                      </label>
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`Edit ${filament.brand} ${filament.variant} ${filament.color}`}
                          className="py-2 text-sm underline"
                          onClick={() => openForm(filament)}
                        >
                          Edit
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>

      {canEdit && (
        <dialog
          ref={dialogReference}
          aria-labelledby="filament-form-title"
          onClose={() => setEditedFilament(null)}
          className="m-auto w-full max-w-xl rounded-card bg-deep p-5 text-graphite backdrop:bg-graphite/60"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="filament-form-title" className="text-lg">
              {editedFilament === "new" ? "Add a color" : "Edit color"}
            </h2>
            <button
              type="button"
              className="py-2 text-sm underline"
              onClick={() => dialogReference.current?.close()}
            >
              Close
            </button>
          </div>
          {editedFilament && (
            <FilamentForm
              filament={editedFilament === "new" ? undefined : editedFilament}
              brands={listOptions("brand")}
              materials={listOptions("material")}
              variants={listOptions("variant")}
              onRemoved={() => dialogReference.current?.close()}
            />
          )}
        </dialog>
      )}
    </>
  );
}
