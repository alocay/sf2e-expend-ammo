// SF2e Area Fire Ammo — Foundry VTT v12–v14, SF2e
// The system doesn't spend ammo for Area Fire or Auto-Fire. This adds an "Expend ammo" button
// to those cards (players only), with a confirm box to correct the amount, and an Undo.

import {
  MODULE_ID, amountText, ammoRemaining, ammoUnit, autoFireCost, buttonLabel, planSpend, refundAmount,
  shortNotice, tracksUses
} from "./ammo-math.js";
import { openConfirmBox } from "./confirm-box.js";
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
    content.querySelector("[data-afa-expend]")?.addEventListener("click", (event) => {
      event.preventDefault();
      onExpendClick(message, event.shiftKey);
    });
    content.querySelector("[data-afa-undo]")?.addEventListener("click", (event) => {
      event.preventDefault();
      once(message, () => undo(message));
    });
  } catch (err) {
    console.error(`${MODULE_ID} | couldn't add the Expend ammo button`, err);
  }
}

// ---------------------------------------------------------------------------
// Spending
// ---------------------------------------------------------------------------

// Cards with a box open or a write under way. Kept here, not on the button: a re-render replaces the button.
const busy = new Set();

/** Run one action at a time per card. */
async function once(message, action) {
  if (busy.has(message.id)) return;
  busy.add(message.id);
  try {
    await action();
  } catch (err) {
    console.error(`${MODULE_ID} | couldn't update the ammo`, err);
    ui.notifications.error("Couldn't update the ammo. See the console for details.");
  } finally {
    busy.delete(message.id);
  }
}

/** Shift-click skips the box and spends the suggested amount. */
export const onExpendClick = (message, skipBox) => once(message, async () => {
  const info = cardInfo(message);
  if (!info) return;
  const suggestion = suggestedCost(info, message);
  const cost = skipBox ? suggestion.cost : await openConfirmBox({ info, ...suggestion });
  if (cost !== null) await expend(message, cost);
});

/**
 * Spend from the loaded ammo only, and record it on the card. Doesn't use ammo.consume(),
 * which on an over-spend would refill from a stack of magazines or detach loaded rounds.
 */
export async function expend(message, cost) {
  if (message.flags[MODULE_ID]?.expended) {
    ui.notifications.warn("Ammo already expended for this shot.");
    return;
  }
  const info = cardInfo(message);
  if (!info) return;
  const { ammo, unit } = info;
  const { take, left } = planSpend(info.remaining, cost);
  if (take === 0) return;

  const uses = tracksUses(ammo);
  const autoDestroy = uses && left === 0 && !!ammo.system.uses.autoDestroy;
  // The system won't write 0 uses to an auto-destroy item (a chem tank): it would stay at 1
  // and couldn't be reloaded. Undo turns auto-destroy back on.
  if (autoDestroy) await ammo.update({ "system.uses.autoDestroy": false });
  await ammo.update({ [uses ? "system.uses.value" : "system.quantity"]: left });
  await message.update({
    [`flags.${MODULE_ID}.expended`]: { amount: take, ammoUuid: ammo.uuid, by: game.user.id, unit, autoDestroy }
  });
}

/** Give back the amount taken, to the same ammo item. Strikes and reloads since then are kept. */
export async function undo(message) {
  const expended = message.flags[MODULE_ID]?.expended;
  if (!expended) return;
  const ammo = await fromUuid(expended.ammoUuid);
  if (!ammo) {
    ui.notifications.warn("The ammo this shot used is gone, so nothing was given back.");
    return;
  }
  const uses = tracksUses(ammo);
  const max = uses ? ammo.system.uses.max : Infinity;
  await ammo.update({
    [uses ? "system.uses.value" : "system.quantity"]: refundAmount(ammoRemaining(ammo), max, expended.amount)
  });
  if (expended.autoDestroy) await ammo.update({ "system.uses.autoDestroy": true });
  await message.unsetFlag(MODULE_ID, "expended");
}

// ---------------------------------------------------------------------------
// Keep the count on the button current
// ---------------------------------------------------------------------------

const RECENT = 20;                 // cards further back aren't refreshed (the box recounts anyway)
const pending = new Set();         // filters collected until the debounced refresh runs
let flush = null;

/** Re-render recent unspent cards that pass any filter asked for since the last refresh. */
function rerenderCards(filter) {
  pending.add(filter);
  flush ??= foundry.utils.debounce(() => {
    const filters = [...pending];
    pending.clear();
    for (const message of game.messages.contents.slice(-RECENT)) {
      if (message.flags?.[MODULE_ID]?.expended || !cardInfo(message)) continue;
      if (filters.some((f) => f(message))) ui.chat?.updateMessage(message);
    }
  }, 250);
  flush();
}

const isAutoFire = (message) => message.flags[game.system.id].context.type === "auto-fire";
const refreshAutoFire = () => rerenderCards(isAutoFire);

for (const hook of ["createRegion", "updateRegion", "deleteRegion"]) {
  Hooks.on(hook, (region) => {
    const id = region.flags?.[game.system.id]?.messageId;
    if (id) rerenderCards((message) => message.id === id);
  });
}

Hooks.on("updateToken", (_token, changes) => {
  if (["x", "y", "width", "height", "hidden"].some((key) => key in changes)) refreshAutoFire();
});
Hooks.on("createToken", refreshAutoFire);
Hooks.on("deleteToken", refreshAutoFire);
// Chat is drawn before the canvas, so the first count needs this. Also covers scene changes.
Hooks.on("canvasReady", refreshAutoFire);

Hooks.on("targetToken", (user) => {
  if (user.id === game.user.id) rerenderCards((message) => isAutoFire(message) && message.author?.id === user.id);
});
