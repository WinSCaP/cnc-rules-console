# Command & Conquer: Red Alert 1 (+ Aftermath) — Modding & Tech Tree Guide

![Red Alert 1 Units & Combat Telemetry](../screenshots/01-ra1-units.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 1996 (Base) · 1997 (Counterstrike & Aftermath) |
| **Engine** | Westwood 2D Tile/SHP Engine (evolved from Tiberian Dawn) |
| **Primary Rules Files** | `Rules.ini` + `AFTRMATH.INI` (overlay) + `MPLAYER.INI` + `TUTORIAL.INI` |
| **Tick Rate** | **15 logic frames/second** at Normal game speed (`ROF=15` = 1 shot/sec) |
| **Armor Classes (5)** | `none` (Infantry), `wood` (Buildings/Light), `light` (Light Vehicles), `heavy` (Tanks), `concrete` (Defenses/Walls) |

---

## Factions & Countries

Red Alert 1 splits multiplayer into **2 sides** (Allies & Soviet) across **8 countries**, each with subtle stat multipliers defined directly in `Rules.ini`:

| Country | Side | Signature Bonus (`Rules.ini`) | Playstyle Notes |
| :--- | :--- | :--- | :--- |
| **England** | Allies | `Armor=1.1` (+10% HP) | Tougher Medium Tanks, Cruisers, and buildings |
| **France** | Allies | `ROF=1.1` (Note: higher ROF = slightly slower reload in RA1; often rebalanced in mods!) | Balanced European ally |
| **Germany** | Allies | `Firepower=1.1` (+10% weapon damage) | Hardest-hitting Medium Tanks, Longbows, Cruisers |
| **Greece / Spain / Turkey** | Allies | Baseline (`1.0` across all stats) | Standard Allied roster |
| **USSR** | Soviet | `Cost=0.9` (-10% cost on everything) | Economic powerhouse — cheaper Heavy/Mammoth Tanks & Tesla Coils |
| **Ukraine** | Soviet | `Groundspeed=1.1` (+10% ground speed) | Faster Heavy Tanks, Harvesters, and V2 Launchers |

> **Tip:** In RA1 `Rules.ini`, **lower `ROF`** shoots faster and **lower `Cost`/`BuildTime`** is cheaper/faster. The Countries editor in C&C Rules Command Console highlights green/red deltas automatically so you never invert a multiplier by accident.

### Faction Superweapons & Powers
- **Allies:** Chronosphere (`PDOX`), GPS Satellite (`ATEK`), Sonar Pulse (via Spy infiltrating Sub Pen), Nuclear Missile (`MSLO` — shared)
- **Soviet:** Iron Curtain (`IRON`), Spy Plane (`AFLD`), Paratroopers (`AFLD`), Parabombs (`AFLD`), Nuclear Missile (`MSLO` — shared)

---

## Tech Tree

![Red Alert 1 Tech Tree Visualizer](../screenshots/07-tech-tree-ra1.png)

### Allied Tech Tree
```mermaid
flowchart LR
  FACT["Construction Yard (FACT)"] --> POWR["Power Plant (POWR)"]
  POWR --> TENT["Barracks (TENT)"]
  POWR --> PROC["Ore Refinery (PROC)"]
  PROC --> WEAP["War Factory (WEAP)"]
  PROC --> DOME["Radar Dome (DOME)"]
  POWR --> SYRD["Naval Yard (SYRD)"]
  WEAP --> FIX["Service Depot (FIX)"]
  DOME --> ATEK["Allied Tech Center (ATEK)"]
  WEAP --> ATEK
  ATEK --> PDOX["Chronosphere (PDOX)"]
  ATEK --> GAP["Gap Generator (GAP)"]
  ATEK --> MSLO["Missile Silo (MSLO)"]
  DOME --> HPAD["Helipad (HPAD)"]
  SYRD --> DD["Destroyer / Gunboat"]
  ATEK --> CA["Cruiser (CA)"]
  TENT --> E1["Rifle / Rocket / Tanya / Spy / Medic"]
  WEAP --> TNK["Light & Medium Tank / Artillery / Ranger"]
  ATEK --> CTNK["Chrono Tank / Phase Transport (Aftermath)"]
```

### Soviet Tech Tree
```mermaid
flowchart LR
  FACT["Construction Yard (FACT)"] --> POWR["Power Plant (POWR)"]
  POWR --> BARR["Barracks (BARR)"]
  BARR --> KENN["Kennel (KENN)"]
  POWR --> PROC["Ore Refinery (PROC)"]
  PROC --> WEAP["War Factory (WEAP)"]
  PROC --> DOME["Radar Dome (DOME)"]
  POWR --> SPEN["Sub Pen (SPEN)"]
  WEAP --> TSLA["Tesla Coil (TSLA)"]
  WEAP --> FIX["Service Depot (FIX)"]
  DOME --> AFLD["Airfield (AFLD)"]
  DOME --> STEK["Soviet Tech Center (STEK)"]
  WEAP --> STEK
  STEK --> IRON["Iron Curtain (IRON)"]
  STEK --> MSLO["Missile Silo (MSLO)"]
  STEK --> MAMM["Mammoth Tank (4TNK)"]
  STEK --> DTRK["Demo Truck / MAD Tank / Tesla Tank (Aftermath)"]
  SPEN --> MSUB["Submarine / Missile Sub (Aftermath)"]
  AFLD --> MIG["Yak / MiG Attack Planes"]
```

### Key Tier Breakdown

| Tier | Allied Unlocks | Soviet Unlocks |
| :--- | :--- | :--- |
| **T1–T2 (Early)** | Rifle (`E1`), Rocket (`E3`), Pillbox (`PBOX`), Ranger (`JEEP`), Light Tank (`1TNK`) | Rifle (`E1`), Grenadier (`E2`), Flame Tower (`FTUR`), Attack Dog (`DOG`), Heavy Tank (`3TNK`) |
| **T3–T5 (Mid)** | Medium Tank (`2TNK`), Turret (`GUN`), Gunboat (`PT`), Destroyer (`DD`), Mechanic (`MECH`), Medic (`MEDI`) | V2 Rocket (`V2RL`), Yak (`YAK`), Submarine (`SS`), Service Depot (`FIX`), Shock Trooper (`SHOK`) |
| **T6–T8 (High)** | Artillery (`ARTY`), Longbow (`HELI`), Radar Jammer (`MRJ`), Spy (`SPY`), Tanya (`E7`) | Tesla Coil (`TSLA`), MiG (`MIG`), Hind (`HIND`), Tesla Tank (`TTNK`), Missile Sub (`MSUB`) |
| **T9–T10 (Endgame)** | Cruiser (`CA`), Gap Generator (`GAP`), Chronosphere (`PDOX`), Chrono Tank (`CTNK`), Missile Silo (`MSLO`) | Mammoth Tank (`4TNK`), Iron Curtain (`IRON`), Demo Truck (`DTRK`), M.A.D. Tank (`QTNK`), Missile Silo (`MSLO`) |

---

## Explosion Images (`Explosion=0..6`)

![Red Alert 1 Explosion Picker](../screenshots/09-ra1-explosion-picker.png)

In Red Alert 1, weapon impact explosions are controlled on the **Warhead** section via `Explosion=0..6`:

| Value | Effect | Primary SHP Sprite |
| :---: | :--- | :--- |
| `0` | None | *(none)* |
| `1` | Piff (Bullet impact) | `PIFF.SHP` |
| `2` | Piffs (Machine gun sparks) | `PIFFPIFF.SHP` |
| `3` | Fire (Vehicle / Napalm fireball) | `FBALL1.SHP` / `VEH-HIT1.SHP` |
| `4` | Frags (AP shrapnel burst) | `FRAG1.SHP` |
| `5` | Pops (Heavy artillery HE) | `ART-EXP1.SHP` |
| `6` | Atomic Nuke mushroom cloud | `ATOMSFX.SHP` |

---

## Game Engine Limits & Modding Gotchas

- **Hardcoded Unit/Building Roster:** You **cannot add brand-new unit/building section IDs** in classic RA1 — the engine reads a fixed internal table of unit, infantry, building, vessel, and aircraft IDs (`1TNK`, `4TNK`, `FACT`, etc.). To create "new" units, repurpose unused/mission slots (like `TRUK`, `CARR`, `STNK`, or `ANT1`–`ANT3`) and override `Image=` and `Name=`.
- **Object Pool Caps (`[Maximums]`):** Classic RA1 enforces hard heap limits on simultaneous objects (`Players`, `Aircraft`, `Anim`, `Building`, `Bullet`, `Factory`, `Infantry`, `Overlay`, `Smudge`, `Team`, `TeamType`, `Template`, `Terrain`, `Trigger`, `Unit`, `Vessel`, `Projectile`, `Weapon`, `Warhead`). Exceeding object limits crashes or blocks spawns.
- **TechLevel `-1` vs `11+`:** Setting `TechLevel=-1` or `>10` hides a unit from normal skirmish (which defaults to `TechLevel=10`). Setting `TechLevel=1` makes any unit buildable immediately once its `Prerequisite=` is met.
- **`AFTRMATH.INI` Overlay Rule:** When playing Aftermath skirmish/multiplayer, `AFTRMATH.INI` loads **after** `Rules.ini` and overrides any duplicate keys. Always verify whether a unit (like `TTNK`, `CTNK`, `SHOK`, `4TNK`) is overridden in `AFTRMATH.INI`!
- **`Image=` Limit:** Sprite names must be **≤ 8 characters** (classic 8.3 DOS/MIX filename limit).
- **Zero-Cost / Zero-ROF Hazards:** Setting `ROF=0` can freeze or crash firing loops (use `ROF=1` minimum). Setting `Cost=0` on a buildable object causes instant zero-tick production quirks.
- **Damage Caps:** `[General] MaxDamage=1000` clamps all single-hit weapon damage unless you raise `MaxDamage` first!

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/ra1/<your-mod>/`).
2. Copy `Rules.ini` (and `AFTRMATH.INI` if edited) directly into your Red Alert 1 installation folder (next to `RA95.exe` / `REDALERT.MIX`).
3. To revert to 100% vanilla, simply delete the copied `.ini` file(s) from your game folder.
