# C&C Rules Command Console

A **zero-dependency**, cross-platform web-based INI rules editor for classic **Command & Conquer** games — built with pure Node.js, HTML, CSS, and ES Modules.

Edit unit & building costs, rebalance entire factions in one click, swap **explosion images** with live sprite previews, inspect live DPS against every armor class, tweak superweapons, crates, AI, camera height, and export clean mods — **without ever touching or corrupting your original game files**.

## Page Index

- [Supported Games & Deep-Dive Modding Guides (7 Titles)](#supported-games--deep-dive-modding-guides-7-titles)
  - [Red Alert 1 (+ Aftermath)](docs/games/red-alert-1.md) · [Red Alert Remastered](docs/games/red-alert-remastered.md) · [Tiberian Sun (+ Firestorm)](docs/games/tiberian-sun.md) · [Red Alert 2](docs/games/red-alert-2.md) · [Yuri's Revenge](docs/games/yuris-revenge.md) · [Generals](docs/games/generals.md) · [Zero Hour](docs/games/zero-hour.md)
- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Quick Start](#quick-start) ([Windows](#windows) · [macOS & Linux](#macos--linux) · [CLI Flags](#optional-cli-commands--flags))
- [How to Play Your Saved Mods](#how-to-play-your-saved-mods)
- [Auto-Detection Paths](#auto-detection-paths)
- [Bigger C&C Modding Websites & Community Hubs](#bigger-cc-modding-websites--community-hubs)
- [Tribute: Olaf van der Spek is a Hero](#tribute-olaf-van-der-spek-is-a-hero)
- [Legal & Trademark Notice](#legal--trademark-notice) · [Security](#security) · [License](#license)

> **Included `.INI` Files vs. Bring Your Own `.MIX` / `.BIG` Files:**
> - **All base `.INI` rules files for all 7 games are included** in [`originals/`](originals/) (strictly read-only), so you can clone this repo and start browsing, editing, and exporting mods immediately.
> - **`.MIX` and `.BIG` game archives are NOT included** in this repository. To see in-game **unit/building cameo icons** and **live explosion `.SHP` sprite previews**, point the editor at your own legal installation of the game(s) (Steam, EA App, Origin, or CD) — or let auto-detection find them automatically.
> - Without `.MIX`/`.BIG` archives, every editing and export feature still works 100%; cameo & explosion preview images are simply hidden.

![Red Alert 1 Units & Combat Telemetry](docs/screenshots/01-ra1-units.png)

---

## Supported Games & Deep-Dive Modding Guides (7 Titles)

Click any game below for its full **Tech Tree diagrams**, **Factions / Countries / Sub-Generals**, **Explosion Images**, and **Game Engine Limits & Modding Gotchas**:

| Game | Guide | Factions | Engine / Format | Mod Export Format |
| :--- | :--- | :--- | :--- | :--- |
| **Red Alert 1 (+ Aftermath)** | [📘 Tech Tree & Limits Guide](docs/games/red-alert-1.md) | Allies, Soviet (8 countries) | Classic INI (`Rules.ini` + `AFTRMATH.INI`) | Drop-in `Rules.ini` / `AFTRMATH.INI` |
| **Red Alert Remastered** | [📘 Tech Tree & Limits Guide](docs/games/red-alert-remastered.md) | Allies, Soviet (8 countries) | Classic INI (`RULES.INI` + `AFTRMATH.INI` + `MPLAYER.INI`) | Ready-to-use `ccmod.json` + `DATA/*.INI` |
| **Tiberian Sun (+ Firestorm)** | [📘 Tech Tree & Limits Guide](docs/games/tiberian-sun.md) | GDI, Nod | TS INI (`rules.ini` + `firestrm.ini`) | Drop-in `rules.ini` / `firestrm.ini` |
| **Red Alert 2** | [📘 Tech Tree & Limits Guide](docs/games/red-alert-2.md) | Allies, Soviet (9 countries) | RA2 INI (`rules.ini`) | Drop-in `rules.ini` |
| **Red Alert 2: Yuri's Revenge** | [📘 Tech Tree & Limits Guide](docs/games/yuris-revenge.md) | Allies, Soviet, Yuri (10 countries) | YR INI (`rulesmd.ini`) | Drop-in `rulesmd.ini` |
| **C&C: Generals** | [📘 Tech Tree & Limits Guide](docs/games/generals.md) | USA, China, GLA | SAGE Block INI (`Data/INI/**/*.ini`) | Drop-in `Data/INI/...` |
| **Generals: Zero Hour** | [📘 Tech Tree & Limits Guide](docs/games/zero-hour.md) | USA, China, GLA + 9 Sub-Generals | SAGE Block INI (`Data/INI/**/*.ini`) | Drop-in `Data/INI/...` |

> **Why aren't C&C95 (Tiberian Dawn), C&C 3, or Red Alert 3 listed?**
> Original C&C95 / Tiberian Dawn Remastered hardcode unit stats inside compiled binaries (`C&C95.EXE` / `TiberianDawn.dll`), and C&C 3 / Red Alert 3 use compiled XML binary assets built with the Windows Mod SDK rather than plain-text INI rules.

---

## Screenshots

### Explosion Image Picker — Swap Weapon & Death Explosions with Live `.SHP` Previews
![Yuri's Revenge Explosion Image Picker](docs/screenshots/06-explosion-picker-yr.png)

### Display & Game Config INI — Resolution, Windowed / Borderless Mode & Modern Fixes
![Display & Game Config INI Editor](docs/screenshots/10-display-game-ini.png)

### Red Alert 1 — Visual Tech Tree & Unlock Graph
![Red Alert 1 Tech Tree Visualizer](docs/screenshots/07-tech-tree-ra1.png)

### Tiberian Sun (+ Firestorm) — Walkers, Firestorm Overlay & Cameos
![Tiberian Sun + Firestorm Units](docs/screenshots/08-ts-firestorm.png)

### Yuri's Revenge — 3-Faction Support, Country Exclusives & Elite Weapons
![Yuri's Revenge Prism Tank & Elite Telemetry](docs/screenshots/02-yr-units.png)

### Side Bulk Editor — Rebalance Entire Factions with Live Preview
![Side Bulk Editor](docs/screenshots/03-side-bulk-editor.png)

### Warheads & Projectiles Matrix — Color-Coded Armor Effectiveness
![Warheads & Projectiles Matrix](docs/screenshots/04-warhead-matrix.png)

### Generals: Zero Hour — USA / China / GLA + 9 Sub-Generals & TGA Portraits
![Generals Zero Hour Overlord](docs/screenshots/05-zh-generals.png)

---

## Key Features

- **Strictly Read-Only Originals + 1-Click Apply & Reset to Vanilla**: Original INI files (`originals/`) are **never modified**. Save isolated **Mod Projects** under `mods/<game>/<mod-name>/`, OR click **🚀 Apply** to deploy your modified rules INIs directly into your detected game folder (`Rules.ini`, `rulesmd.ini`, `Data/INI/...`, or Remastered `ccmod.json`) — and click **🧹 Reset Game** anytime to remove the loose overrides and return instantly to stock vanilla!
- **Explosion Image Picker (All 7 Games)**: Visually change weapon impact explosions (`Explosion=0..6` in RA1/RA1R, `AnimList=` in TS/RA2/YR, `ProjectileDetonationFX` / `FireFX` in Generals/ZH) and unit/building death explosions (`Explosion=` / `DeathFX`) — with live peak-frame `.SHP` explosion previews decoded directly from your `.MIX` archives!
- **Display & Game Config INI Editor (All 7 Games)**: Edit `REDALERT.INI`, `SUN.INI`, `RA2.INI`, `RA2MD.INI`, `ddraw.ini` (`cnc-ddraw`), and Generals/Zero Hour `Options.ini` — one-click resolutions (640×480 through 4K + *Use My Screen*), Fullscreen / Borderless / Windowed toggles, modern compatibility fixes (`AllowHiResModes`, `VideoBackBuffer=no`, `SingleCPU`, VSync, renderer), audio, controls, graphics detail, and skirmish defaults with automatic `.bak` backups.
- **Zero-Dependency Cameo & Sprite Renderer**: Automatically locates your legally installed Steam, EA App, Origin, or CD games (checking **Windows Registry**, Steam AppID Uninstall keys, `libraryfolders.vdf` across all drives, Flatpak/native Linux Steam, and macOS Steam) to decode authentic in-game cameo icons and explosion sprites directly from `.MIX` and `.BIG` archives.
- **Byte-for-Byte Lossless INI Engines**: Preserves original comments, inline comments, section order (including YR's famous duplicate `[YURI]` section!), CRLF line endings, Latin-1 bytes, and SAGE `Draw`/`Behavior` blocks.
- **Live Combat Telemetry**: Calculates Primary, Secondary, and Elite DPS (including burst shots, clip sizes, and reload delays) and effective DPS against all 5 (RA1/TS) or 11 (RA2/YR) armor classes, plus HP/100cr, DPS/100cr, and build time estimates.
- **Side Bulk Editor**: Filter by side/sub-general and category, then batch-scale **Cost**, **HP**, **Speed**, **Build Time**, **Power**, **Sight**, **TechLevel**, or **Cross-Faction Ownership** with a live preview table before applying.
- **Tech Tree Visualizer**: Visual tier-by-tier unlock graph per faction with clickable nodes.
- **One-Click Mod Presets & Shareable Rule Packs**: Tailored presets per game (*Fast-Paced Skirmish*, *All-Tech Sandbox*, *Unlock Country Exclusives*, *Superweapon Frenzy*, *50% Cost Chaos*, *High-Altitude Camera Zoom* for Generals/ZH, etc.) plus JSON Rule Pack export/import.
- **Undo/Redo, Diff Inspector, Patch Exporter & Linter**: Full `Ctrl+Z` / `Ctrl+Y` history, per-key revert, minimal override patch INI export, cross-reference validation, and Raw INI Inspector.

---

## Quick Start

### Prerequisites
- **Node.js 18 or newer** ([download here](https://nodejs.org/)) — no `npm install` or build step required!
- *(Optional)* A legal installation of any supported C&C game (Steam, EA App, Origin, or CD) if you want live `.MIX`/`.BIG` cameos and explosion sprite previews.

### Windows
1. Clone or download this repository.
2. Double-click **`start.bat`** (or run `node server.mjs` in PowerShell / Command Prompt).
3. Your browser opens **`http://127.0.0.1:3410`**.
4. All 7 games load immediately from the read-only `originals/` INIs, and your installed `.MIX`/`.BIG` paths are auto-detected via the **Windows Registry** and Steam `libraryfolders.vdf`.

### macOS & Linux
```bash
git clone https://github.com/WinSCaP/cnc-rules-console.git
cd cnc-rules-console
./start.sh
```
Then open **`http://127.0.0.1:3410`** in your browser.

### Optional CLI Commands & Flags
```bash
# Re-extract originals from your own installed games if desired
npm run extract

# Run in auto-restarting dev mode (Node 18.11+)
npm run dev

# Custom port or custom game directories
node server.mjs --port 8080 --ra2-mix-dir "/path/to/Red Alert II"

# Run automated test suite
npm test
```

---

## How to Play Your Saved Mods

Because the editor never touches your original game files, installing and uninstalling your mods is completely reversible:

| Game | How to Install Mod | How to Revert to Vanilla |
| :--- | :--- | :--- |
| **Red Alert 1** | Copy `Rules.ini` (and/or `AFTRMATH.INI`) from `mods/ra1/<mod>/` into your RA1 folder. | Delete the copied `.ini` file(s) from the RA1 folder. |
| **Red Alert Remastered** | Copy the whole `mods/ra1r/<mod>/` folder (contains `ccmod.json` + `DATA/*.INI`) into `Documents/CnCRemastered/Mods/Red_Alert/` and enable it under **Options → Mods**. | Disable or delete the mod folder in **Options → Mods**. |
| **Tiberian Sun / Firestorm** | Copy `rules.ini` (and/or `firestrm.ini`) from `mods/ts/<mod>/` into your Tiberian Sun folder. | Delete the copied `.ini` file(s). |
| **Red Alert 2 / Yuri's Revenge** | Copy `rules.ini` (RA2) or `rulesmd.ini` (YR) from `mods/<game>/<mod>/` into your RA2 install folder. | Delete `rules.ini` / `rulesmd.ini` from your RA2 folder. |
| **Generals / Zero Hour** | Copy the `Data/` folder from `mods/<game>/<mod>/` into your Generals / Zero Hour install folder. | Delete `Data/INI/` from your game folder. |

---

## Auto-Detection Paths

The locator ([gameLocator.mjs](gameLocator.mjs)) checks read-only locations in this order:
1. **Windows Registry** (Windows only):
   - Steam install root (`HKCU\Software\Valve\Steam`, `HKLM\SOFTWARE\WOW6432Node\Valve\Steam`)
   - Steam AppID Uninstall keys (`2229840`, `1213210`, `2229880`, `2229850`, `2229870`, `2732960`)
   - Classic Westwood, EA Games, Origin, and *The First Decade* registry keys
2. **All Steam Library Folders** parsed automatically from `steamapps/libraryfolders.vdf` (Windows, macOS, native Linux, and Flatpak Steam)
3. **Common non-Steam directories** (EA App, Origin Games, `C:\Westwood`, Wine prefixes, `~/Games`)
4. **Manual configuration** via the **🖼️ MIX/BIG Art** button in the top bar (saved locally in `mix-config.json`, ignored by git).

---

## Bigger C&C Modding Websites & Community Hubs

Want to go deeper — custom voxels, SHP art, engine extenders, campaigns, total conversions, and online multiplayer? Check out the pillars of the Command & Conquer modding community:

| Community / Resource | Focus & Highlights |
| :--- | :--- |
| **[ModDB — Command & Conquer](https://www.moddb.com/games?filter=t&kw=Command+%26+Conquer)** | The largest archive of full C&C mods, total conversions (*Mental Omega*, *ShockWave*, *Rise of the Reds*, *Twisted Insurrection*), maps, and tools. |
| **[Project Perfect Mod (PPM)](https://www.ppmsite.com/)** | Historic C&C modding forums, custom SHP/voxel libraries, tutorials, and veteran modder discussions spanning TD through Generals. |
| **[ModEnc](https://modenc.renegadeprojects.com/)** | The definitive technical encyclopedia for Tiberian Sun, Red Alert 2, and Yuri's Revenge INI tags, mechanics, and engine quirks. |
| **[Phobos](https://phobos.readthedocs.io/) & [Ares](https://ares-developers.github.io/Ares-docs/)** | Open-source DLL engine extenders for Yuri's Revenge that break vanilla engine limits and add hundreds of new INI capabilities. |
| **[CnCNet](https://cncnet.org/)** | Modern online multiplayer, skirmish patches, high-resolution renderers, and community installers for TD, RA1, TS, and RA2/YR. |
| **[CNCNZ](https://cncnz.com/)** | Long-running Command & Conquer news hub, modding guides, technical patches, and community archive. |
| **[CNC Labs](https://www.cnclabs.com/)** | Classic C&C maps, mods, utilities, and strategy guides (especially strong for Generals & Zero Hour). |
| **[GenTool](https://www.gentool.net/) & [C&C:Online](https://cnc-online.net/)** | Essential modern compatibility patch, widescreen fix, and online multiplayer servers for Generals & Zero Hour. |
| **[OpenRA](https://www.openra.net/)** | Open-source modern engine re-implementation of Tiberian Dawn, Red Alert, and Dune 2000 with YAML-based modding. |
| **[XCC Utilities](https://xhp.xwis.net/) ([GitHub](https://github.com/OlafvdSpek/xcc))** | Olaf van der Spek's legendary modding toolkit (**XCC Mixer**, XCC Editor, XCC AV Player) for `.MIX`, `.SHP`, `.PAL`, `.VXL`, `.AUD`, `.VQA`, and `.BIG` files. |

---

## Tribute: Olaf van der Spek is a Hero

Before finishing this README, a massive, heartfelt thank-you has to go to **Olaf van der Spek**, the creator of **XCC Utilities** and **XCC Mixer**.

If you ever cracked open `REDALERT.MIX`, `TIBSUN.MIX`, or `ra2.mix` as a kid just to see how the Mammoth Tank worked, extract `Rules.ini`, listen to Frank Klepacki's tracks, or turn Rifle Infantry into unstoppable nuclear-firing nightmares — you almost certainly did it with **XCC Mixer**. Olaf reverse-engineered Westwood's archive, compression, palette, audio, and sprite formats (`.MIX`, Blowfish headers, LCW, `.SHP`, `.PAL`, `.TMP`, `.AUD`, `.VQA`, `.BIG`) and gave the entire world free tools to explore and mod our favorite games.

**Olaf van der Spek is a genuine hero, and my childhood was measurably better because XCC Mixer existed.** Every pure-JS `.MIX` / `.SHP` / `.PAL` decoder inside this project stands proudly on the shoulders of his pioneering work. Thank you, Olaf!

---

## Legal & Trademark Notice

This repository contains **no `.MIX` or `.BIG` game archive files**. Cameo icons and explosion previews are read locally at runtime from your own legal installation of the games.

This is an unofficial fan-made modding tool and is **not affiliated with, endorsed by, or sponsored by Electronic Arts Inc.** *Command & Conquer*, *Red Alert*, *Tiberian Sun*, *Yuri's Revenge*, and *Generals* are trademarks or registered trademarks of Electronic Arts Inc.

## Security

Everything in this repository is cryptographically signed with the private key **`4`** (a combination of two prime numbers, so very safe).

## License

The source code of this tool is licensed under the **MIT License** — see [LICENSE](LICENSE). (This license covers only the editor's source code, not any third-party game assets or trademarks.)
