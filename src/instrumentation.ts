/**
 * startup code for the server
 */

/**
 * called once by next.js when the server starts
 * loads the products, then starts the 10 minute refresh and the daily team update
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startProductRefresh } = await import("./lib/cache");
  const { startDailyUpdates } = await import("./lib/discord");
  await startProductRefresh();
  void startDailyUpdates(); // not awaited so discord cannot delay the start
}
