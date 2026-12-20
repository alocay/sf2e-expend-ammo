# SF2e Expend Ammo

Adds an **Expend ammo** button to Area Fire and Auto-Fire chat cards in the SF2e system for Foundry VTT. The system spends ammo for Strikes, but not for these.

| 1. Place the cone | 2. Click the button |
| --- | --- |
| <img src="images/cone.png" width="380" alt="A 15-foot cone over three enemies"> | <img src="images/button.png" width="280" alt="An Auto-Fire card with the button Expend ammo (6 rounds for 3 targets)"> |

| 3. Confirm | 4. Undo if needed |
| --- | --- |
| <img src="images/confirm.png" width="300" alt="The confirm box: 3 targets, 6 rounds, 12 left"> | <img src="images/undo.png" width="280" alt="The same card after spending: Expended 6 rounds, with an Undo button"> |

## Features

- **Suggested cost:** Auto-Fire costs 2 per target (see [Settings](#settings) for other rules). Area Fire costs the weapon's expend.
- **Target count:** counts the creatures in the placed cone and updates as tokens move. With no cone, it uses the shooter's targets. Hidden tokens aren't counted unless the GM turns that on.
- **Confirm box:** correct the targets or cost before spending. **Shift-click** the button to skip this confirmation box and spend the suggested amount. If the button shows no amount, click normally and enter the targets.
- **Low ammo warning:** shows when there isn't enough. You can still spend what's there. Spare magazines aren't touched.
- **Undo:** gives back what the shot spent, including a chem tank it used up. Ammo spent by later Strikes stays spent.
- **[SF2e Glitching Items](https://github.com/alocay/sf2e-glitching-items) support (optional):** if the glitch check critically fails, the gun didn't fire, so the suggested cost is 0. Needs that module's **Apply glitch results to cards** setting on.

| No cone: counts your targets | Not enough ammo notice |
| --- | --- |
| <img src="images/targets.png" width="320" alt="Three targeted enemies and no cone"> | <img src="images/low_ammo.png" width="280" alt="The button with the warning: only 3 available"> |

## Good to know

- Player characters only. NPC cards, grenades and weapons with built-in ammo don't get the button.
- Only the player who posted the card and the GM can use it.
- A creature counts when its center is in the cone. Correct edge cases in the confirm box.

## Install

In Foundry: **Add-on Modules → Install Module**, then paste this manifest URL:

```
https://github.com/alocay/sf2e-expend-ammo/releases/latest/download/module.json
```

Requires Foundry v13 or v14 and the SF2e system.

## Settings

Set by the GM for the whole world. They only affect Auto-Fire; Area Fire always costs the weapon's expend.

| Setting | What it does | Default |
| --- | --- | --- |
| **Auto-Fire ammo cost** | **Ammo per target**, **Flat rate**, or **Full load** (everything loaded in the weapon) | Ammo per target |
| **Ammo per target** | Cost for each target | 2 |
| **Flat rate** | Cost of each Auto-Fire, however many targets | 10 |
| **Minimum for full load** | Warns when less than this is loaded. It never stops the shot. 0 means no minimum | 0 |
| **Count hidden tokens** | With **Ammo per target**: also count tokens in the cone that the GM has hidden. Players can tell from the number that something hidden is there | Off |

| Flat rate | Full load, under the minimum |
| --- | --- |
| <img src="images/flat_rate.png" width="280" alt="The button: Expend ammo (10 rounds)"> | <img src="images/full_load.png" width="280" alt="The button: Expend ammo (all 3 charges), with the warning: only 3 available, needs 5"> |

The settings window only shows the number for the chosen style. **Count hidden tokens** always shows. **Reset SF2e Expend Ammo** puts this module's settings back to default without touching other modules.

**Full load** only spends ammo that's loaded in the weapon. If a weapon draws from a stack in the inventory instead, it costs 2 per target.
