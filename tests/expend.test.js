import { test } from "node:test";
import assert from "node:assert/strict";
import { makeAmmo, makeMessage, setWorld, warnings } from "./foundry-stub.js";
const { cardHtml, expend, onExpendClick } = await import("../scripts/expend-ammo.js");
const { boxState } = await import("../scripts/confirm-box.js");
const flag = (m) => m.flags["sf2e-expend-ammo"]?.expended;

test("boxState: live line and short notice", () => {
  assert.deepEqual(boxState({ kind: "auto-fire", rule: { style: "target", perTarget: 2 }, remaining: 20, unit: "rounds" }, "6"), { cost: 12, line: "12 rounds → 8 left", notice: null });
  assert.deepEqual(boxState({ kind: "area-fire", remaining: 1, unit: "charges" }, "2"), { cost: 2, line: "2 charges → 0 left", notice: "⚠ only 1 available" });
  assert.equal(boxState({ kind: "auto-fire", rule: { style: "target", perTarget: 2 }, remaining: 20, unit: "rounds" }, "abc").cost, 0);
});
test("expend: takes from the loaded battery and records it", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 6);
  assert.equal(ammo.system.uses.value, 14);
  assert.deepEqual(flag(m), { amount: 6, ammoUuid: "Ammo.1", by: "u1", unit: "charges", destroyed: null });
});
test("expend: short ammo takes what's loaded and leaves the battery at 0", async () => {
  setWorld(); const ammo = makeAmmo({ value: 4 }), m = makeMessage({ ammo });
  await expend(m, 6);
  assert.equal(ammo.system.uses.value, 0); assert.equal(ammo.quantity, 1); assert.equal(flag(m).amount, 4);
});
const tank = (o = {}) => makeAmmo({ value: 4, max: 8, baseItem: "chem-tank", autoDestroy: true, ...o });
const rounds = (o = {}) => makeAmmo({ value: 1, max: 1, quantity: 2, baseItem: "projectile-ammo", autoDestroy: true, ...o });

test("expend: emptying a disposable tank destroys it and records it for Undo", async () => {
  setWorld(); const ammo = tank(), m = makeMessage({ ammo });
  await expend(m, 4);
  assert.equal(ammo.deleted, true); assert.equal(flag(m).destroyed.loaded, true);
  assert.equal(flag(m).destroyed.source.system.uses.value, 4);
});
test("expend: a tank with charges left isn't destroyed", async () => {
  setWorld(); const ammo = tank(), m = makeMessage({ ammo });
  await expend(m, 2);
  assert.equal(ammo.deleted, undefined); assert.equal(ammo.system.uses.value, 2); assert.equal(flag(m).destroyed, null);
});
test("expend: emptying the top tank of a stack only uses up that one", async () => {
  setWorld(); const ammo = tank({ quantity: 3, loaded: false }), m = makeMessage({ ammo });
  await expend(m, 4);
  assert.equal(ammo.deleted, undefined); assert.equal(ammo.quantity, 2); assert.equal(ammo.system.uses.value, 8);
  assert.equal(flag(m).destroyed.source.system.quantity, 1);
});
test("expend: the last disposable rounds are destroyed", async () => {
  setWorld(); const ammo = rounds(), m = makeMessage({ ammo });
  await expend(m, 2); assert.equal(ammo.deleted, true);
});
test("expend: rounds with rules, or with more loaded behind them, stay at 0 for the damage roll", async () => {
  setWorld(); const ruled = rounds({ rules: [{}] });
  await expend(makeMessage({ ammo: ruled }), 2);
  assert.equal(ruled.deleted, undefined); assert.equal(ruled.quantity, 0);
  const first = rounds(), m = makeMessage({ ammo: first });
  m.item.subitems.push({ type: "ammo", quantity: 1 });
  await expend(m, 2);
  assert.equal(first.deleted, undefined); assert.equal(first.quantity, 0);
});
test("expend: single rounds use quantity", async () => {
  setWorld(); const ammo = makeAmmo({ value: 1, max: 1, quantity: 5, baseItem: "projectile-ammo", autoDestroy: true }), m = makeMessage({ ammo });
  await expend(m, 2);
  assert.equal(ammo.quantity, 3);
});
test("expend: refuses a second spend, writes nothing for 0 or no ammo", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 0); assert.equal(flag(m), undefined);
  await expend(m, 6); await expend(m, 6);
  assert.equal(ammo.system.uses.value, 14);
  assert.deepEqual(warnings, ["Ammo already expended for this shot."]);
  const empty = makeMessage({ ammo: null });
  await expend(empty, 2); assert.equal(flag(empty), undefined);
});
test("onExpendClick: shift-click spends the suggestion once, even when clicked twice", async () => {
  setWorld({ targets: ["a", "b", "c"] }); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await Promise.all([onExpendClick(m, true), onExpendClick(m, true)]);
  assert.equal(ammo.system.uses.value, 14); assert.deepEqual(warnings, []);
});
test("onExpendClick: shift-click does nothing when the count is unknown", async () => {
  setWorld(); const ammo = makeAmmo(); await onExpendClick(makeMessage({ ammo }), true);
  assert.equal(ammo.system.uses.value, 20);
});
test("shift-click with no amount to suggest says so and spends nothing", async () => {
  setWorld();
  const ammo = makeAmmo({ value: 20 }), m = makeMessage({ ammo });
  await onExpendClick(m, true);
  assert.equal(ammo.system.uses.value, 20);
  assert.deepEqual(warnings, ["No targets found. Place the cone or select targets, or click without Shift to enter them."]);
});
test("a spent card only ever shows a number from its flag, never markup", () => {
  setWorld();
  const m = makeMessage({ flags: { "sf2e-expend-ammo": { expended: { amount: "<img src=x onerror=alert(1)>", unit: "rounds" } } } });
  assert.doesNotMatch(cardHtml(m), /<img/);
});
