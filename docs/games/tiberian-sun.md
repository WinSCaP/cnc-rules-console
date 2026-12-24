# Command & Conquer: Tiberian Sun (+ Firestorm) — Modding & Tech Tree Guide

![Tiberian Sun + Firestorm Units & Cameos](../screenshots/08-ts-firestorm.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 1999 (Tiberian Sun) · 2000 (Firestorm Expansion) |
| **Engine** | Westwood Voxel/SHP Isometric Engine (first C&C engine with deformable 3D voxel terrain, lighting, and dynamic bridges) |
| **Primary Rules Files** | `rules.ini` + `firestrm.ini` (overlay) · Art: `art.ini` + `artfs.ini` · AI: `ai.ini` + `aifs.ini` |
| **Tick Rate** | **15 logic frames/second** at standard speed (skirmish speed slider scales up to 60 fps) |
| **Armor Classes (5)** | `none` (Infantry), `wood` (Structures), `light` (Light Vehicles/Aircraft), `heavy` (Walkers/Tanks), `concrete` (Walls/Defenses) |

---

## Factions

Tiberian Sun features **2 asymmetric factions** with radically different base defenses, mobility (walkers & hovercraft vs subterranean & stealth), and Firestorm expansion units:

| Faction | Philosophy | Signature Tech | Superweapons |
| :--- | :--- | :--- | :--- |
| **GDI** (`GDI`) | Heavy armor, walkers, orbital firepower, hovercraft | Modular **Component Towers** (Vulcan / RPG / SAM), **Sonic Disruptor**, **Mammoth Mk. II** (`MMCH`), **Jumpjet Infantry**, **Firestorm Defense Wall** (`GAFIRE`), **Juggernaut** (`JUGG` - Firestorm), **Mobile EMP** (`MEMP` - Firestorm) | **Ion Cannon** (`GAPLUG` + Upgrade), **Drop Pods**, **EMP Cannon** (`GAPULSE`) |
| **Brotherhood of Nod** (`Nod`) | Stealth, subterranean ambushes, artillery, cyborgs & chemical warfare | **Stealth Generator** (`NASTLH`), **Subterranean APC / Devil's Tongue**, **Tick Tank** (deployable), **Artillery**, **Obelisk of Light** (`NAOBEL`), **Cyborg Commando** (`CYC2`), **Mobile Stealth** (`SGEN` - Firestorm), **Fist of Nod / Cyborg Reaper** (`REAP` - Firestorm) | **Cluster Missile** (`NAMISL`), **Multi-Missile** (`NAMISL`), **Chemical Missile** (`NAWAST`), **Hunter-Seeker Drone** (`NATECH`) |

---

## Tech Tree

### GDI Tech Tree
```mermaid
flowchart LR
  GACNST["Construction Yard (GACNST)"] --> GAPOWR["Power Plant (GAPOWR)"]
  GAPOWR --> GAPILE["Barracks (GAPILE)"]
  GAPOWR --> PROC["Tiberium Refinery (PROC)"]
  PROC --> GAWEAP["War Factory (GAWEAP)"]
  PROC --> GARADR["Radar (GARADR)"]
  GAWEAP --> GADEPT["Service Depot (GADEPT)"]
  GARADR --> GAPLUG["Upgrade Center (GAPLUG)"]
  GAWEAP --> GAPLUG
  GAPLUG --> GATECH["GDI Tech Center (GATECH)"]
  GATECH --> MMCH["Mammoth Mk. II (MMCH)"]
  GATECH --> SONIC["Disruptor (SONIC)"]
  GATECH --> GAFIRE["Firestorm Generator (GAFIRE)"]
  GARADR --> GAHPAD["Helipad (GAHPAD)"]
  GAHPAD --> ORCA["Orca Fighter / Bomber / Carryall"]
  GAWEAP --> TITAN["Wolverine / Titan / Hover MLRS / Juggernaut"]
```

### Nod Tech Tree
```mermaid
flowchart LR
  NACNST["Construction Yard (NACNST)"] --> NAPOWR["Power Plant (NAPOWR)"]
  NAPOWR --> NAHAND["Hand of Nod (NAHAND)"]
  NAPOWR --> PROC["Tiberium Refinery (PROC)"]
  PROC --> NAWEAP["War Factory (NAWEAP)"]
  PROC --> NARADR["Radar (NARADR)"]
  NAWEAP --> NADEPT["Service Depot (NADEPT)"]
  NARADR --> NATECH["Temple of Nod (NATECH)"]
  NAWEAP --> NATECH
  NATECH --> NAMISL["Nod Missile Silo (NAMISL)"]
  NATECH --> NASTLH["Stealth Generator (NASTLH)"]
  NATECH --> CYC2["Cyborg Commando (CYC2)"]
  NATECH --> NAOBEL["Obelisk of Light (NAOBEL)"]
  NAWEAP --> TTNK["Attack Cycle / Buggy / Tick Tank / Artillery / Stealth Tank"]
  NARADR --> NAHPAD["Helipad (NAHPAD)"]
  NAHPAD --> SCRIN["Banshee / Harpy"]
```

---

## Explosion Images (`Explosion=` & `AnimList=`)

Tiberian Sun replaced RA1's fixed `0..6` numbers with **named animation lists** defined under `[Animations]` in `rules.ini` and mapped to `.SHP` sprites in `art.ini`:

- **Units & Buildings (`Explosion=`):** e.g. `Explosion=TWLT070,S_BANG48,S_BRNL58,S_CLSN58,S_TUMU60` — randomly picks from the comma-separated animations on death.
- **Warheads (`AnimList=`):** e.g. `EXPLOMED,EXPLOLRG`, `TWLT026,TWLT036,TWLT050,TWLT070,TWLT100`, `PULSEFX1,PULSEFX2`, `PIFFPIFF`.
- **Editor Support:** Both the **Units** tab and **Weapons / Warheads** tabs provide curated explosion presets, full `[Animations]` autocomplete, and live `.SHP` peak-frame previews when your `.MIX` files are connected.

---

## Game Engine Limits & Modding Gotchas

- **Registration Lists Required for New Objects:** Unlike RA1, Tiberian Sun **DOES allow adding brand-new units, buildings, weapons, warheads, and animations!** However, every new section **must** also be registered in its corresponding master list (`[InfantryTypes]`, `[VehicleTypes]`, `[AircraftTypes]`, `[BuildingTypes]`, `[Warheads]`, `[Animations]`, `[SuperWeaponTypes]`, `[VoxelAnims]`).
- **`firestrm.ini` Overlay:** Firestorm loads `firestrm.ini` (and `artfs.ini`) on top of `rules.ini`. Keys edited in `rules.ini` can be shadowed by `firestrm.ini` when playing Firestorm unless edited in `firestrm.ini` or toggled via the **Firestorm Overlay** switch in the console.
- **Voxel (`.VXL`) + HVA vs `.SHP`:** Vehicles and aircraft use 3D voxels (`.VXL` + `.HVA` animation skeleton), while infantry, buildings, and explosions use 2D `.SHP` sprites. Walkers like the Titan (`MMCH` / `TITAN`) use multi-section `.HVA` limb animations.
- **Upgrade Plug-in Limit:** Structures using `Upgrades=` (Power Plant turbines, Component Towers, Upgrade Center) support a maximum of **3 upgrade slots** cleanly (`Upgrades=3`).
- **Tiberium & Ion Storms:** Ion Storms (`[General] IonStorms=yes`) disable hovercraft, aircraft, and radar — units with `TiberiumProof=yes` survive Tiberium fields without damage, and `TiberiumHeal=yes` heals mutants/cyborgs inside Tiberium.
- **Memory & List Limits:** Classic `GAME.EXE` has an ~256–512 entry ceiling on some type lists (like `[BuildingTypes]`/`[VehicleTypes]`) and strict 8-character `.SHP`/`.VXL` art names. Community patches like **Vinifera** and **TS-Patches (CnCNet)** dramatically raise stability and add modern widescreen support.

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/ts/<your-mod>/`).
2. Copy `rules.ini` (and `firestrm.ini` if playing Firestorm) directly into your Tiberian Sun install folder.
3. To revert to vanilla, delete the copied `rules.ini` / `firestrm.ini` files.
