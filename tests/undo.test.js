import { test } from "node:test";
import assert from "node:assert/strict";
import { makeAmmo, makeMessage, setWorld, warnings, removeDoc } from "./foundry-stub.js";
const { expend, undo } = await import("../scripts/area-fire-ammo.js");
const flag = (m) => m.flags["sf2e-area-fire-ammo"]?.expended;

test("undo: gives back the amount, keeping later Strikes", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 6); ammo.system.uses.value -= 1;
  await undo(m);
  assert.equal(ammo.system.uses.value, 19); assert.equal(flag(m), undefined);
});
test("undo: capped at the battery's max", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 6); ammo.system.uses.value = 18;
  await undo(m); assert.equal(ammo.system.uses.value, 20);
});
const tank = (o = {}) => makeAmmo({ value: 4, max: 8, baseItem: "chem-tank", autoDestroy: true, ...o });

test("undo: a destroyed tank goes back into the weapon", async () => {
  setWorld(); const m = makeMessage({ ammo: tank() });
  await expend(m, 4); await undo(m);
  const [restored] = m.item._source.system.subitems;
  assert.equal(restored._id, "a1"); assert.equal(restored.system.uses.value, 4); assert.equal(restored.system.uses.autoDestroy, true);
  assert.deepEqual(m.item.actor.created, []); assert.equal(flag(m), undefined);
});
test("undo: if the weapon was reloaded, the tank goes to the inventory instead", async () => {
  setWorld(); const m = makeMessage({ ammo: tank() });
  await expend(m, 4); m.item.ammo = makeAmmo();
  await undo(m);
  assert.deepEqual(m.item._source.system.subitems, []);
  const [restored] = m.item.actor.created;
  assert.equal(restored.system.uses.value, 4); assert.equal(restored.system.equipped.carryType, "worn");
  assert.equal(flag(m), undefined);
});
test("undo: ammo that wasn't loaded inside the weapon goes back to the inventory", async () => {
  setWorld(); const m = makeMessage({ ammo: tank({ loaded: false }) });
  await expend(m, 4); await undo(m);
  assert.equal(m.item.actor.created.length, 1); assert.deepEqual(m.item._source.system.subitems, []);
});
test("undo: single rounds go back to quantity, uncapped", async () => {
  setWorld(); const ammo = makeAmmo({ value: 1, max: 1, quantity: 5, baseItem: "projectile-ammo" }), m = makeMessage({ ammo });
  await expend(m, 4); await undo(m); assert.equal(ammo.quantity, 5);
});
test("undo: ammo gone warns and keeps the card expended", async () => {
  setWorld(); const ammo = makeAmmo(), m = makeMessage({ ammo });
  await expend(m, 6); removeDoc(ammo.uuid); await undo(m);
  assert.equal(flag(m).amount, 6);
  assert.deepEqual(warnings, ["The ammo this shot used is gone, so nothing was given back."]);
});
