# Tabrarium Theme Studio

[Open the editor](https://tabrariumeditor.ipv64.net/) in desktop Chrome or Edge. Use the same browser and origin when reopening local drafts.

To try the editor locally, run `python -B -m http.server 8765 --bind 127.0.0.1` from the repository root and visit http://127.0.0.1:8765/.

## Editing and files

- Use the scene selector above the canvas to inspect the layout drawer, settings, wallpaper controls, search, apps and menus. Sliders and toggles change the design. Press Escape to leave the enlarged view or close a scene. Built-in styles and sample apps are illustrative.
- Check the skin's text and accent against the panel before exporting. Contrast estimates use solid colors. Inspect the result over the actual wallpaper and undo suggested changes if needed.
- Saving a draft or copy and downloading a project or work each ask for a name. Escape cancels. The portable filename may replace reserved characters while the display name keeps them.

- Save Draft writes to IndexedDB in this browser. Save a Copy creates a separate record. Conflicting revisions are rejected. Clearing site data removes drafts. Download Project keeps a portable copy.
- Up to 64 MiB of media uses the v1 JSON project. Larger media uses the editor's private v2 project container with an eight-byte STPROJ2 plus LF prefix, a four-byte big-endian metadata length, JSON and the original media. Reopen large projects in this editor. This is separate from the workshop format.
- Export checks the design and embedded media. Standalone skins use TABR03. Other works use TABR02. Legacy braces remain literal unless explicitly enabled. Check card text, dates and media metadata before sharing.
- The canvas approximates extension layout. Built-in artwork requires installed resources in the extension. The website does not export local apps, permissions or publication records.
- Edits and undo history are in memory until explicitly saved. Changing type or style may discard incompatible fields. Save a copy before switching. Downloading a file cannot confirm a successful disk write.
