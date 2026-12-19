// SF2e Area Fire Ammo — Foundry VTT v12–v14, SF2e
// The system doesn't spend ammo for Area Fire or Auto-Fire. This adds an "Expend ammo" button
// to those cards (players only), with a confirm box to correct the amount, and an Undo.

import {
  MODULE_ID, amountText, ammoRemaining, ammoUnit, autoFireCost, buttonLabel, shortNotice
} from "./ammo-math.js";
import { targetCount } from "./targets.js";

Hooks.once("init", () => {
  // v13+ passes an HTMLElement to renderChatMessageHTML; v12 passes jQuery to renderChatMessage.
  if (foundry.utils.isNewerVersion(game.version, "13")) {
    Hooks.on("renderChatMessageHTML", (message, html) => onRenderMessage(message, html));
  } else {
    Hooks.on("renderChatMessage", (message, html) => onRenderMessage(message, html?.[0] ?? html));
  }
});

// ---------------------------------------------------------------------------
// What the card says
// ---------------------------------------------------------------------------

function findWeapon(message) {
  try {
    if (message.item) return message.item;
  } catch { /* item getter can throw on stale data */ return null; }
  const uuid = message.flags?.[game.system.id]?.origin?.uuid;
  return uuid ? fromUuidSync(uuid) : null;
}

/** The card's weapon and loaded ammo, or null when the card gets no button. */
export function cardInfo(message) {
  const kind = message.flags?.[game.system.id]?.context?.type;
  if (kind !== "area-fire" && kind !== "auto-fire") return null;
  const weapon = findWeapon(message);
  if (weapon?.actor?.type !== "character") return null;
  // system.ammo is null on weapons that don't take ammo, e.g. grenades
  if (!weapon.system.ammo || weapon.system.ammo.builtIn) return null;
  const ammo = weapon.ammo ?? null;
  return {
    kind,
    weapon,
    ammo,
    unit: ammoUnit(ammo),
    remaining: ammoRemaining(ammo),
    // Set by the SF2e Glitching Items module: on a critical failure the gun didn't fire.
    glitched: message.flags["sf2e-glitching-items"]?.applied?.result === "criticalFailure"
  };
}

/** Cost and target count to suggest. null means unknown. */
export function suggestedCost(info, message) {
  if (info.glitched) return { cost: 0, targets: 0 };
  if (info.kind === "area-fire") return { cost: info.weapon.system.expend ?? 1, targets: null };
  const targets = targetCount(message);
  return { cost: targets === null ? null : autoFireCost(targets), targets };
}

/** Only the author and the GM can write the card's flags. */
export const canUse = (message) => game.user.isGM || message.author?.id === game.user.id;

/** The module's part of the card, or null. */
export function cardHtml(message) {
  const info = cardInfo(message);
  if (!info) return null;
  const usable = canUse(message);

  const expended = message.flags[MODULE_ID]?.expended;
  if (expended) {
    const undoButton = usable ? `<button type="button" data-afa-undo>Undo</button>` : "";
    return `<div class="sf2e-afa"><button type="button" disabled>Expended ${amountText(expended.amount, expended.unit)}</button>${undoButton}</div>`;
  }

  const { cost, targets } = suggestedCost(info, message);
  const label = buttonLabel({ ...info, cost, targets });
  const notice = shortNotice(info.remaining, cost ?? 1);   // unknown cost: still warn when empty
  return `<div class="sf2e-afa"><button type="button" data-afa-expend${usable ? "" : " disabled"}>${label}</button>${
    notice ? `<span class="sf2e-afa-short">${notice}</span>` : ""}</div>`;
}

function onRenderMessage(message, root) {
  try {
    const content = root?.querySelector?.(".message-content");
    const html = content && cardHtml(message);
    if (!html) return;
    content.insertAdjacentHTML("beforeend", html);
  } catch (err) {
    console.error(`${MODULE_ID} | couldn't add the Expend ammo button`, err);
  }
}
