/**
 * shared helpers for showing money and dates
 */

/**
 * shows centavos only when there are any
 */
export const formatPeso = (amount: number) =>
  (amount < 0 ? "-₱" : "₱") +
  Math.abs(amount).toLocaleString("en-PH", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });

/**
 * current date in the Philippines as YYYY-MM-DD
 */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

/**
 * adds days to a YYYY-MM-DD date
 */
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

/**
 * turns YYYY-MM-DD into a readable date
 */
export const formatDate = (date: string | null) =>
  date
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-PH", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "No date";
