# Command & Conquer: Generals — Modding & Tech Tree Guide

![Generals / Zero Hour Editor Interface](../screenshots/05-zh-generals.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 2003 (EA Pacific) |
| **Engine** | **SAGE Engine** (3D W3D models, particle systems, block-structured `Object`/`Weapon`/`Armor` INI trees) |
| **Primary Rules Files** | `Data/INI/Object/*.ini`, `Weapon.ini`, `Armor.ini`, `Upgrade.ini`, `SpecialPower.ini`, `Science.ini`, `GameData.ini`, `PlayerTemplate.ini` |
| **Logic Tick Rate** | **30 logic frames/second** (all weapon delays like `DelayBetweenShots` and `ClipReloadTime` are in **milliseconds**, e.g. `1000` = 1 sec) |
| **Armor / Damage System** | Named `Armor` blocks in `Armor.ini` mapping 20+ damage types (`SMALL_ARMS`, `ARMOR_PIERCING`, `EXPLOSION`, `FLAME`, `POISON`, `RADIATION`, `LASER`, `GATTLING`, `SNIPER`, etc.) |

---

## Factions (3 Asymmetric Sides)

C&C: Generals broke from the Tiberium/Red Alert sidebar model and introduced **Builder units** (Dozers/Workers), **Generals Promotions** (`Science.ini`), and 3 deeply asymmetric modern factions:

| Faction | Economy | Power Grid | Signature Tech | Superweapon |
| :--- | :--- | :--- | :--- | :--- |
| **USA** (`America`) | Supply Center + **Chinook** airlift + **Supply Drop Zone** | Cold Fusion Reactor (upgradeable with Control Rods) | **Comanche**, **Raptor**, **Aurora Bomber**, **Paladin Tank** (point-defense laser), **Tomahawk**, **Pathfinder**, **Spy Drone**, **Strategy Center** (3 battle plans) | **Particle Uplink Cannon** (steerable orbital beam) |
| **China** (`China`) | Supply Center + Supply Trucks + **Hackers** (late-game cash) | Nuclear Reactor (can **Overcharge** for +50% power at HP cost) | **Overlord Tank** (modular Bunker/Gattling/Speaker turret), **Inferno Cannon**, **Nuke Cannon**, **MiG**, **Dragon Tank**, **Black Lotus**, **Horde Bonus** | **Nuclear Missile** (massive blast + lingering radiation) |
| **GLA** (`GLA`) | Supply Stash + **Workers** + **Black Market** + **Salvage Crates** | **No power required!** | **Tunnel Network** (instant global map teleportation), **GLA Holes** (buildings rebuild from rubble!), **Technical**, **Scorpion**, **Quad Cannon**, **Rocket Buggy**, **SCUD Launcher**, **Angry Mob**, **Jarmen Kell** | **SCUD Storm** (9 anthrax-tipped missiles) |

---

## Tech Trees

### USA Tech Tree
```mermaid
flowchart LR
  USACMD["Command Center"] --> USAPWR["Cold Fusion Reactor"]
  USAPWR --> USABRK["Barracks"]
  USAPWR --> USASUP["Supply Center"]
  USASUP --> USAWAF["War Factory"]
  USASUP --> USAAIR["Airfield"]
  USAWAF --> USADET["Detention Camp"]
  USAWAF --> USASTR["Strategy Center"]
  USASTR --> USASDZ["Supply Drop Zone"]
  USASTR --> USAPUC["Particle Cannon"]
  USASTR --> PAL["Paladin / Tomahawk / Aurora / Pathfinder"]
```

### China Tech Tree
```mermaid
flowchart LR
  CHNCMD["Command Center"] --> CHNPWR["Nuclear Reactor"]
  CHNPWR --> CHNBRK["Barracks"]
  CHNPWR --> CHNSUP["Supply Center"]
  CHNSUP --> CHNWAF["War Factory"]
  CHNSUP --> CHNAIR["Airfield"]
  CHNWAF --> CHNPRP["Propaganda Center"]
  CHNPRP --> CHNNUK["Nuclear Missile"]
  CHNPRP --> OVER["Overlord / Nuke Cannon / Hacker / Black Lotus"]
```

### GLA Tech Tree
```mermaid
flowchart LR
  GLACMD["Command Center"] --> GLABRK["Barracks"]
  GLACMD --> GLASUP["Supply Stash"]
  GLASUP --> GLAWAF["Arms Dealer"]
  GLAWAF --> GLAPAL["Palace"]
  GLAPAL --> GLABMK["Black Market"]
  GLAPAL --> GLASCD["SCUD Storm"]
  GLAPAL --> BUGGY["Rocket Buggy / SCUD Launcher / Angry Mob / Jarmen Kell"]
```

---

## Explosion & Visual FX (`ProjectileDetonationFX`, `FireFX`, `DeathFX`)

In the SAGE engine, explosions are defined as **FXLists** (combinations of 3D particle systems, light flashes, camera shake, scorch decals, and audio):
- **Weapon Impact (`ProjectileDetonationFX` in `Weapon.ini`):** Controls the exact explosion visual when a shell/missile hits (e.g. `WeaponFX_GenericTankShellDetonation`, `WeaponFX_NukeCannonDetonation`, `WeaponFX_ScudMissileDetonation`, `FX_FuelAirBombDetonation`).
- **Weapon Spawned Effects (`ProjectileDetonationOCL`):** Spawns persistent objects like nuclear radiation fields, anthrax pools, or shrapnel.
- **Muzzle Flash (`FireFX`):** Controls firing flash & smoke.
- **Unit/Building Destruction (`DeathFX` inside `Behavior = FXListDie`):** Controls the explosion played when a unit or structure dies!

---

## Game Engine Limits & Modding Gotchas

- **File Override Precedence:** Loose `.ini` files inside `<GeneralsDir>/Data/INI/` **automatically override** the matching `.ini` files packed inside `INI.big`! You never need to repack `.big` archives just to test INI edits.
- **Strict Block Syntax (`End`):** Every `Object`, `Weapon`, `Armor`, `Behavior`, `Draw`, `Body`, `WeaponSet`, and `ArmorSet` block **must** close with a matching `End`. One missing `End` triggers the infamous **"Serious Error"** crash on startup! C&C Rules Command Console edits lines surgically inside existing blocks so block nesting never breaks.
- **CommandSet Button Limit:** Classic Generals CommandSets have a strict **12-slot** (3×4) grid (`1`..`12`). Adding a 13th button without reorganizing slots won't display on the control bar.
- **Camera Height (`GameData.ini`):** Generals ships with a notoriously zoomed-in default camera (`MaxCameraHeight = 310`). Raising `MaxCameraHeight` to `500–650` (one click with our **High-Altitude Camera Zoom** preset!) dramatically improves tactical visibility on modern widescreen monitors without breaking gameplay.
- **Zero-Delay / Negative Health Crashes:** Setting `DelayBetweenShots = 0` or `MaxHealth = 0` can freeze or crash the SAGE simulation loop — keep `DelayBetweenShots >= 33` (1 logic frame) and `MaxHealth >= 1`.
- **Multiplayer Sync (`Mismatch`):** All players in a LAN/online match must have identical `Data/INI/` files or the game immediately triggers a **Synchronization Error (Mismatch)**.

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/generals/<your-mod>/Data/INI/...`).
2. Copy the `Data/` folder into your C&C: Generals installation directory.
3. To revert to vanilla, simply delete or rename the `Data/INI/` folder inside your Generals install directory (the originals inside `INI.big` are untouched).
