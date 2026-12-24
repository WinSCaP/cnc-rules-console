# Command & Conquer: Red Alert 2 — Modding & Tech Tree Guide

![Side Bulk Editor — Rebalance Entire Factions](../screenshots/03-side-bulk-editor.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 2000 (Westwood Pacific) |
| **Engine** | Upgraded Tiberian Sun Isometric Voxel/SHP Engine |
| **Primary Rules Files** | `rules.ini` · Art: `art.ini` · AI: `ai.ini` · Sound: `sound.ini` |
| **Tick Rate** | **15 logic frames/second** base (60 fps at max skirmish speed) |
| **Armor Classes (11)** | `none`, `flak`, `plate`, `light`, `medium`, `heavy`, `wood`, `steel`, `concrete`, `special_1`, `special_2` |

---

## Factions & 9 Countries

Red Alert 2 expands the 2-faction Allied vs. Soviet conflict into **9 playable countries**, each granting a **unique exclusive unit or building** via `RequiredHouses=`:

| Country | INI Key | Side | Exclusive Unit / Structure |
| :--- | :--- | :--- | :--- |
| **America** | `Americans` | Allies | **Airborne Paratroopers** (free Paradrop support power via Air Force Command HQ) |
| **Great Britain** | `British` | Allies | **Sniper** (`SNIPE`) — extreme-range anti-infantry specialist |
| **France** | `French` | Allies | **Grand Cannon** (`GTGCAN`) — massive long-range anti-armor siege defense |
| **Germany** | `Germans` | Allies | **Tank Destroyer** (`TNKD`) — heavy anti-tank assault gun |
| **Korea** | `Alliance` | Allies | **Black Eagle** (`BEAG`) — faster, tougher, higher-damage Harrier |
| **Russia** | `Russians` | Soviet | **Tesla Tank** (`TTNK`) — mobile lightning tank (no power drain) |
| **Cuba** | `Confederation` | Soviet | **Terrorist** (`TERROR`) — fast explosive suicide infantry |
| **Libya** | `Africans` | Soviet | **Demolition Truck** (`DTRUCK`) — mini-nuke suicide truck |
| **Iraq** | `Arabs` | Soviet | **Desolator** (`DESO`) — irradiates terrain and melts infantry/light armor |

> **One-Click Mod Idea:** Use the **Unlock Country Exclusives** preset (or click **Unlock for All Countries** on any unit) to clear `RequiredHouses=` so every Allied or Soviet country can build all 9 signature units!

---

## Tech Tree

### Allied Tech Tree
```mermaid
flowchart LR
  GACNST["Construction Yard (GACNST)"] --> GAPOWR["Power Plant (GAPOWR)"]
  GAPOWR --> GAPILE["Barracks (GAPILE)"]
  GAPOWR --> GAREFN["Ore Refinery (GAREFN)"]
  GAREFN --> GAWEAP["War Factory (GAWEAP)"]
  GAREFN --> GAAIRC["Airforce Command HQ (GAAIRC)"]
  GAPOWR --> GAYARD["Naval Shipyard (GAYARD)"]
  GAWEAP --> GADEPT["Service Depot (GADEPT)"]
  GAAIRC --> GATECH["Battle Lab (GATECH)"]
  GAWEAP --> GATECH
  GATECH --> GACSPH["Chronosphere (GACSPH)"]
  GATECH --> GAWEAT["Weather Control Device (GAWEAT)"]
  GATECH --> PRISM["Prism Tank / Mirage Tank / Chrono Legionnaire / Tanya"]
  GAAIRC --> RKT["Rocketeer / Harrier / Black Eagle"]
  GAYARD --> CARRIER["Destroyer / Aegis / Aircraft Carrier"]
```

### Soviet Tech Tree
```mermaid
flowchart LR
  NACNST["Construction Yard (NACNST)"] --> NAPOWR["Tesla Reactor (NAPOWR)"]
  NAPOWR --> NAHAND["Barracks (NAHAND)"]
  NAPOWR --> NAREFN["Ore Refinery (NAREFN)"]
  NAREFN --> NAWEAP["War Factory (NAWEAP)"]
  NAREFN --> NARADR["Radar Tower (NARADR)"]
  NAPOWR --> NAYARD["Naval Shipyard (NAYARD)"]
  NAWEAP --> NADEPT["Service Depot (NADEPT)"]
  NARADR --> NATECH["Battle Lab (NATECH)"]
  NAWEAP --> NATECH
  NATECH --> NAIRON["Iron Curtain (NAIRON)"]
  NATECH --> NAMISL["Nuclear Missile Silo (NAMISL)"]
  NATECH --> NACLON["Cloning Vats (NACLON)"]
  NATECH --> NANRCT["Nuclear Reactor (NANRCT)"]
  NATECH --> APOC["Apocalypse Tank / Kirov Airship / Yuri / Crazy Ivan"]
  NAYARD --> DREAD["Typhoon Sub / Sea Scorpion / Dreadnought"]
```

---

## Warheads, Armor Matrix & Explosion Images

![Warheads & Projectiles Matrix](../screenshots/04-warhead-matrix.png)

- **11 Armor Classes:** Unlike RA1/TS (5 classes), RA2 splits armor into **11 classes**, letting you tune infantry vs. elite infantry (`none`/`flak`/`plate`), light/medium/heavy vehicles, buildings (`wood`/`steel`/`concrete`), Terror Drones (`special_1`), and interceptable missiles (`special_2`, like V3/Dreadnought rockets).
- **Explosion Images (`AnimList=` & `Explosion=`):** Iconic RA2 explosion sprites include `TWLT070,S_BANG48,S_BRNL58,S_CLSN58,S_TUMU60` (standard tank/building), `NUKEANIM` (tactical nuke cloud), `DEMTEXP` (Libyan Demo Truck blast), `APOCEXP`, `VTEXPLOD`, `KTSTLEXP` (Tesla), and `HTRKPUFF` (Flak).

---

## Game Engine Limits & Modding Gotchas

- **Strict 11-Value `Verses=` Format:** Every Warhead `Verses=` string **must** contain exactly 11 comma-separated percentages (e.g. `100%,100%,100%,75%,50%,25%,50%,25%,25%,100%,100%`). Missing entries silently default or misalign armor classes — our Warhead Matrix automatically validates and formats all 11 values!
- **Generic Prerequisite Tokens:** RA2 uses abstract prerequisites like `POWER`, `PROC`, `BARRACKS`, `FACTORY`, `RADAR`, and `TECH` (defined under `[General]`) so units automatically work with both Allied and Soviet structures.
- **Veterancy (`ElitePrimary=` / `VeteranAbilities=`):** Units gain massive power spikes at Elite rank via separate `ElitePrimary=` / `EliteSecondary=` weapons, plus abilities (`STRONGER`, `FIREPOWER`, `ROF`, `SIGHT`, `FASTER`, `SELF_HEAL`, `SENSORS`, `EXPLODES`).
- **Country Multipliers:** RA2 countries support granular per-category multipliers (`CostUnitsMult`, `CostInfantryMult`, `CostBuildingsMult`, `IncomeMult`, `BuildTimeUnitsMult`, etc.).
- **Superweapon Limit in Base RA2:** Vanilla `game.exe` hardcodes superweapon types (`Type=LightningStorm`, `Type=Nuke`, `Type=IronCurtain`, `Type=ChronoSphere`, `Type=ParaDrop`) — you can tune recharge times, damage, and animations freely, while brand-new custom superweapon behaviors require Yuri's Revenge + **Ares** / **Phobos**.
- **Sidebar / Image Naming:** Cameo icons live in `art.ini` (`Cameo=XXXXICON`) and must be **≤ 8 characters**.

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/ra2/<your-mod>/`).
2. Copy `rules.ini` into your Red Alert 2 installation directory (next to `RA2.exe` / `ra2.mix`).
3. To revert to vanilla, delete `rules.ini` from your Red Alert 2 folder.
