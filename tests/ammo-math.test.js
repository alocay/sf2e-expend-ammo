import { test } from "node:test";
import assert from "node:assert/strict";
import { autoFireCost, parseCount, ammoRemaining, planSpend, refundAmount, ammoUnit, plural, ammoNotice, buttonLabel, shortNotice } from "../scripts/ammo-math.js";

test("autoFireCost: 2 per target", () => { assert.equal(autoFireCost(3), 6); assert.equal(autoFireCost(0), 0); assert.equal(autoFireCost(3, 1), 3); });
test("parseCount: non-negative integers only", () => {
  assert.equal(parseCount("4"), 4); assert.equal(parseCount(""), 0); assert.equal(parseCount("abc"), 0);
  assert.equal(parseCount("-3"), 0); assert.equal(parseCount("2.7"), 2); assert.equal(parseCount(5), 5);
});
test("ammoRemaining: magazine uses, single rounds quantity, none 0", () => {
  assert.equal(ammoRemaining({ type: "ammo", quantity: 3, system: { uses: { value: 14, max: 20 } } }), 14);
  assert.equal(ammoRemaining({ type: "ammo", quantity: 9, system: { uses: { value: 1, max: 1 } } }), 9);
  assert.equal(ammoRemaining({ type: "weapon", quantity: 2, system: {} }), 2);
  assert.equal(ammoRemaining(null), 0);
});
test("planSpend: caps at what's loaded", () => {
  assert.deepEqual(planSpend(20, 12), { take: 12, short: false, left: 8 });
  assert.deepEqual(planSpend(8, 12), { take: 8, short: true, left: 0 });
  assert.deepEqual(planSpend(0, 6), { take: 0, short: true, left: 0 });
});
test("refundAmount: gives back, capped at max", () => {
  assert.equal(refundAmount(8, 20, 12), 20); assert.equal(refundAmount(2, 20, 4), 6);
});
test("ammoUnit: batteries are charges", () => {
  assert.equal(ammoUnit({ system: { baseItem: "battery-commercial" } }), "charges");
  assert.equal(ammoUnit({ system: { baseItem: "rounds" } }), "rounds");
  assert.equal(ammoUnit(null), "rounds");
});
test("buttonLabel: exact copy", () => {
  assert.equal(buttonLabel({ kind: "auto-fire", cost: 12, targets: 6, unit: "rounds", glitched: false }), "Expend ammo (12 rounds for 6 targets)");
  assert.equal(buttonLabel({ kind: "auto-fire", cost: 2, targets: 1, unit: "charges", glitched: false }), "Expend ammo (2 charges for 1 target)");
  assert.equal(buttonLabel({ kind: "auto-fire", cost: null, targets: null, unit: "rounds", glitched: false }), "Expend ammo");
  assert.equal(buttonLabel({ kind: "area-fire", cost: 2, targets: null, unit: "rounds", glitched: false }), "Expend ammo (2 rounds)");
  assert.equal(buttonLabel({ kind: "area-fire", cost: 2, targets: null, unit: "rounds", glitched: true }), "Expend ammo (glitched: didn't fire)");
});
test("shortNotice: only when short", () => {
  assert.equal(shortNotice(8, 12, "rounds"), "⚠ only 8 loaded"); assert.equal(shortNotice(20, 12, "rounds"), null);
  assert.equal(shortNotice(8, 12, "charges"), "⚠ only 8 available");
});
test("buttonLabel: flat rate has no targets, a magazine says all", () => {
  const base = { unit: "rounds", glitched: false, targets: null };
  assert.equal(buttonLabel({ ...base, cost: 10, rule: { style: "flat" } }), "Expend ammo (10 rounds)");
  assert.equal(buttonLabel({ ...base, cost: 18, rule: { style: "magazine" } }), "Expend ammo (all 18 rounds)");
  assert.equal(buttonLabel({ ...base, cost: null, rule: { style: "magazine" } }), "Expend ammo");
});
test("ammoNotice: a magazine warns when empty or under the minimum", () => {
  const notice = (remaining, minimum, unit = "rounds", cost = remaining) => ammoNotice({ remaining, unit, rule: { style: "magazine", minimum } }, cost);
  assert.equal(notice(3, 10), "⚠ only 3 loaded, needs 10");
  assert.equal(notice(3, 10, "charges"), "⚠ only 3 available, needs 10");
  assert.equal(notice(10, 10), null);
  assert.equal(notice(1, 0), null);
  assert.equal(notice(0, 0), "⚠ only 0 loaded");
  assert.equal(notice(12, 10, "rounds", 15), "⚠ only 12 loaded");
});
