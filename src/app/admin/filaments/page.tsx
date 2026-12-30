/**
 * filaments page of the back office
 */

import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Filament } from "@/lib/filaments";
import { FilamentList } from "./filament-list";

export const metadata: Metadata = { title: "Filaments" };

/**
 * the master edits the list, managers only see it
 */
export default async function FilamentsPage() {
  const isMaster = (await requireStaff()).role === "master";
  const filaments = await sql<
    Filament[]
  >`select * from filaments order by lower(brand), material, lower(variant), id`;
  return (
    <>
      <h1 className="mb-2 text-3xl">Filaments</h1>
      <p className="mb-6 text-muted">
        {isMaster
          ? "Tick the colors you have. Managers see your ticks but cannot change them."
          : "Colors the shop has now. Only the master can change this list."}
      </p>
      <FilamentList filaments={[...filaments]} canEdit={isMaster} />
    </>
  );
}
