/**
 * startup code for the server
 */

/**
 * called once by next.js when the server starts
 * loads the products and starts the 10 minute refresh
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startProductRefresh } = await import("./lib/cache");
  await startProductRefresh();
}
