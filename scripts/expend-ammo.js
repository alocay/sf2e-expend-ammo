// SF2e Expend Ammo — Foundry VTT v13–v14, SF2e
// The system doesn't spend ammo for Area Fire or Auto-Fire. This adds an "Expend ammo" button
// to those cards (players only), with a confirm box to correct the amount, and an Undo.

import {
  DEFAULT_PER_TARGET, MODULE_ID, ammoNotice, amountText, ammoRemaining, ammoUnit, autoFireCost, buttonLabel, parseCount,
  planSpend, refundAmount, tracksUses
} from "./ammo-math.js";
import { openConfirmBox } from "./confirm-box.js";
import { autoFireRule, onRenderSettings, registerSettings } from "./settings.js";
import { targetCount } from "./targets.js";

Hooks.once("init", () => {
  registerSettings(() => refreshAutoFire());
  Hooks.on("renderSettingsConfig", (_app, form) => onRenderSettings(form));
  Hooks.on("renderChatMessageHTML", (message, html) => onRenderMessage(message, html));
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

/** The table's Auto-Fire rule. Loose ammo is never a "full load", so a whole stack is not spent. */
function ruleFor(ammo) {
  const rule = autoFireRule();
  const loose = !!ammo && !ammo.parentItem;
  return rule.style === "loaded" && loose ? { style: "target", perTarget: DEFAULT_PER_TARGET } : rule;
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
    rule: kind === "auto-fire" ? ruleFor(ammo) : null,
    unit: ammoUnit(ammo),
    remaining: ammoRemaining(ammo),
    // Set by the SF2e Glitching Items module: on a critical failure the gun didn't fire.
    glitched: message.flags["sf2e-glitching-items"]?.applied?.result === "criticalFailure"
  };
}

/** Cost and target count to suggest. A null cost is unknown; null targets means unknown or not used. */
export function suggestedCost(info, message) {
  if (info.glitched) return { cost: 0, targets: 0 };
  if (info.kind === "area-fire") return { cost: info.weapon.system.expend ?? 1, targets: null };
  if (info.rule.style === "flat") return { cost: info.rule.flatRate, targets: null };
  if (info.rule.style === "loaded") return { cost: info.remaining || null, targets: null };
  // No one counted (e.g. only hidden tokens in the cone) is shown like an unknown count: no amount on the button.
  const targets = targetCount(message) || null;
  return { cost: targets === null ? null : autoFireCost(targets, info.rule.perTarget), targets };
}

/** Only the author and the GM can write the card's flags. */
export const canUse = (message) => game.user.isGM || message.author?.id === game.user.id;

// Full width like the system's buttons above. Undo shares the row; the short-ammo notice wraps below.
const ROW = `style="display:flex;flex-wrap:wrap;gap:0.25rem;margin-top:0.25rem"`;
const MAIN = `style="flex:1;min-width:0"`;
const UNDO = `style="flex:0 0 auto;width:auto"`;
const NOTICE = `style="flex:0 0 100%;text-align:center"`;

/** The module's part of the card, or null. */
export function cardHtml(message) {
  const info = cardInfo(message);
  if (!info) return null;
  const usable = canUse(message);

  const expended = message.flags[MODULE_ID]?.expended;
  if (expended) {
    const undoButton = usable ? `<button type="button" data-afa-undo ${UNDO}>Undo</button>` : "";
    // Flags can be written by the card's author, so only a number from them goes into the HTML.
    return `<div class="sf2e-afa" ${ROW}><button type="button" ${MAIN} disabled>Expended ${amountText(parseCount(expended.amount), expended.unit)}</button>${undoButton}</div>`;
  }

  const { cost, targets } = suggestedCost(info, message);
  const label = buttonLabel({ ...info, cost, targets });
  const notice = ammoNotice(info, cost ?? 1);   // unknown cost: still warn when empty
  return `<div class="sf2e-afa" ${ROW}><button type="button" data-afa-expend ${MAIN}${usable ? "" : " disabled"}>${label}</button>${
    notice ? `<span class="sf2e-afa-short" ${NOTICE}>${notice}</span>` : ""}</div>`;
}

/**
 * Foundry only scrolls for new messages, so a re-rendered card that grew can end up cut off.
 * Follow it only if this client's chat was already at the bottom: anyone scrolled up stays put.
 */
function keepAtBottom(root) {
  // The first size report comes once the card is in the log.
  const observer = new ResizeObserver(() => {
    observer.disconnect();
    const log = [ui.chat, ui.chat?.popout].find((l) => l?.element?.contains?.(root));
    if (log?.isAtBottom) log.scrollBottom();
  });
  observer.observe(root);
}

function onRenderMessage(message, root) {
  try {
    const content = root?.querySelector?.(".message-content");
    const html = content && cardHtml(message);
    if (!html) return;
    content.insertAdjacentHTML("beforeend", html);
    keepAtBottom(root);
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
  if (skipBox && suggestion.cost === null) {
    ui.notifications.warn("No targets found. Place the cone or select targets, or click without Shift to enter them.");
    return;
  }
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
  const destroyed = left === 0 && isDestroyedWhenEmpty(info) ? spentSource(ammo) : null;
  if (!destroyed) await ammo.update({ [uses ? "system.uses.value" : "system.quantity"]: left });
  else if (uses && ammo.quantity > 1) {
    // Top tank of a stack: that one is gone, the next is full.
    await ammo.update({ "system.quantity": ammo.quantity - 1, "system.uses.value": ammo.system.uses.max });
  } else await ammo.delete();

  await message.update({
    [`flags.${MODULE_ID}.expended`]: { amount: take, ammoUuid: ammo.uuid, by: game.user.id, unit, destroyed }
  });
}

/**
 * Disposable ammo (chem tanks, projectile rounds) is destroyed when used up, as on a Strike.
 * Like the system, rounds with rules or with more loaded behind them stay at 0: the damage roll needs them.
 */
function isDestroyedWhenEmpty({ ammo, weapon }) {
  if (ammo.type !== "ammo" || !ammo.system.uses?.autoDestroy) return false;
  if (tracksUses(ammo)) return true;
  const loaded = ammo.parentItem ? [...weapon.subitems].filter((i) => i.type === "ammo" && i.quantity > 0) : [];
  return !ammo.system.rules?.length && loaded.length <= 1;
}

/** What Undo needs to bring destroyed ammo back as it was before the shot. */
function spentSource(ammo) {
  const source = ammo.toObject();
  if (tracksUses(ammo)) source.system.quantity = 1;
  return { source, loaded: !!ammo.parentItem };
}

/** Back into the weapon it was loaded in, or the inventory if it wasn't loaded or the weapon was reloaded since. */
async function restoreDestroyed(weapon, { source, loaded }) {
  const data = foundry.utils.deepClone(source);
  if (loaded && !weapon.ammo) {
    const subitems = foundry.utils.deepClone(weapon._source.system.subitems ?? []);
    await weapon.update({ "system.subitems": [...subitems, data] });
    return;
  }
  if (loaded) data.system.equipped = { carryType: "worn", handsHeld: 0 };
  // Keeping the id keeps it selected as the weapon's ammo. A remaining stack still has that id.
  const keepId = !weapon.actor.items?.has(data._id);
  await weapon.actor.createEmbeddedDocuments("Item", [data], { keepId });
}

/** Give back the amount taken, to the same ammo item, recreated if the shot destroyed it. Strikes and reloads since then are kept. */
export async function undo(message) {
  const expended = message.flags[MODULE_ID]?.expended;
  if (!expended) return;
  if (expended.destroyed) {
    const info = cardInfo(message);
    if (!info) return;
    await restoreDestroyed(info.weapon, expended.destroyed);
    await message.unsetFlag(MODULE_ID, "expended");
    return;
  }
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

// "All 18 rounds" changes with every Strike and reload. Loaded ammo is stored in the weapon, so this catches both.
Hooks.on("updateItem", (item) => {
  if (item.type === "weapon" && item.actor?.type === "character") {
    rerenderCards((message) => cardInfo(message).rule?.style === "loaded");
  }
});

Hooks.on("targetToken", (user) => {
  if (user.id === game.user.id) rerenderCards((message) => isAutoFire(message) && message.author?.id === user.id);
});
