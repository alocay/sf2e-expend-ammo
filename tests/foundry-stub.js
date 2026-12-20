// The small slice of Foundry the entry script touches, for node tests.
export const hooks = {};
export const warnings = [];
export const rerendered = [];
/** Registered settings by key, and the values tests override. */
export const registered = {};
const values = {};
const settings = {
  register: (_scope, key, data) => { registered[key] = data; },
  get: (_scope, key) => values[key] ?? { autoFireStyle: "target", perTarget: 2, countHidden: false, flatRate: 10, loadedMinimum: 0 }[key]
};
const register = (name, fn) => (hooks[name] ??= []).push(fn);
globalThis.Hooks = { on: register, once: register };
globalThis.ui = { notifications: { warn: (m) => warnings.push(m), error: (m) => warnings.push(m) }, chat: { updateMessage: (m) => rerendered.push(m.id) } };
globalThis.foundry = { data: { fields: { NumberField: class { constructor(o) { Object.assign(this, o); } } } }, utils: { isNewerVersion: () => true, debounce: (fn) => fn, deepClone: structuredClone, escapeHTML: (s) => s } };
globalThis.fromUuid = async (uuid) => docs.get(uuid) ?? null;
globalThis.fromUuidSync = (uuid) => docs.get(uuid) ?? null;
const docs = new Map();

const setPath = (obj, path, value) => {
  const keys = path.split("."), last = keys.pop();
  keys.reduce((o, k) => (o[k] ??= {}), obj)[last] = value;
};

/** Ammo that clamps like the system's AmmoPF2e#_preUpdate: an autoDestroy item can't be written to 0 uses. */
export function makeAmmo({ value = 20, max = 20, quantity = 1, baseItem = "battery", autoDestroy = false, type = "ammo", rules = [], loaded = true } = {}) {
  const ammo = { id: "a1", uuid: "Ammo.1", name: "Battery", type, quantity, parentItem: null, loaded, system: { baseItem, quantity, rules, uses: { value, max, autoDestroy } } };
  ammo.update = async (changes) => {
    const min = ammo.system.uses.autoDestroy ? 1 : 0;
    for (const [k, v] of Object.entries(changes)) setPath(ammo, k, k === "system.uses.value" ? Math.max(min, v) : v);
    ammo.quantity = ammo.system.quantity;
  };
  ammo.toObject = () => structuredClone({ _id: ammo.id, name: ammo.name, type, system: ammo.system });
  ammo.delete = async () => { ammo.deleted = true; docs.delete(ammo.uuid); if (ammo.weapon) ammo.weapon.ammo = null; };
  docs.set(ammo.uuid, ammo);
  return ammo;
}

export function makeMessage({ id = "m1", type = "auto-fire", ammo = makeAmmo(), ammoData = { builtIn: false }, expend = 2, actorType = "character", flags = {} } = {}) {
  const weapon = { name: "Rifle", uuid: "Weapon.1", ammo, subitems: [], system: { ammo: ammoData, expend }, _source: { system: { subitems: [] } } };
  weapon.actor = { type: actorType, created: [], createEmbeddedDocuments: async (_type, data) => { weapon.actor.created.push(...data); } };
  weapon.update = async (changes) => { weapon._source.system.subitems = changes["system.subitems"]; };
  if (ammo) {
    ammo.weapon = weapon;
    if (ammo.loaded) { ammo.parentItem = weapon; weapon.subitems.push(ammo); }
  }
  const message = { id, item: weapon, author: { id: "u1" }, speaker: { token: "me" }, flags: { sf2e: { context: { type }, origin: { uuid: "Weapon.1" } }, ...flags } };
  message.update = async (changes) => { for (const [k, v] of Object.entries(changes)) setPath(message, k, v); };
  message.unsetFlag = async (scope, key) => { delete message.flags[scope][key]; };
  return message;
}

export function setWorld({ userId = "u1", isGM = false, targets = [], messages = [], rule = {} } = {}) {
  for (const key of Object.keys(values)) delete values[key];
  Object.assign(values, rule);
  globalThis.game = { version: "14.1", settings, system: { id: "sf2e" }, user: { id: userId, isGM, targets: new Set(targets.map((id) => ({ id }))) }, messages: { contents: messages } };
  globalThis.canvas = { scene: { regions: [], tokens: [] } };
  warnings.length = rerendered.length = 0;
}
export const removeDoc = (uuid) => docs.delete(uuid);
