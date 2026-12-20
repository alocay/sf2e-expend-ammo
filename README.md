# SF2e Area Fire Ammo

A Foundry VTT module for the SF2e system. The system doesn't spend ammo for Area Fire or Auto-Fire, so this adds an **Expend ammo** button to those cards.

## The button

| Card | Button |
| --- | --- |
| Auto-Fire, cone placed (or targets selected) | `Expend ammo (12 rounds for 6 targets)` |
| Auto-Fire, no cone and no targets | `Expend ammo` |
| Area Fire | `Expend ammo (2 rounds)` |
| Not enough loaded | adds `⚠ only 8 loaded` (batteries: `available`); you can still click it |
| After spending | `Expended 12 rounds` and **Undo** |

- Auto-Fire costs 2 per target. Area Fire costs the weapon's expend.
- The count follows the cone and the tokens in it. Without a cone, it uses the shooter's selected targets.
- Batteries say "charges" instead of "rounds".
- The player who posted the card and the GM can use the button. Others see it disabled.

## Confirm box

Clicking the button shows the weapon, what's loaded and the result, e.g. `12 rounds → 8 left`. Correct the number of targets (Auto-Fire) or the cost (Area Fire) if needed, then press **Expend** or Enter. **Shift-click** the button to skip the box and spend the suggested amount.

Only loaded ammo is spent. If there isn't enough, it spends what's there. Spare magazines aren't touched.

## Undo

**Undo** gives back the amount that was spent, to the same ammo item. Strikes fired since then stay spent. If the shot destroyed the ammo (e.g. an emptied chem tank), Undo brings it back: into the weapon, or into the inventory if the weapon has been reloaded since. If the item is gone for another reason, nothing is given back.

## Good to know

- Player characters only. NPC cards don't get the button.
- Hidden creatures aren't counted: the count only includes tokens you can see, so it can differ between players and the GM.
- A creature is counted when its center is in the cone. Correct edge cases in the confirm box.
- Counting from the cone needs a system version that places areas as scene regions. Otherwise the shooter's targets are used.
- Disposable ammo (chem tanks, projectile rounds) is destroyed when the last of it is spent, as with a Strike. Batteries stay at 0.
- Works with [SF2e Glitching Items](https://github.com/alocay/sf2e-glitching-items), but doesn't need it. If the glitch check critically fails, the button reads `Expend ammo (glitched: didn't fire)` and suggests 0.

## Install

In Foundry: **Add-on Modules → Install Module**, and paste this manifest URL:

```
https://github.com/alocay/sf2e-area-fire-ammo/releases/latest/download/module.json
```

Works with Foundry v12–v14.
