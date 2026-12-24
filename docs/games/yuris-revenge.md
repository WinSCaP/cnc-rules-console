# Command & Conquer: Red Alert 2 — Yuri's Revenge — Modding & Tech Tree Guide

![Yuri's Revenge Units & Elite Weapons](../screenshots/02-yr-units.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 2001 (Westwood Pacific) |
| **Engine** | Enhanced RA2 Isometric Engine (the most heavily modded classic C&C engine in history via **Ares** & **Phobos**) |
| **Primary Rules Files** | `rulesmd.ini` · Art: `artmd.ini` · AI: `aimd.ini` · Sound: `soundmd.ini` |
| **Factions** | **3 Factions** across **10 Countries** (Allies 5, Soviet 4, Yuri 1) |
| **Armor Classes (11)** | `none`, `flak`, `plate`, `light`, `medium`, `heavy`, `wood`, `steel`, `concrete`, `special_1`, `special_2` |

---

## Factions & Countries

Yuri's Revenge keeps all 9 Red Alert 2 countries and adds **Yuri (`YuriCountry`)** as a full third asymmetric faction, plus major expansion units for Allies (**Battle Fortress**, **Guardian GI**, **Robot Tank**) and Soviets (**Boris**, **Siege Chopper**, **Battle Bunker**, **Industrial Plant**):

| Faction | Countries (`rulesmd.ini`) | Signature Expansion Units & Powers | Superweapons |
| :--- | :--- | :--- | :--- |
| **Allies** | `Americans`, `British`, `French`, `Germans`, `Alliance` | **Battle Fortress** (`BFRT`, open-topped crusher), **Guardian GI** (`GGI`), **Robot Tank** (`ROBO`, immune to mind control), **Prism Tank**, **Mirage Tank**, **Tanya** | **Chronosphere** (`GACSPH`), **Weather Control Device** (`GAWEAT`), **Force Shield** |
| **Soviet** | `Russians`, `Confederation`, `Africans`, `Arabs` | **Boris** (`BORIS`, MiG airstrike commando), **Siege Chopper** (`SCHP`), **Industrial Plant** (`NAINDP`, -25% vehicle cost), **Apocalypse Tank**, **Kirov**, **Battle Bunker** | **Iron Curtain** (`NAIRON`), **Nuclear Missile Silo** (`NAMISL`), **Spy Plane**, **Force Shield** |
| **Yuri** | `YuriCountry` | **Initiate**, **Brute**, **Virus**, **Yuri Clone**, **Yuri Prime** (`YURIPR`), **Slave Miner** (`SMIN`), **Lasher Tank**, **Gattling Tank**, **Magnetron**, **Mastermind**, **Floating Disc**, **Boomer Sub**, **Grinder** (`YAGRND`), **Cloning Vats** (`YACNST`/`NACLON`) | **Psychic Dominator** (`YAPPPT`), **Genetic Mutator** (`YAGMTR`), **Psychic Reveal**, **Force Shield** |

---

## Tech Tree (Yuri Faction)

*(For Allied and Soviet base tech trees, see the [Red Alert 2 Guide](red-alert-2.md) — Yuri's Revenge adds Robot Control Center → Robot Tank, Battle Lab → Battle Fortress / Boris / Industrial Plant.)*

```mermaid
flowchart LR
  YACNST["Construction Yard (YACNST)"] --> YAPOWR["Bio Reactor (YAPOWR)"]
  YAPOWR --> YABRCK["Barracks (YABRCK)"]
  YAPOWR --> YAREFN["Slave Miner (SMIN)"]
  YAREFN --> YAWEAP["War Factory (YAWEAP)"]
  YAREFN --> YARADR["Psychic Radar (YARADR)"]
  YAPOWR --> YAYARD["Submarine Pen (YAYARD)"]
  YAWEAP --> YAGRND["Grinder (YAGRND)"]
  YARADR --> YATECH["Battle Lab (YATECH)"]
  YAWEAP --> YATECH
  YATECH --> YAPPPT["Psychic Dominator (YAPPPT)"]
  YATECH --> YAGMTR["Genetic Mutator (YAGMTR)"]
  YATECH --> YACLON["Cloning Vats (YACLON)"]
  YATECH --> YURIPR["Yuri Prime / Mastermind / Floating Disc"]
  YAWEAP --> LASH["Lasher / Gattling / Chaos Drone / Magnetron"]
  YAYARD --> BOOM["Boomer Submarine (BSUB)"]
```

---

## Explosion Images (`AnimList=` & `Explosion=`)

![Yuri's Revenge Explosion Image Picker](../screenshots/06-explosion-picker-yr.png)

In Yuri's Revenge, both **Weapon Warheads (`AnimList=`)** and **Unit/Building Deaths (`Explosion=`)** can be swapped visually right in the console with live `.SHP` explosion previews from `conqmd.mix` / `conquer.mix`:

| Preset | INI Value | Visual Effect |
| :--- | :--- | :--- |
| **Standard Tank/Bldg** | `TWLT070,S_BANG48,S_BRNL58,S_CLSN58,S_TUMU60` | Classic multi-variant tank & building blast |
| **Nuclear Mushroom** | `NUKEANIM` | Giant tactical nuclear mushroom cloud |
| **Demo Truck Blast** | `DEMTEXP` | Mini-nuke shockwave & fireball |
| **Apocalypse Shell** | `APOCEXP` | Heavy twin-cannon explosion |
| **V3 / Massive Blast** | `VTEXPLOD` | Massive siege warhead blast |
| **Tesla Surge** | `KTSTLEXP` | Electric blue/white Tesla discharge |
| **Psychic Wave** | `YURICNTL` | Purple psychic shockwave ring |
| **Virus / Chaos Gas** | `CDGAS` | Green hallucinogenic/toxic cloud |

---

## Game Engine Limits & Modding Gotchas

- **Famous Duplicate `[YURI]` Section Quirk:** Westwood accidentally shipped **two `[YURI]` sections** in the official `rulesmd.ini`! Standard naive INI parsers corrupt or drop one of them — C&C Rules Command Console uses a lossless order-preserving block engine that handles duplicate sections cleanly byte-for-byte.
- **4-Part Crate Probabilities (`[Powerups]`):** Unlike RA1 (3 values), YR crates use 4 comma-separated fields (`weight, anim, allowInWater, param`), e.g. `Money=50,MONEY,yes,2000`.
- **`Soylent=` (Grinder Refund Value):** Yuri's Grinder refunds credits based on `Soylent=` (defaulting to `Cost=` if unset). If you lower a unit's `Cost` without checking `Soylent`, players can generate infinite money by grinding units!
- **Mind Control & Multi-Weapon Limits:**
  - `ImmuneToPsionics=yes` protects units from Yuri Clones, Masterminds, and Psychic Towers (but **not** necessarily the Genetic Mutator unless `Organic=no`!).
  - Open-topped transports (`OpenTopped=yes`, like Battle Fortress) allow garrisoned passengers to fire out; `Passengers=` + `SizeLimit=` govern who fits.
- **Hardcoded Vanilla Caps vs. Ares & Phobos:**
  - Vanilla `gamemd.exe` has a ~512-entry limit on some type arrays, 3 hardcoded faction sidebar themes (`AIBasePlanningSide=0/1/2`), and limited custom superweapon types.
  - Installing the open-source community DLL extenders **[Ares](https://ares-developers.github.io/Ares-docs/)** and **[Phobos](https://phobos.readthedocs.io/)** removes nearly every vanilla cap, adds 4+ custom factions, custom superweapons, shields, and hundreds of new `rulesmd.ini` tags!

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/yr/<your-mod>/`).
2. Copy `rulesmd.ini` directly into your Red Alert 2 / Yuri's Revenge install folder (next to `RA2MD.exe` / `ra2md.mix`).
3. To revert to vanilla, delete `rulesmd.ini` from your game folder.
