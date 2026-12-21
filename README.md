# Rack

A game launcher for Windows. It finds your games from Steam, Epic, GOG, Ubisoft Connect, the EA app, Battle.net and the Xbox app, scans any folder or drive for the rest, adds your ROMs with the emulators you have, fetches covers, and times how long you play, even when you start a game from somewhere else.

## Install

Download from [Releases](https://github.com/Hexnova-Nepal/rack/releases/latest):

- `Rack-Setup-<version>.exe` installs Rack and keeps it up to date on its own.
- `Rack-Portable-<version>.exe` runs from anywhere, such as a USB stick, and keeps its data next to itself. It tells you when a new version is out, but you download it yourself.

The files aren't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Click **More info**, then **Run anyway**. See [CODE_SIGNING.md](CODE_SIGNING.md) for the plan to fix this.

## What it does

- **Finds games** from seven stores on its own, and checks for new ones while it runs. Scanning a folder or drive recognises games by what's inside their folders: store files, game engines (Unity, Unreal, Godot, GameMaker, Ren'Py, RPG Maker, Source), and what each program says about itself. Installers, tools and ordinary apps are skipped.
- **ROMs**: pick your ROMs folder once. Rack works out each game's console (36 of them, from the NES to the PlayStation 3), finds the emulators on your PC (RetroArch with its cores, DuckStation, PCSX2, Dolphin, PPSSPP and 28 more), and adds the games with box art from the libretro collection. A game on several discs shows once, and new ROMs in the folder are added by themselves. You can choose the emulator for each console, or for one game.
- **Add a folder's games straight away** from the Add games menu: the games Rack is sure of are added at once, the others wait for you.
- **Times your play** from the tray, by watching for programs inside each game's folder. It uses direct Windows calls, not background PowerShell. Rack starts with Windows, hidden in the tray, so nothing goes untimed; turn this off in Settings.
- **Covers** from Steam and SteamGridDB, or picked from Google Images inside Rack.
- **Library tools**:
  - favourites, collections and play status;
  - automatic lists, filters, list view and hidden games;
  - select several games at once, and use the keyboard;
  - right-click menus everywhere.
- **Extra ways to start** a game (a mod manager or a config tool), plus desktop shortcuts and taskbar jump lists that count your time.
- **Save backups** with [Ludusavi](https://github.com/mtkennerly/ludusavi), which Rack can download for you.
- **Library backup** to a single `.rackbackup` file.
- **Themes**: eight ready-made looks (Rack, Nord, Dracula, Gruvbox, Catppuccin, Solarized, Synthwave, Forest), light, dark or system, with your own accent and font if you like.
- **Wallpaper**: your pictures, your games' artwork, or both, changing on a timer or with the time of day, or following the game you're looking at.
- **The rack**: 3 to 12 cartridges of your most played games; drag a game onto a cartridge to keep it there.
- **Drag and drop**: onto collections and lists, into your own order, Home rows you can arrange, and a desktop layout for Home.
- **Quick launch**: press Ctrl + Alt + Space anywhere in Windows, type a few letters of a game's name, press Enter.
- **Play stats**: time played per day, week and month, your most played games, and your longest sessions.
- **Folders that add their games by themselves**: Rack notices a new game in a folder you choose and adds it once it has finished copying or downloading.
- **Big libraries stay fast**: only the games on screen are drawn, and tiles use small copies of the covers.
- **Uninstall** through each game's own uninstaller or store, with safety checks before anything is deleted.

## Build it yourself

You need Node.js 20 or later.

```
npm install
npm start          # run it in development
npm test           # unit tests; the Windows-only ones run on Windows
npm run test:ui    # interface tests in Chromium (set CHROME_PATH if Playwright's isn't installed)
npm run dist       # build the installer and the portable .exe into dist/
```

Building on Windows needs nothing else. Building on Linux or macOS needs Wine for the installer.

## Releasing

GitHub Actions (`.github/workflows/build.yml`) runs the tests on Windows and builds both .exe files on every push. To publish a release:

1. Set `version` in `package.json` and update `RELEASE_NOTES.md`.
2. Commit and push to `main`.

When that version has no release yet, the workflow tests, builds, signs (once SignPath is set up) and publishes the GitHub Release `v<version>`. Pushing a tag like `v1.2.0` works too. Installed copies of Rack update themselves from that release.

## Where things are

| File | What it does |
| --- | --- |
| `src/main/main.js` | Starts the app, the window, the tray, menus, and every request the interface can make |
| `src/main/winapi.js` | Direct Windows calls: the list of running programs, and starting programs |
| `src/main/launch.js` | Works out how to start each game, and times play by watching running programs |
| `src/main/scan.js` | Steam, Epic and GOG games, and ROM folders that use one emulator for every file |
| `src/main/systems.js` | The consoles Rack knows: their file types, folder names and box art collections |
| `src/main/roms.js` | Finds ROMs in a folder and works out each one's console, from its file type, its folder or the disc's own header; groups discs into one game |
| `src/main/emulators.js` | The emulators Rack knows, where to find them, which one each console uses, and how to start a game with it |
| `src/main/boxart.js` | Box art for ROM games from the libretro thumbnail collection |
| `src/main/imagesize.js` | A picture's width and height, from its first bytes |
| `src/main/stores.js` | Ubisoft Connect, EA app, Battle.net and Xbox app games; Steam games you own |
| `src/main/detect.js` | Finds games in any folder or drive by what is inside their folders |
| `src/main/pe.js` | Reads a .exe's version info and imported DLLs |
| `src/main/covers.js` | Covers from Steam and SteamGridDB; descriptions, genres and years from the Steam store |
| `src/main/picker.js` | The Google Images cover picker window |
| `src/main/uninstall.js` | Works out how to uninstall a game, with safety checks |
| `src/main/backups.js` | Save backups through Ludusavi, and the library backup file |
| `src/main/wallpaper.js` | Wallpaper pictures from your folders, served by id only |
| `src/main/thumbs.js` | Small copies of covers, made the first time each is shown |
| `src/main/watch.js` | Watches the folders that add their games by themselves, and waits until they are quiet |
| `src/main/window.js` | Where the window opens, so it is never off-screen |
| `src/main/updates.js` | Updates from GitHub Releases |
| `src/main/store.js` | The library file, `library.json`, in the data folder |
| `src/main/vdf.js` | Reads Steam's .vdf and .acf files |
| `src/preload.js` | The bridge between the interface and the main process |
| `src/renderer/` | The interface: `app.js`, `styles.css`, `themes.js`, fonts, and the rack figure in `vendor/`; `stats.mjs` adds up play time; `quick.html`, `quick.js` and `match.mjs` are the quick-launch box |
| `build/installer.nsh` | An addition to the installer: uninstalling removes Rack from the programs Windows starts |
| `test/run.js` | Unit tests, with small real .exe files in `test/fixtures/bin`, and ROMs and discs built in the test |
| `test/ui/` | Interface tests in Chromium, with a stand-in for the main process (`npm run test:ui`) |
| `test/app/e2e.mjs` | The real app under Electron, end to end (`xvfb-run -a node test/app/e2e.mjs` on Linux) |

## Data

- Installed version: `%APPDATA%\Rack`.
- Portable version: a `Rack Data` folder next to the .exe.

Uninstalling Rack keeps your data, and takes Rack out of the programs Windows starts. Rack sends nothing about you anywhere; [CODE_SIGNING.md](CODE_SIGNING.md#privacy) lists the services it contacts.

## Known limits

- Battle.net games that Rack doesn't have a launch code for start from their .exe, which some of them refuse; those open best through Battle.net.
- EA and Ubisoft games may need their launcher running and signed in, the same as when you start them yourself.
- Steam games you own but haven't installed need a free Steam Web API key, and "Game details" set to Public in your Steam privacy settings.
- A game started outside Rack is timed only while Rack is running in the tray.
- The portable version doesn't update itself.
- Save backups cover the games in Ludusavi's database, which is large but not complete.
- Wallpaper art for games that aren't on Steam needs a SteamGridDB key; without one, those games show their blurred cover.
- The Home desktop keeps each game in a grid cell. On a smaller window, games that don't fit move to the nearest free cell.
- Play stats count only what Rack timed, from the last 300 sessions of each game.
- The quick-launch shortcut works only while Rack is running. If you turn off "Keep Rack running in the tray" and close the window, it stops.
- A folder on a network share, or a whole drive, is not watched file by file; its new games are added within half an hour.
- A folder that adds games by itself checks once its files have been still for 45 seconds. A download that stalls for longer than that can be added before it has finished; it works once the download completes.
- Small cover copies are made for JPEG and PNG covers. WebP, GIF and AVIF covers are drawn at full size.
- ROMs: arcade games (MAME, FinalBurn) and computers (DOS, Amiga, C64) aren't recognised yet. A folder of their files can still use "Use one emulator for a folder of any file type" on the Scan screen.
- ROMs: Rack can't download emulators, BIOS files or Switch keys for you. It links to each emulator's own site.
- ROMs: a disc image whose console Rack can't read (a .chd or .iso in a folder whose name doesn't say) waits for you to choose its console on the Add ROMs screen.
- ROMs: box art comes from the libretro collection, matched by name. A game named differently from No-Intro and Redump may get no box art, or another region's; change it on its page.
- Emulators are found where they are usually kept (Program Files, your Downloads, Desktop and Documents, folders named Emulators or Emulation, EmuDeck, Scoop, WinGet, Steam). One kept elsewhere: choose it in Settings › Emulators.
- No controller mode yet.

## Licence

MIT. See [LICENSE](LICENSE) for this project and the third-party parts it includes.
