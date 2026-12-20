// The Auto-Fire cost settings, and their extras in Foundry's settings window.

import { DEFAULT_PER_TARGET, MODULE_ID } from "./ammo-math.js";

const DEFAULTS = { autoFireStyle: "target", perTarget: DEFAULT_PER_TARGET, countHidden: false, flatRate: 10, loadedMinimum: 0 };

/** The settings shown only for their own style. countHidden always shows. */
const FIELDS_FOR_STYLE = { target: ["perTarget"], flat: ["flatRate"], loaded: ["loadedMinimum"] };

export function registerSettings(onChange) {
  const register = (key, data) =>
    game.settings.register(MODULE_ID, key, { scope: "world", config: true, default: DEFAULTS[key], onChange, ...data });
  const wholeNumber = (key) =>
    new foundry.data.fields.NumberField({ required: true, nullable: false, integer: true, min: 0, initial: DEFAULTS[key] });

  register("autoFireStyle", {
    name: "Auto-Fire ammo cost",
    hint: "How the cost of an Auto-Fire is worked out. The rules use ammo per target. Area Fire always costs the weapon's expend.",
    type: String,
    choices: { target: "Ammo per target", flat: "Flat rate", loaded: "Full load" }
  });
  register("perTarget", {
    name: "Ammo per target",
    hint: "For the Ammo per target style. Default: 2.",
    type: wholeNumber("perTarget")
  });
  register("flatRate", {
    name: "Flat rate",
    hint: "For the Flat rate style: what each Auto-Fire costs, however many targets. Default: 10.",
    type: wholeNumber("flatRate")
  });
  register("loadedMinimum", {
    name: "Minimum for full load",
    hint: "For the Full load style, which spends everything loaded: warns when less than this is loaded. It never stops the shot. 0 means no minimum.",
    type: wholeNumber("loadedMinimum")
  });
  register("countHidden", {
    name: "Count hidden tokens",
    hint: "Only used by the Ammo per target style: also count tokens in the cone that the GM has hidden. Players can tell from the number on the button that something hidden is there. Default: off.",
    type: Boolean
  });
}

/** How this table works out the cost of an Auto-Fire. */
export function autoFireRule() {
  const get = (key) => game.settings.get(MODULE_ID, key);
  return { style: get("autoFireStyle"), perTarget: get("perTarget"), flatRate: get("flatRate"), minimum: get("loadedMinimum") };
}

export const countsHidden = () => game.settings.get(MODULE_ID, "countHidden");

/**
 * Show only the chosen style's settings, and add a reset for this module alone (Foundry's own resets every module).
 * If Foundry's window changes and this finds nothing, the plain settings still work.
 */
export function onRenderSettings(root) {
  const input = (key) => root?.querySelector?.(`[name="${MODULE_ID}.${key}"]`);
  const group = (key) => input(key)?.closest(".form-group");
  const style = input("autoFireStyle");
  const styleGroup = group("autoFireStyle");
  if (!style || !styleGroup || styleGroup.dataset.expendAmmo) return;
  styleGroup.dataset.expendAmmo = "true";

  const showChosen = () => {
    for (const [name, keys] of Object.entries(FIELDS_FOR_STYLE)) {
      for (const key of keys) {
        const el = group(key);
        // Not the hidden attribute: the window's search box resets that.
        if (el) el.style.display = name === style.value ? "" : "none";
      }
    }
  };
  style.addEventListener("change", showChosen);
  showChosen();

  const last = group("countHidden") ?? styleGroup;
  last.insertAdjacentHTML("afterend", `<div class="form-group">
    <label>Reset to default</label>
    <div class="form-fields"><button type="button" data-expend-ammo-reset>Reset SF2e Expend Ammo</button></div>
    <p class="hint">Only this module's settings. Press Save Changes to keep it.</p>
  </div>`);
  root.querySelector("[data-expend-ammo-reset]")?.addEventListener("click", () => {
    for (const [key, value] of Object.entries(DEFAULTS)) {
      const el = input(key);
      if (el?.type === "checkbox") el.checked = value;
      else if (el) el.value = value;
    }
    showChosen();
  });
}
