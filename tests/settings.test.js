import { test } from "node:test";
import assert from "node:assert/strict";
import { hooks, makeAmmo, makeMessage, registered, rerendered, setWorld } from "./foundry-stub.js";
const { cardHtml, cardInfo, onExpendClick, suggestedCost, undo } = await import("../scripts/expend-ammo.js");
const { boxState } = await import("../scripts/confirm-box.js");
const { onRenderSettings } = await import("../scripts/settings.js");
setWorld();
hooks.init.forEach((fn) => fn());

const ID = "sf2e-expend-ammo";
const flat = { autoFireStyle: "flat", flatRate: 10 };
const fullLoad = { autoFireStyle: "loaded", loadedMinimum: 10 };
const cost = (m) => suggestedCost(cardInfo(m), m);

test("settings: world scope, defaults follow the rules", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(registered).map(([k, s]) => [k, s.default])),
    { autoFireStyle: "target", perTarget: 2, countHidden: false, flatRate: 10, loadedMinimum: 0 });
  for (const s of Object.values(registered)) { assert.equal(s.scope, "world"); assert.equal(s.config, true); }
});
test("ammo per target: uses the table's number", () => {
  setWorld({ targets: ["a", "b", "c"], rule: { perTarget: 1 } });
  const m = makeMessage();
  assert.deepEqual(cost(m), { cost: 3, targets: 3 });
  assert.equal(boxState(cardInfo(m), "4").cost, 4);
});
test("flat rate: same cost with or without targets, and the box asks for the cost", () => {
  for (const targets of [[], ["a", "b", "c"]]) {
    setWorld({ targets, rule: flat });
    const m = makeMessage();
    assert.deepEqual(cost(m), { cost: 10, targets: null });
    assert.match(cardHtml(m), /Expend ammo \(10 charges\)/);
    assert.equal(boxState(cardInfo(m), "7").cost, 7);
  }
});
test("full load: spends all that's loaded, and Undo gives it back", async () => {
  setWorld({ rule: fullLoad });
  const ammo = makeAmmo({ value: 18 }), m = makeMessage({ ammo });
  assert.match(cardHtml(m), /Expend ammo \(all 18 charges\)/);
  assert.doesNotMatch(cardHtml(m), /⚠/);
  await onExpendClick(m, true);
  assert.equal(ammo.system.uses.value, 0);
  await undo(m);
  assert.equal(ammo.system.uses.value, 18);
});
test("full load: under the minimum warns but still spends", async () => {
  setWorld({ rule: fullLoad });
  const ammo = makeAmmo({ value: 3 }), m = makeMessage({ ammo });
  assert.match(cardHtml(m), /all 3 charges.*⚠ only 3 available, needs 10/);
  await onExpendClick(m, true);
  assert.equal(ammo.system.uses.value, 0);
});
test("full load: empty or nothing loaded shows no amount", () => {
  setWorld({ rule: { autoFireStyle: "loaded" } });
  for (const ammo of [makeAmmo({ value: 0 }), null]) {
    const html = cardHtml(makeMessage({ ammo }));
    assert.match(html, />Expend ammo</); assert.match(html, /⚠ only 0/);
  }
});
test("full load: never drains a loose stack; that costs 2 per target", () => {
  setWorld({ targets: ["a", "b", "c"], rule: fullLoad });
  const m = makeMessage({ ammo: makeAmmo({ value: 1, max: 1, quantity: 200, baseItem: "arrows", loaded: false }) });
  assert.deepEqual(cost(m), { cost: 6, targets: 3 });
});
test("Area Fire and glitched shots ignore the style", () => {
  const glitched = { "sf2e-glitching-items": { applied: { result: "criticalFailure" } } };
  for (const rule of [flat, fullLoad]) {
    setWorld({ rule });
    assert.deepEqual(cost(makeMessage({ type: "area-fire", expend: 4 })), { cost: 4, targets: null });
    const m = makeMessage({ flags: glitched });
    assert.equal(cost(m).cost, 0); assert.match(cardHtml(m), /glitched: didn't fire/);
  }
});
test("cards follow a changed setting, and loaded ammo in the full load style only", () => {
  const messages = [makeMessage({ id: "auto" }), makeMessage({ id: "area", type: "area-fire" })];
  const weaponChanged = () => hooks.updateItem.forEach((fn) => fn({ type: "weapon", actor: { type: "character" } }));
  setWorld({ messages });
  registered.flatRate.onChange(); assert.deepEqual(rerendered.splice(0), ["auto"]);
  weaponChanged(); assert.deepEqual(rerendered.splice(0), []);
  setWorld({ messages, rule: fullLoad });
  weaponChanged(); assert.deepEqual(rerendered.splice(0), ["auto"]);
});

/** Just enough of the settings window. */
function settingsWindow(current) {
  const els = {};
  for (const [key, value] of Object.entries(current)) {
    const group = { dataset: {}, style: {}, added: 0, insertAdjacentHTML() { this.added++; } };
    els[`[name="${ID}.${key}"]`] = { value, group, listeners: [], closest: () => group, addEventListener(_t, fn) { this.listeners.push(fn); } };
  }
  const reset = { addEventListener(_t, fn) { this.click = fn; } };
  const root = { querySelector: (s) => (s === "[data-expend-ammo-reset]" ? reset : els[s] ?? null) };
  return { root, reset, el: (key) => els[`[name="${ID}.${key}"]`] };
}
const shown = (w) => ["perTarget", "countHidden", "flatRate", "loadedMinimum"].filter((k) => w.el(k).group.style.display !== "none");

test("settings window: shows the chosen style's number, and resets only these fields", () => {
  const w = settingsWindow({ autoFireStyle: "flat", perTarget: 5, countHidden: "on", flatRate: 7, loadedMinimum: 3 });
  Object.assign(w.el("countHidden"), { type: "checkbox", checked: true });
  onRenderSettings(w.root);
  assert.deepEqual(shown(w), ["flatRate"]);
  w.el("autoFireStyle").value = "loaded"; w.el("autoFireStyle").listeners.forEach((fn) => fn());
  assert.deepEqual(shown(w), ["loadedMinimum"]);
  w.reset.click();
  assert.deepEqual(["autoFireStyle", "perTarget", "flatRate", "loadedMinimum"].map((k) => w.el(k).value), ["target", 2, 10, 0]);
  assert.equal(w.el("countHidden").checked, false);
  assert.deepEqual(shown(w), ["perTarget", "countHidden"]);
  onRenderSettings(w.root);
  assert.equal(w.el("loadedMinimum").group.added, 1, "a second render adds no second button");
});
test("settings window: nothing to find, nothing breaks", () => {
  onRenderSettings({ querySelector: () => null }); onRenderSettings(undefined);
});
test("settings window: it's a form, where [0] is its first field, not the window", () => {
  const w = settingsWindow({ autoFireStyle: "flat", perTarget: 2, countHidden: false, flatRate: 10, loadedMinimum: 0 });
  w.root[0] = { querySelector: () => null };
  hooks.renderSettingsConfig.forEach((fn) => fn({}, w.root));
  assert.deepEqual(shown(w), ["flatRate"]);
});
test("a cone with no one counted in it shows no amount, like no cone", async () => {
  setWorld();
  const m = makeMessage();
  canvas.scene.regions = [{ flags: { sf2e: { messageId: m.id } } }];
  assert.deepEqual(cost(m), { cost: null, targets: null });
  assert.match(cardHtml(m), />Expend ammo</);
  assert.doesNotMatch(cardHtml(m), /0 targets/);
});
