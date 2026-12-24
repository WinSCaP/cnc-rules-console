# Command & Conquer: Red Alert Remastered — Modding & Tech Tree Guide

![Red Alert 1 / Remastered Units & Combat Telemetry](../screenshots/01-ra1-units.png)

## Overview

| Property | Value |
| :--- | :--- |
| **Release** | 2020 (Petroglyph Games / Lemon Sky Studios / EA) |
| **Engine** | Original Red Alert C++ DLL (`RedAlert.dll`) wrapped in modern 4K GlyphX renderer |
| **Primary Rules Files** | `RULES.INI`, `AFTRMATH.INI`, `MPLAYER.INI`, `TUTORIAL.INI`, `MISSION.INI` |
| **Mod Packaging** | Native **Mod Manager** using `ccmod.json` + `DATA/*.INI` (Steam Workshop ready!) |
| **Armor Classes (5)** | `none`, `wood`, `light`, `heavy`, `concrete` |

---

## Factions, Countries & Tech Tree

Red Alert Remastered preserves **100% of original Red Alert 1 + Counterstrike + Aftermath gameplay logic**, factions, countries, and tech trees:

- **Allies:** England (`Armor=1.1`), Germany (`Firepower=1.1`), France, Greece, Spain, Turkey — Chronosphere, GPS Satellite, Gap Generator, Cruisers, Longbows, Chrono Tank, Phase Transport.
- **Soviet:** USSR (`Cost=0.9`), Ukraine (`Groundspeed=1.1`) — Iron Curtain, Tesla Coils, Mammoth Tanks, MiGs, Yaks, Missile Subs, Tesla Tanks, Demolition Trucks, M.A.D. Tanks, Shock Troopers.

See the full tier diagrams and country tables in the [Red Alert 1 (+ Aftermath) Guide](red-alert-1.md) — every unit code, prerequisite, and explosion ID (`0..6`) matches identically.

---

## What's Different in Red Alert Remastered vs Classic RA1?

| Area | Classic RA1 (1996) | Red Alert Remastered (2020) |
| :--- | :--- | :--- |
| **Mod Loading** | Drop loose `Rules.ini` into game directory | Built-in **Options → Mods** folder (`ccmod.json` + `DATA/XML/` & `DATA/*.INI`) |
| **Multiplayer Rules** | Skirmish uses `Rules.ini` + `AFTRMATH.INI` | Multiplayer/Skirmish also respects `MPLAYER.INI` overrides |
| **Graphics Engine** | 8-bit 256-color `.SHP` sprites | Classic `.SHP` sprites (for Classic mode) + 4K TGA/DDS MegaTextures (for Remastered mode) |
| **Sidebar / Build Queue** | Single-item queue, narrow sidebar | Multi-tab sidebar with modern unit queuing |
| **Source Code** | Closed-source DOS/Win95 binary | **Official GPLv3 open-source DLL** (`RedAlert.dll`) — community mods can even recompile C++ logic! |

---

## Game Engine Limits & Modding Gotchas

- **Same Core `RedAlert.dll` Limits:** Even in 4K, the underlying simulation is still the 1996 `RedAlert.dll` logic:
  - Fixed unit/building/infantry/vessel/aircraft enum slots (no arbitrary new INI unit IDs without compiling a custom `RedAlert.dll`).
  - `[General] MaxDamage=1000` still caps single-hit damage unless raised.
  - `Explosion=0..6` maps to the classic 6 explosion visual families (rendered in 4K in Remastered mode!).
- **`ccmod.json` Required:** Dropping a loose `RULES.INI` into the Steam install directory will **not** load in Remastered! Your mod **must** live in a folder containing a valid `ccmod.json` manifest with `"game_type": "RA"` and your edited INIs inside a `DATA/` subfolder.
  - **Good news:** C&C Rules Command Console generates a ready-to-use `ccmod.json` + `DATA/*.INI` folder automatically whenever you save a Red Alert Remastered mod!
- **Case Sensitivity:** Keep filenames uppercase inside `DATA/` (`RULES.INI`, `AFTRMATH.INI`, `MPLAYER.INI`) so the virtual filesystem overlays them cleanly.
- **Achievements & Quickmatch:** Enabling a data mod disables ranked Quickmatch until toggled off under **Options → Mods**, while Skirmish, Custom Lobbies, and Campaign work normally.

---

## Installing & Reverting Your Mod

1. Save your mod project in **C&C Rules Command Console** (outputs to `mods/ra1r/<your-mod>/`, complete with `ccmod.json` and `DATA/*.INI`).
2. Copy the entire `mods/ra1r/<your-mod>/` folder into:
   - **Windows:** `Documents\CnCRemastered\Mods\Red_Alert\<your-mod>\`
   - **Linux (Steam Proton):** `<SteamLibrary>/steamapps/compatdata/1213210/pfx/drive_c/users/steamuser/Documents/CnCRemastered/Mods/Red_Alert/<your-mod>/`
3. Launch C&C Remastered Collection → **Red Alert** → **Options → Mods**, check your mod, and restart when prompted.
4. To revert, simply uncheck the mod in **Options → Mods**.
