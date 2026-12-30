/**
 * checks that every back office page and action asks for a login and the right role
 */

import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const files = globSync("src/app/admin/**/{page.tsx,layout.tsx,actions.ts}").map((path) => ({
  path: path.replaceAll("\\", "/"),
  code: readFileSync(path, "utf8").replaceAll("\r\n", "\n"),
}));
/**
 * code of each exported async function, by name
 */
const functions = files.flatMap(({ path, code }) =>
  code
    .split(/^export (?:default )?async function /m)
    .slice(1)
    .map((body) => ({ path, name: body.match(/^\w+/)![0], body })),
);

test("every page and action checks access before anything else", () => {
  expect(functions.length).toBeGreaterThan(20);
  for (const { path, name, body } of functions) {
    const firstAwait = body.match(/await [\w.(]+/)?.[0];
    expect(["await requireStaff(", "await requireMaster("], `${path} ${name}`).toContain(
      firstAwait,
    );
  }
});
test("settings, team and filament changes are for the master only", () => {
  const masterOnly = functions
    .filter(({ body }) => /await requireMaster\(/.test(body))
    .map(({ name }) => name)
    .sort();
  expect(masterOnly).toEqual(
    [
      "SettingsPage",
      "TeamPage",
      "addManager",
      "removeFilament",
      "resetManagerPassword",
      "saveFilament",
      "saveSettings",
      "setAvailable",
      "setManagerAccess",
    ].sort(),
  );
});
