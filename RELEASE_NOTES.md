## What's new in Rack 1.4

**ROMs, the easy way.** Choose Add games › Add ROMs and pick the folder that holds your ROMs. Rack works out which console each game is for, finds the emulators on your PC, and adds the games with their box art. There is nothing to set up per console.
- 36 consoles, from the NES and Mega Drive to the PlayStation 3, Wii U and Switch. Rack goes by each file's type, the folder it's in (SNES, Super Nintendo, PS1, PlayStation, and the folder names EmulationStation and EmuDeck use), and for disc images, the disc's own header. A PlayStation disc and a Saturn disc in the same folder both land in the right place.
- A game on several discs shows once and starts at disc 1. Emulators that can change discs get a playlist of all of them.
- Box art comes from the libretro collection, in the right region. Box art that's wider than tall shows whole, instead of cut to fit.
- Rack finds 33 emulators where people keep them: RetroArch (with whichever cores you have), DuckStation, PCSX2, Dolphin, PPSSPP, RPCS3, Cemu, Ryujinx, melonDS, Azahar, xemu, Xenia, Flycast and more. It picks the best one for each console, and you can choose another in Settings › Emulators, or for one game on its page. A console with no emulator gets a link to download one from its own site.
- New ROMs you put in the folder are added by themselves.
- Consoles get their own section in the sidebar, and a Console filter.

**Add a folder's games straight away.** The top bar's Add games button is now a menu. "Add games from a folder…" scans the folder you choose and adds the games Rack is sure of at once. Anything it isn't sure of waits in New games found. If the folder holds ROMs instead, Rack offers to add them as ROMs.

**Two settings are now on for new copies: games' artwork as the wallpaper, and starting with Windows.** Rack starts hidden in the tray, so it can time every game you play. If you're updating, Rack asks you once, on Home, whether you'd like them on. The portable version doesn't start with Windows unless you turn it on.

**Fixed**
- Pressing Add on the Scan screen added every ROM again, even ones you had removed.
- "Find the game" on a ROM that had moved asked for a program, not the ROM.
- Uninstalling a game made of several files (a .cue and its tracks, a .gdi, several discs) left the other files behind. They all go to the Recycle Bin now.
- Uninstalling Rack left it in the list of programs Windows starts.
- Settings could say Rack starts with Windows after you had turned it off in Task Manager.
- ROM games showed a Saves panel, but Ludusavi doesn't cover ROMs.
- A RetroArch in your Steam library was timed as a game of its own while it played a ROM.
- Restoring a library backup from another PC changed whether this PC starts Rack with Windows.
- The Play stats screen drew itself twice on every change.
- The Scan screen showed D:\\ instead of D:\ in its example.

---

## What's new in Rack 1.3

**Faster with big libraries.** Rack now draws only the games you can see, and adds the rest as you scroll. With 2,000 games, opening All games, sorting, and every change to the library are five to twenty times quicker. Arrow keys, Shift-click, Ctrl + A and dragging still reach every game.

**Lighter on memory.** Tiles and lists now show a small copy of each cover instead of the full-size picture, which can be as large as 1200 × 1800. The small copy is made the first time a cover is shown.

**Reduce effects.** A new switch in Settings › Appearance turns off the blur behind panels and the fades. Use it if Rack feels slow on your PC.

**Quick launch.** Press **Ctrl + Alt + Space** anywhere in Windows and a small box opens: type a few letters of a game's name and press Enter. `wit 3` finds The Witcher 3 and `gta` finds Grand Theft Auto. Ctrl + Enter opens the game's page instead. It works whenever Rack is running, including in the tray. Change the shortcut or turn it off in Settings › Quick launch.

**Play stats.** A new screen in the sidebar shows how much you played over the last 30 days, 12 weeks or 12 months: time per day, your most played games, which days of the week you play, and your longest sessions. It counts the time Rack timed itself.

**Folders that add their games by themselves.** On the Scan screen, each folder has a new switch, "Add new games by itself". Turn it on for a folder you copy or download games into: Rack notices new files, waits until they have stopped arriving, and adds the game. A whole drive is checked every half hour instead.

Also fixed: covers showed on top of the column headings in the list view.

Under the hood: the Windows build now also opens the quick-launch box and the stats screen in the packaged app.

---

## What's new in Rack 1.2.1

**Fixed: Rack's shortcut did nothing while Rack was in the tray.** If you closed Rack's window (it keeps running near the clock to time your games) and then started Rack again from its desktop icon or the Start menu, the window either didn't come up or only flashed on the taskbar. Windows was refusing to let the window come to the front. Rack's shortcut now always brings the window back, in front of whatever else is open. The same goes when Rack is minimised or behind another window.

**Fixed: the window could open where you can't see it.** If Rack was last used on a second monitor that has since been unplugged or moved, it now opens on a screen you have.

Under the hood: the Windows build now tests all of this on every change, by starting Rack a second time with another window in front.

---

## What's new in Rack 1.2

**Themes.** Eight ready-made looks that recolour the whole app and bring their own font: Rack, Nord, Dracula, Gruvbox, Catppuccin, Solarized, Synthwave and Forest. Most come in dark and light; Dracula and Synthwave are dark only. You can still change the accent colour and font after picking one, and the window's title bar follows the theme.

**Wallpaper.** A picture behind Rack's screens, dimmed and blurred behind text so everything stays readable.
- Show your own pictures from a folder, wide artwork of your games (from Steam, or SteamGridDB with a key), or both
- Change the picture every few minutes, and use different folders for morning, day, evening and night
- Follow the game you point at: anywhere in Rack, the wallpaper shows the art of the game under the pointer; otherwise Home shows the featured game
- Dim and blur sliders, and an option to show it on Home only

**Drag and drop.**
- Drop games onto a collection, Favourites, Playing, Backlog, Completed, Dropped or Hidden in the sidebar, or onto New collection
- Drag games into your own order, in All games and in each collection ("Your order"); Alt and an arrow key moves the selected game too
- Arrange Home: drag rows by their handle, hide them, and add Favourites, Playing, Backlog or any collection as a row. Drop games onto a row to add them to it
- Desktop layout for Home: place games anywhere over the wallpaper, like icons on a desktop, with Tidy up

**The rack.**
- Point anywhere on a cartridge, not just its top, to pull it out. Covers sit on the cartridges' labels, and the one in front shows your most played game
- Keep games on the rack: drag a game onto a cartridge and it stays in that slot, whatever you play most. "Always on the rack" is in each game's menu and page too
- Choose how many cartridges the rack holds, from 3 to 12 (Settings › Home)

**Under the hood.** Rack falls back to PowerShell for starting and timing games if its Windows helper can't load, and says so in Settings. The build is locked down so Rack's files can't be used to run other code.
