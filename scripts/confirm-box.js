// The confirm box: shows what's loaded and lets the target count (or cost) be corrected.

import { ammoNotice, amountText, autoFireCost, loadedWord, parseCount, planSpend } from "./ammo-math.js";

/** Whether the box asks for targets. Otherwise it asks for the cost itself. */
const asksTargets = (info) => info.rule?.style === "target";

/** What the box shows for the typed number. */
export function boxState(info, text) {
  const { remaining, unit, rule } = info;
  const n = parseCount(text);
  const cost = asksTargets(info) ? autoFireCost(n, rule.perTarget) : n;
  return {
    cost,
    line: `${amountText(cost, unit)} → ${planSpend(remaining, cost).left} left`,
    notice: ammoNotice(info, cost)
  };
}

/** Resolves the final cost, or null on cancel. */
export async function openConfirmBox({ info, cost, targets }) {
  const esc = foundry.utils.escapeHTML;
  const byTarget = asksTargets(info);
  const how = { target: `${info.rule?.perTarget} per target`, flat: "Flat rate", magazine: "Entire magazine" }[info.rule?.style];
  const loaded = info.ammo ? `${esc(info.ammo.name)}: ${amountText(info.remaining, info.unit)} ${loadedWord(info.unit)}` : "No ammo loaded";
  const content = `<div class="sf2e-afa-box">
    <p><strong>${esc(info.weapon.name)}</strong><br>${loaded}${how ? `<br>${how}` : ""}</p>
    <div class="form-group">
      <label>${byTarget ? "Targets" : "Cost"}</label>
      <div class="form-fields"><input type="number" name="afaCount" min="0" step="1" value="${(byTarget ? targets : cost) ?? ""}"></div>
    </div>
    <p><span data-afa-line></span> <strong data-afa-notice></strong></p>
  </div>`;
  const title = "Expend ammo";

  const input = (root) => root.querySelector("[name=afaCount]");
  const read = (root) => boxState(info, input(root).value).cost;
  const activate = (root) => {
    const refresh = () => {
      const { line, notice } = boxState(info, input(root).value);
      root.querySelector("[data-afa-line]").textContent = line;
      root.querySelector("[data-afa-notice]").textContent = notice ?? "";
    };
    input(root).addEventListener("input", refresh);
    refresh();
  };

  if (foundry.utils.isNewerVersion(game.version, "13")) {
    const result = await foundry.applications.api.DialogV2.wait({
      window: { title },
      content,
      rejectClose: false,
      render: (_event, dialog) => activate(dialog.element),
      buttons: [
        // Wrapped, because a bare 0 could be taken for "no result"
        { action: "expend", label: "Expend", default: true, callback: (_event, _button, dialog) => ({ cost: read(dialog.element) }) },
        { action: "cancel", label: "Cancel", callback: () => null }
      ]
    });
    return result?.cost ?? null;
  }
  return new Promise((resolve) => {
    new Dialog({
      title,
      content,
      default: "expend",
      render: (html) => activate(html[0].closest?.(".dialog") ?? html[0]),
      close: () => resolve(null),
      buttons: {
        expend: { label: "Expend", callback: (html) => resolve(read(html[0])) },
        cancel: { label: "Cancel", callback: () => resolve(null) }
      }
    }).render(true);
  });
}
