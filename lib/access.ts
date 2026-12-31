// Personal cards (calendar, health, photos, cameras) only render once the dashboard
// is locked with DASH_ACCESS_KEY, so a public deployment never shows private data.
export const personalAllowed = Boolean(process.env.DASH_ACCESS_KEY);
export const lockedReason = "Not connected yet"; // shown on cards; setup steps live in the README
