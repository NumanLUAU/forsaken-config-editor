# Config editor

A static page for editing survivor and killer `Config` ModuleScripts. No build step and no dependencies: put this folder on GitHub Pages (or open `index.html` through any web server).

- Paste a config anywhere on the page (or use **Paste from clipboard** / **Open file** / drag a `.lua` file in).
- Edit values in the tabs. Only the value you touch changes in the text, so comments and layout stay as they were.
- **New config** starts a survivor or killer from a template.
- **Copy config** puts the finished text on your clipboard, ready to paste back into Studio.
- The **Info**, **Card** and **Shop** previews update as you type. Backtick text like `{survivorConfig.Health or 100}` is worked out the same way the game does it.
- Roblox thumbnails usually can't be loaded by a web page. Click any picture box to use your own image for that asset id (it is remembered in your browser).

Files: `index.html`, `style.css`, `app.js` (the editor), `core.js` (reads and evaluates the Luau text). `sample/` has a real config to try.

The editor reads plain table configs. A config that calls functions or builds values in loops will show an error pointing at the line, and can still be edited in the **Source** tab.
