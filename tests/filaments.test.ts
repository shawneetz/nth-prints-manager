/**
 * checks the filament catalog, search and database rules
 */

import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import {
  filterFilaments,
  groupFilaments,
  type Filament,
} from "../src/lib/filaments";

let db: PGlite;
let catalog: Filament[];
beforeAll(async () => {
  db = await PGlite.create();
  for (const fileName of [
    "0003_roles_and_filaments",
    "0004_filament_catalog",
    "0005_polymaker_filaments",
  ])
    await db.exec(readFileSync(`supabase/migrations/${fileName}.sql`, "utf8"));
  catalog = (await db.query<Filament>("select * from filaments order by id"))
    .rows;
}, 60000);

const everything = {
  search: "",
  brand: "",
  material: "",
  onlyAvailable: false,
};

test("the catalog has PLA and PETG from every brand and nothing is ticked yet", () => {
  for (const brand of ["Bambu Lab", "SUNLU", "eSUN", "ELEGOO", "Polymaker"])
    for (const material of ["PLA", "PETG"])
      expect(
        filterFilaments(catalog, { ...everything, brand, material }).length,
        `${brand} ${material}`,
      ).toBeGreaterThan(30);
  expect(new Set(catalog.map((filament) => filament.material))).toEqual(
    new Set(["PLA", "PETG"]),
  );
  expect(catalog.some((filament) => filament.available)).toBe(false);
});
test("every catalog color has valid codes and the right material", () => {
  for (const filament of catalog) {
    expect(filament.hexes.every((hex) => /^#[0-9a-f]{6}$/.test(hex))).toBe(
      true,
    );
    expect(filament.variant.includes("PETG")).toBe(
      filament.material === "PETG",
    );
  }
});
test("the same color cannot be added twice, even with other capital letters", async () => {
  await expect(
    db.query(
      "insert into filaments (brand, material, variant, color, hexes) values ('bambu lab', 'pla', 'pla basic', 'JADE WHITE', '{#ffffff}')",
    ),
  ).rejects.toThrow("one_filament_color");
});
test("search needs every word and works with the filters", () => {
  const found = filterFilaments(catalog, {
    ...everything,
    search: " matte  BLACK ",
    brand: "eSUN",
  });
  expect(
    found.map((filament) => `${filament.variant} ${filament.color}`),
  ).toEqual([
    "PLA-Matte Black",
    "PLA-Matte Dual Black Red",
    "PLA-Matte Dual Black White",
  ]);
  expect(
    filterFilaments(catalog, { ...everything, onlyAvailable: true }),
  ).toEqual([]);
});
test("groups keep brands with the same variant name apart", () => {
  const groups = groupFilaments(
    catalog.filter((filament) => filament.variant === "PLA Basic"),
  );
  expect(groups.map(({ colors }) => colors[0].brand)).toEqual([
    "Bambu Lab",
    "ELEGOO",
  ]);
});
