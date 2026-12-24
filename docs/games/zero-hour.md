# Command & Conquer: Generals – Zero Hour — Modding & Tech Tree Guide

![Generals Zero Hour — Overlord & Sub-General Controls](../screenshots/05-zh-generals.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 2003 (EA Los Angeles) |
| **Engine** | Upgraded **SAGE Engine** (expanded with 9 Sub-General `PlayerTemplate` factions, 14-slot CommandBar, and expanded `ObjectCreationList` / `Upgrade` logic) |
| **Primary Rules Files** | `Data/INI/Object/*.ini` (160+ files!), `Weapon.ini`, `Armor.ini`, `Upgrade.ini`, `SpecialPower.ini`, `Science.ini`, `GameData.ini`, `PlayerTemplate.ini` |
| **Playable Factions** | **12 Total** — Base USA, Base China, Base GLA + **9 Specialized Sub-Generals** (plus hidden **Boss General** `Leang` in Challenge mode!) |

---

## All 12 Factions & Sub-Generals

Zero Hour is famous for its **9 Sub-Generals**, each defined as a separate `Side` in `PlayerTemplate.ini` with custom unit variants (`AirF_`, `Lazr_`, `SupW_`, `Tank_`, `Infa_`, `Nuke_`, `Chem_`, `Demo_`, `Slth_` prefixes in `Data/INI/Object/FactionUnit.ini`):

### USA (4 Playable Sides)
| General | `Side` INI Key | Specialty & Signature Units | Key Trade-offs |
| :--- | :--- | :--- | :--- |
| **Base USA** | `America` | Full balanced USA roster (Paladin, Tomahawk, Comanche, Aurora, Particle Cannon) | None |
| **Air Force General (Granger)** | `AmericaAirForceGeneral` | **King Raptor**, **Combat Chinook**, **Stealth Comanche**, **Carpet Bomber**, **Point-Defense Lasers** on all aircraft, Spectre Gunship | No tanks (Crusader/Paladin) or Tomahawks |
| **Laser General (Townes)** | `AmericaLaserGeneral` | **Laser Tank** (power-linked), **Laser Turret**, cheaper Patriots & Power | No Tomahawks or heavy artillery; army shuts down on low power! |
| **Superweapon General (Alexander)** | `AmericaSuperWeaponGeneral` | **EMP Patriot**, **Aurora Alpha** (fuel-air bomb!), half-price **Particle Cannons** ($2500), Advanced Cold Fusion | No tanks (Crusader/Paladin) or Tomahawks |

### China (4 Playable Sides)
| General | `Side` INI Key | Specialty & Signature Units | Key Trade-offs |
| :--- | :--- | :--- | :--- |
| **Base China** | `China` | Full balanced China roster (Battlemaster, Overlord, Inferno, Nuke Cannon, ECM Tank, Helix) | None |
| **Tank General (Kwai)** | `ChinaTankGeneral` | **Emperor Overlord** (built-in Speaker + Bunker), starts with **Veteran Tanks**, cheaper Battlemasters/Gattlings, Tank Drop | No Nuke Cannon, Inferno Cannon, or Artillery Barrage |
| **Infantry General (Fai)** | `ChinaInfantryGeneral` | **Assault Troop Crawler**, **Assault Helix**, **Minigunner**, **Super Hacker**, starts with **Veteran Infantry** | No Battlemasters, Overlords, or Gattling Tanks |
| **Nuclear General (Tao)** | `ChinaNukeGeneral` | **Nuclear Battlemasters** (fast + explode on death!), **Nuclear Overlords**, **Nuclear MiGs**, Isotope Stability, cheaper Nuke Silo | Slightly pricier non-nuclear options |

### GLA (4 Playable Sides)
| General | `Side` INI Key | Specialty & Signature Units | Key Trade-offs |
| :--- | :--- | :--- | :--- |
| **Base GLA** | `GLA` | Full balanced GLA roster (Scorpion, Marauder, Quad, Buggy, Battle Bus, SCUD Storm) | None |
| **Toxin General (Thrax)** | `GLAChemGeneral` | **Anthrax Gamma** upgrade, **Toxin Rebel**, **Toxin Tunnel Network**, toxin-tipped missiles & shells | No stealth ambush specialists |
| **Demolition General (Juhziz)** | `GLADemolitionGeneral` | **Demolition Upgrade** (every unit becomes a suicide bomb!), **Demo Bikes**, **Advanced Demo Traps**, stronger SCUD Storm | No stealth units or Toxin Tractor |
| **Stealth General (Kassad)** | `GLAStealthGeneral` | **Camo Netting** for all buildings, **GPS Scrambler**, **Hijacker**, **Stealth Rebel**, **Stealth Quad** | No heavy tanks (Scorpion/Marauder) |

> **Bulk Editing Tip:** In C&C Rules Command Console's **Side Bulk Editor**, you can target **all USA / all China / all GLA** OR single out **just one specific Sub-General** (e.g. `Only: China Nuke` or `Only: USA Air Force`) to rebalance their exact unit costs, build times, or HP!

---

## Tech Tree & Zero Hour Additions

Zero Hour extends the base [Generals Tech Trees](generals.md) with key expansion units and upgrades:
- **USA:** **Microwave Tank** (disables buildings/defenses), **Avenger** (laser point-defense + target painting), **Fire Base** (artillery bunker), **Spectre Gunship** & **Leaflet Drop** Generals Powers.
- **China:** **ECM Tank** (deflects missiles & disables vehicles), **Helix** (flying bunker/napalm/gattling gunship), **Listening Outpost**, **Internet Center** (safe hacker garrison + satellite hack).
- **GLA:** **Battle Bus** (8-passenger rolling bunker that converts into a fortified wreck on death!), **Combat Cycle**, **Saboteur** (building infiltration), **Sneak Attack** tunnel power.

```mermaid
flowchart TD
  BASE["Base Faction Command Center"] --> TIER1["Tier 1: Barracks / Supply / War Factory / Airfield"]
  TIER1 --> TIER2["Tier 2: Strategy Center / Propaganda Center / Palace"]
  TIER2 --> TIER3["Tier 3: Superweapons + Secondary Economy (Drop Zone / Internet Center / Black Market)"]
  TIER1 -.-> PROMO["Generals Promotions (Ranks 1 → 5 via XP)"]
  PROMO -.-> POWERS["Unlockable Powers: A-10 / Spectre / MOAB / Carpet Bomb / EMP / Artillery / Sneak Attack / Anthrax Bomb"]
```

---

## Game Engine Limits & Modding Gotchas

- **Zero Hour `INIZH.big` Override Layer:** Zero Hour loads `INI.big` first, then `INIZH.big`, then loose files in `<ZeroHourDir>/Data/INI/`. Because each Sub-General has its own cloned `Object` definitions (e.g., `Nuke_ChinaTankOverlord` vs `ChinaTankOverlord` vs `Tank_ChinaTankEmperorOverlord`), editing only the base unit does **not** affect the Sub-General clones unless you use the **Side Bulk Editor** (which hits all matching faction variants at once!).
- **14-Slot CommandSet Limit:** Zero Hour expanded the CommandBar to **14 slots** (`1`..`14`), up from 12 in vanilla Generals.
- **512 / Hard Object & Pathfinding Limits:** Massive unit spam (>300–500 active units with complex weapons/particles) degrades SAGE's single-threaded pathfinder and 30fps logic loop.
- **Explosion & Particle FX (`ProjectileDetonationFX` & `DeathFX`):** Zero Hour includes hundreds of dramatic FXLists (`WeaponFX_NukeCannonDetonation`, `FX_FuelAirBombDetonation`, `FX_Nuke`, `WeaponFX_ScudMissileDetonation`, `FX_AnthraxBombExplosion`). You can swap any weapon's impact explosion or any unit's `DeathFX` directly in the editor!
- **Community Patches (GenPatcher / Gentool / SuperHacker):** On modern Windows 10/11 & Linux Proton, **[GenTool](https://www.gentool.net/)** and **GenPatcher** fix widescreen FOV, high-FPS compatibility, and online multiplayer via **C&C:Online**.

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/zh/<your-mod>/Data/INI/...`).
2. Copy the `Data/` folder into your Generals: Zero Hour installation directory.
3. To revert to vanilla, delete or rename the `Data/INI/` folder inside your Zero Hour directory.
