/**
 * filament type and search shared by the page and its list
 */

/**
 * one color of a filament
 */
export type Filament = {
  id: number;
  brand: string;
  material: string;
  variant: string;
  color: string;
  hexes: string[];
  approximate: boolean;
  available: boolean;
  notes: string;
};

export type FilamentFilter = {
  search: string;
  brand: string;
  material: string;
  onlyAvailable: boolean;
};

/**
 * every typed word must be found somewhere in the filament
 */
export function filterFilaments(filaments: Filament[], filter: FilamentFilter) {
  const words = filter.search.toLowerCase().split(/\s+/).filter(Boolean);
  return filaments.filter((filament) => {
    if (filter.brand && filament.brand !== filter.brand) return false;
    if (filter.material && filament.material !== filter.material) return false;
    if (filter.onlyAvailable && !filament.available) return false;
    const text =
      `${filament.brand} ${filament.material} ${filament.variant} ${filament.color} ${filament.notes}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/**
 * puts colors of the same brand and variant together
 */
export function groupFilaments(filaments: Filament[]) {
  const groups = new Map<string, Filament[]>();
  for (const filament of filaments) {
    const key = JSON.stringify([filament.brand, filament.material, filament.variant]);
    groups.set(key, [...(groups.get(key) ?? []), filament]);
  }
  return [...groups].map(([key, colors]) => ({ key, colors }));
}
