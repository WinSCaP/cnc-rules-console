# C&C Rules Command Console

A **zero-dependency**, cross-platform web-based INI rules editor for classic **Command & Conquer** games — built with pure Node.js, HTML, CSS, and ES Modules.

Edit unit & building costs, rebalance entire factions in one click, inspect live DPS against every armor class, tweak superweapons, crates, AI, camera height, and export clean mods — **without ever touching or corrupting your original game files**.

> **Bring Your Own Game Files (`.MIX` / `.BIG` / `.INI`):**
> This repository contains **zero** game files, `.INI` files, `.MIX`/`.BIG` archives, or cameo images.
> - **To see unit/building cameo images** (and auto-extract base rules), you must have your own legal installation of the game(s) (Steam, EA App, Origin, or CD) containing the original `.MIX` (RA1/TS/RA2/YR) or `.BIG` (Generals/Zero Hour) files.
> - **Without `.MIX`/`.BIG` files**, the editor still works for editing standalone `.INI` files via **Import INI** — cameo portraits are simply hidden.
>
> *(Screenshots below show cameos decoded locally at runtime from an installed copy of the games.)*

![Red Alert 1 Units & Combat Telemetry](docs/screenshots/01-ra1-units.png)

---

## Supported Games (7 Titles)

| Game | Engine / Format | Factions | Cameo Art Source | Mod Export Format |
| :--- | :--- | :--- | :--- | :--- |
| **Red Alert 1 (+ Aftermath)** | Classic INI (`Rules.ini` + `AFTRMATH.INI` overlay) | Allies, Soviet | `.MIX` / `.SHP` / `.PAL` | Drop-in `Rules.ini` / `AFTRMATH.INI` |
| **Red Alert Remastered** | Classic INI (`RULES.INI` + `AFTRMATH.INI` + `MPLAYER.INI`) | Allies, Soviet | `.MIX` / `.SHP` / `.PAL` | Ready-to-use `ccmod.json` + `DATA/*.INI` |
| **Tiberian Sun (+ Firestorm)** | TS INI (`rules.ini` + `firestrm.ini` overlay) | GDI, Nod | `.MIX` / `.SHP` / `.PAL` | Drop-in `rules.ini` / `firestrm.ini` |
| **Red Alert 2** | RA2 INI (`rules.ini`) | Allies, Soviet (+ 9 countries) | `.MIX` / `.SHP` / `.PAL` | Drop-in `rules.ini` |
| **Red Alert 2: Yuri's Revenge** | YR INI (`rulesmd.ini`) | Allies, Soviet, Yuri (+ 10 countries) | `.MIX` / `.SHP` / `.PAL` | Drop-in `rulesmd.ini` |
| **C&C: Generals** | SAGE Block INI (`Data/INI/**/*.ini`) | USA, China, GLA | `.BIG` / `.TGA` sprite sheets + `.CSF` | Drop-in `Data/INI/...` |
| **Generals: Zero Hour** | SAGE Block INI (`Data/INI/**/*.ini`) | USA, China, GLA + 9 Sub-Generals | `.BIG` / `.TGA` sprite sheets + `.CSF` | Drop-in `Data/INI/...` |

> **Why aren't C&C95 (Tiberian Dawn), C&C 3, or Red Alert 3 listed?**
> Original C&C95 / Tiberian Dawn Remastered hardcode unit stats inside compiled binaries (`C&C95.EXE` / `TiberianDawn.dll`), and C&C 3 / Red Alert 3 use compiled XML binary assets built with the Windows Mod SDK rather than plain-text INI rules.

---

## Screenshots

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

- **Strictly Read-Only Originals**: Original INI files (`originals/`) and your Steam/EA game folders are **never modified**. All saves go into isolated **Mod Projects** under `mods/<game>/<mod-name>/` with automatic `.history/` revision backups.
- **Zero-Dependency Auto-Extractor & Cameo Renderer**: Automatically locates your legally installed Steam, EA App, Origin, or CD games (checking **Windows Registry**, Steam AppID Uninstall keys, `libraryfolders.vdf` across all drives, Flatpak/native Linux Steam, and macOS Steam) to extract read-only base INIs and decode authentic in-game cameo icons directly from `.MIX` and `.BIG` archives.
- **Byte-for-Byte Lossless INI Engines**: Preserves original comments, inline comments, section order, CRLF line endings, Latin-1 bytes, and SAGE `Draw`/`Behavior` blocks.
- **Live Combat Telemetry**: Calculates Primary, Secondary, and Elite DPS (including burst shots, clip sizes, and reload delays) and effective DPS against all 5 (RA1/TS) or 11 (RA2/YR) armor classes, plus HP/100cr, DPS/100cr, and build time estimates.
- **Side Bulk Editor**: Filter by side/sub-general and category, then batch-scale **Cost**, **HP**, **Speed**, **Build Time**, **Power**, **Sight**, **TechLevel**, or **Cross-Faction Ownership** with a live preview table before applying.
- **Tech Tree Visualizer**: Visual tier-by-tier unlock graph per faction with clickable nodes.
- **One-Click Mod Presets & Shareable Rule Packs**: Tailored presets per game (*Fast-Paced Skirmish*, *All-Tech Sandbox*, *Unlock Country Exclusives*, *Superweapon Frenzy*, *50% Cost Chaos*, *High-Altitude Camera Zoom* for Generals/ZH, etc.) plus JSON Rule Pack export/import.
- **Undo/Redo, Diff Inspector, Patch Exporter & Linter**: Full `Ctrl+Z` / `Ctrl+Y` history, per-key revert, minimal override patch INI export, cross-reference validation, and Raw INI Inspector.

---

## Quick Start

### Prerequisites
- **Node.js 18 or newer** ([download here](https://nodejs.org/)) — no `npm install` or build step required!
- At least one supported Command & Conquer game installed (Steam, EA App, Origin, or CD), **or** your own `.ini` files to import.

### Windows
1. Clone or download this repository.
2. Double-click **`start.bat`** (or run `node server.mjs` in PowerShell / Command Prompt).
3. Your browser opens **`http://127.0.0.1:3410`**.
4. On first launch, your installed games are automatically detected via the **Windows Registry** and Steam `libraryfolders.vdf` and their read-only base INIs are extracted into `./originals/`.

### macOS & Linux
```bash
git clone https://github.com/WinSCaP/cnc-rules-console.git
cd cnc-rules-console
./start.sh
```
Then open **`http://127.0.0.1:3410`** in your browser.

### Optional CLI Commands & Flags
```bash
# Extract read-only originals from all detected installed games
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

## Legal & Trademark Notice

This repository contains **no copyrighted game assets, `.MIX`/`.BIG` archives, `.INI` files, or artwork**. All original game files and cameo icons are read locally at runtime from your own legal installation of the games.

This is an unofficial fan-made modding tool and is **not affiliated with, endorsed by, or sponsored by Electronic Arts Inc.** *Command & Conquer*, *Red Alert*, *Tiberian Sun*, *Yuri's Revenge*, and *Generals* are trademarks or registered trademarks of Electronic Arts Inc.

## Security

Everything in this repository is cryptographically signed with the private key **`4`** (a combination of two prime numbers, so very safe).

## License

The source code of this tool is licensed under the **MIT License** — see [LICENSE](LICENSE). (This license covers only the editor's source code, not any third-party game assets or trademarks.)
