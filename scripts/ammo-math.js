// Costs, labels and spend/refund math. No Foundry globals.

export const MODULE_ID = "sf2e-area-fire-ammo";

/** Auto-Fire expends 2 per target, whatever the weapon's own expend is. */
export const autoFireCost = (targets) => targets * 2;

/** A typed number as a non-negative integer. Blank or text counts as 0. */
export function parseCount(text) {
  const n = Math.trunc(Number(text));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Magazines, batteries and tanks track uses. Single rounds (and weapons used as ammo) track quantity. */
export const tracksUses = (ammo) => ammo?.type === "ammo" && (ammo.system?.uses?.max ?? 0) > 1;

/** How much is loaded. */
export function ammoRemaining(ammo) {
  if (!ammo) return 0;
  return (tracksUses(ammo) ? ammo.system.uses.value : ammo.quantity) ?? 0;
}

/** Never take more than is loaded. */
export function planSpend(remaining, cost) {
  const take = Math.min(remaining, cost);
  return { take, short: remaining < cost, left: remaining - take };
}

/** The ammo's new value after giving `amount` back. */
export const refundAmount = (current, max, amount) => Math.min(max, current + amount);

export function ammoUnit(ammo) {
  const { baseItem, slug } = ammo?.system ?? {};
  return [baseItem, slug].some((s) => String(s ?? "").includes("battery")) ? "charges" : "rounds";
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "6 rounds" / "1 charge", from the unit ammoUnit returns. */
export const amountText = (n, unit) => plural(n, unit === "charges" ? "charge" : "round");

export function buttonLabel({ kind, cost, targets, unit, glitched }) {
  if (glitched) return "Expend ammo (glitched: didn't fire)";
  if (cost === null) return "Expend ammo";
  const amount = amountText(cost, unit);
  return kind === "auto-fire" ? `Expend ammo (${amount} for ${plural(targets, "target")})` : `Expend ammo (${amount})`;
}

/** Rounds are loaded; a battery's charges are available. */
export const loadedWord = (unit) => (unit === "charges" ? "available" : "loaded");

export const shortNotice = (remaining, cost, unit) => (remaining < cost ? `⚠ only ${remaining} ${loadedWord(unit)}` : null);
