/**
 * loads the business settings from the database
 */

import "server-only";
import { sql } from "./db";
import type { Settings } from "./pricing";

/**
 * reads the single settings row
 */
export async function getSettings() {
  const [savedSettings] = await sql<{ data: Settings }[]>`select data from settings where id = 1`;
  return savedSettings.data;
}
