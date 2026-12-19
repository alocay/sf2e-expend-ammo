import { test } from "node:test";
import assert from "node:assert/strict";
import { makeAmmo, makeMessage, setWorld, warnings } from "./foundry-stub.js";
const { expend, onExpendClick } = await import("../scripts/area-fire-ammo.js");
const { boxState } = await import("../scripts/confirm-box.js");
const flag = (m) => m.flags["sf2e-area-fire-ammo"]?.expended;

test("boxState: live line and short notice", () => {
  assert.deepEqual(boxState({ kind: "auto-fire", remaining: 20, unit: "rounds" }, "6"), { cost: 12, line: "12 rounds → 8 left", notice: null });
  assert.deepEqual(boxState({ kind: "area-fire", remaining: 1, unit: "charges" }, "2"), { cost: 2, line: "2 charges → 0 left", notice: "⚠ only 1 loaded" });
  assert.equal(boxState({ kind: "auto-fire", remaining: 20, unit: "rounds" }, "abc").cost, 0);
});
test("expend: takes from the loaded battery and records it", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 6);
  assert.equal(ammo.system.uses.value, 14);
  assert.deepEqual(flag(m), { amount: 6, ammoUuid: "Ammo.1", by: "u1", unit: "charges", autoDestroy: false });
});
test("expend: short ammo takes what's loaded and leaves the battery at 0", async () => {
  setWorld(); const ammo = makeAmmo({ value: 4 }), m = makeMessage({ ammo });
  await expend(m, 6);
  assert.equal(ammo.system.uses.value, 0); assert.equal(ammo.quantity, 1); assert.equal(flag(m).amount, 4);
});
test("expend: a disposable tank really reaches 0", async () => {
  setWorld(); const ammo = makeAmmo({ value: 4, max: 8, baseItem: "chem-tank", autoDestroy: true }), m = makeMessage({ ammo });
  await expend(m, 4);
  assert.equal(ammo.system.uses.value, 0); assert.equal(flag(m).autoDestroy, true);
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
