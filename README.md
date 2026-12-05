# Monosodium Desktop

An unofficial Windows desktop client for [e621](https://e621.net) and the AI-art boorus [floofgens](https://floofgens.net) and [blep](https://blep.art), built with Tauri and React. It's the desktop counterpart to [MonosodiumPDC](https://github.com/ProcioneDeConti/MonosodiumPDC), the same author's Android client - the name is a nod to that project's own codename.

This is a personal project, not affiliated with or endorsed by e621, floofgens or blep. It talks to them exclusively through their official public API, and it respects that API's rate limits and User-Agent requirements.

**Full documentation is in the [wiki](https://github.com/ProcioneDeConti/monosodium-desktop/wiki)** - features, every settings section, keyboard shortcuts, data/privacy, troubleshooting and build notes. The same guide is in the app under Menu -> Help.

## Features

- **e621, floofgens and blep in one app** - switch between e621 and the AI-generated-content boorus floofgens and blep (all three run e621's e621ng software; they replace e6AI, which shut down in November 2026) from the shell's site menu, each keeping its own separate login. A health-check dot next to the toggle shows whether the active site is reachable (green / checking / red), and both the window title bar and the shell's own site button always reflect which one you're browsing - click that button to jump back to the default search from anywhere.
- **Search and browsing** - a tag-chip search bar with live, category-colored autocomplete. A Pinterest-style masonry grid keeps every post's real aspect ratio instead of cropping to a square, with an always-visible info dock (rating, score, favorite status, filetype) on each thumbnail and a duration badge on video and animated posts. A dedicated refresh button jumps back to the first page instead of re-validating a long scroll history.
- **Post viewer** - a full-screen viewer for images, GIFs, APNGs, and video (decoded natively by WebView2, so there's no bundled video engine), with wheel-zoom and drag-to-pan on images, custom loop / speed / mute controls on video, voting, favoriting, tag actions (search, add to search, exclude, add to blacklist) from a category-colored tag-chip menu, and a detailed info panel where clicking any value copies it.
- **Client-side blacklist** - the same matching rules as the Android app, with a quick disable / re-enable toggle (temporarily unhidden posts get a caution-stripe border) and import/export against the blacklist saved on your account.
- **Favorites and profiles** - your favorites are one click from the shell; open your own profile or any post's uploader to see their avatar, level, join date, stats, feedback, and about/artist text, with shortcuts straight into their posts and favorites.
- **For you** - personalized post suggestions built from your favorites (and votes), or from any user's public favorites to share with them. Tags are weighted by how rare they are site-wide, a few searches gather candidates, and the ranking happens locally, shuffled a little each run. Everything runs on your machine; e621 has no suggester of its own.
- **Saved searches** - store searches locally and re-run them with one click. e621 has no server-side saved-search feature, so these live only on your machine.
- **Comments, dmail, and the forum** - read and post comments on a post, send and receive dmail (with an unread badge in the shell), and browse forum topics.
- **Slideshow** - hands-off cycling through the current search results at an adjustable interval.
- **Downloads** - save a post's original file with one click, into your Pictures / Videos folder by default or a folder of your choice.
- **Backup and restore** - export an encrypted backup of your settings, saved searches, and other local data, and restore it later or on another machine.
- **Disk-cache management** - see how much space WebView2's cache is using and cap or clear it from Settings.
- **Update check** - an optional check against the GitHub releases page for a newer version.
- **Content rating controls** - an adult-mode master switch plus per-rating (Safe / Questionable / Explicit) toggles.
- **Theming** - an accent color, a light / dark / system theme override, and a random welcome greeting in Settings.
- **Gus, the mascot** - a paper-cut raccoon companion who can sit in a corner of the grid and react to what you do, plus the games below.

## Games

A Games panel built around e621's own data - every post-based game pulls real posts through the same rate-limited API as the rest of the app, and respects your rating settings and blacklist.

- **Pocket Gus** - a Tamagotchi-style Gus to feed, groom, bathe, play with and put to bed. His needs drain in real time, even while the app is closed. His room follows the time of day, and you might catch a visitor at the window now and then.
- **Talk to Gus** - chat with him, flirt, ask him things, play Truth or Dare and Would You Rather, or share a post from the viewer and hear what he thinks of it. He remembers your name and what you've told him, and can fetch posts if you ask ("show me red foxes").
- **Tagdle** - which tag has more posts? A daily puzzle plus endless mode.
- **Score Sniffer** - does the next post have a higher score or more favorites? Keep the streak alive.
- **Whodunnit** - who drew this? Four names, ten posts.
- **Who's That Floof?!** - name the species before the blur clears.
- **Enhance!** - starts zoomed way in; every wrong guess pulls the camera back.
- **Horny Jail or Sunday School** - a blurred post and its tags: safe, questionable, or explicit?
- **Tag Hopper** - hop from one tag to another through shared posts. Daily puzzle plus endless.
- **Sus** - three posts share a tag; spot the impostor.
- **Time Machine** - guess the upload year.
- **Tag Bingo** - claim posts for the squares on your card; first line in the fewest posts wins.

**Gus is not an AI chatbot.** Talk to Gus doesn't use an LLM or any online AI service - it's hand-written rules and lines plus a small Markov-chain "babbler", running entirely on your machine. Nothing you say to him leaves your computer: the only network requests he makes are ordinary e621 API lookups (searching posts, counting a tag's posts, or picking a post to show you), through the same rate-limited backend as the rest of the app. His spicier lines only appear in adult mode with the Explicit rating enabled.

## Requirements

- **Windows 10 (version 1809 / build 17763 or newer) or Windows 11**, 64-bit. This is what Tauri 2 itself supports; older builds of Windows are not supported.
- **The WebView2 runtime.** Windows 11 ships it by default, and most up-to-date Windows 10 machines already have it via Microsoft Edge. If it's missing, the *offline* installer carries a full copy and installs it with no internet connection; the *online* installer downloads it from Microsoft during setup. The portable build carries neither, so it needs the runtime to already be present.
- **An e621, floofgens and/or blep account** is optional and separate per site. It's required for voting, favoriting, dmail, comments, and blacklist sync; plain browsing works without one.

## Install

Grab the latest build from the [Releases](https://github.com/ProcioneDeConti/monosodium-desktop/releases) page. Each release has three flavors:

- **Offline installer** (`-offline-setup.exe`, ~310 MB) - carries the full WebView2 Runtime and installs it with no network access. Use this on a machine that might not have the runtime, or for unattended/air-gapped installs.
- **Online installer** (`-online-setup.exe`, ~100 MB) - the same app, but it fetches the WebView2 Runtime from Microsoft during setup if it isn't already present. Smaller; needs a connection the first time only.
- **Portable** (`-portable.exe`, ~110 MB) - a single self-contained executable with no installer, no registry entries, and no Start Menu shortcut. It keeps its data in a `data` folder next to the exe when that location is writable, and falls back to `%LOCALAPPDATA%\Monosodium Desktop` otherwise. Needs the WebView2 Runtime already installed.

All three are the same compiled build - the only difference is how (or whether) the WebView2 Runtime is handled.

## How it works

- The frontend never calls e621, floofgens or blep directly. Every API request goes through the Rust backend, which sets the required descriptive `User-Agent` and passes each call through a per-site rate limiter (a 2-request burst refilling at 1/second) so the app stays within the API's limits.
- Media (thumbnails, samples, full files) loads straight from the CDN as plain `<img>` / `<video>` URLs. It never goes through the backend, so your API key is never sent to a CDN host.
- Your login for each site is stored in an encrypted local vault on your machine, not in plain text.

## Building

You'll need [Rust](https://www.rust-lang.org/tools/install) and [Node.js](https://nodejs.org/).

```
git clone https://github.com/ProcioneDeConti/monosodium-desktop.git
cd monosodium-desktop
npm install
npm run tauri dev     # run in development
npm run tauri build   # produce the offline installer
npm run dist          # offline installer + portable exe
npm run release       # every flavor (offline + online installers + portable) into dist-release/
```

The first `cargo` build pulls a few hundred crates and takes a minute or two; builds after that are incremental and quick.

## Tech stack

Tauri 2 (Rust), React 19 + TypeScript + Vite, Tailwind CSS v4, TanStack Query, Zustand, and TanStack Virtual for the virtualized masonry grid.

## License

The source code in this repository is available under the terms in [LICENSE](LICENSE) - free to use, modify, and redistribute, provided the original copyright and attribution notices are kept intact.

## Disclaimer

Transparency is important. This app is a personal project. <ins>**Parts of this app, including some of the third-party tools, libraries, and dependencies it relies on behind the scenes, were written with the assistance of AI tools.**</ins> If this bothers you, please do not install, use, or otherwise disseminate its content. I have not, nor will I ever claim I am a developer: competent or otherwise. I use AI to do what I otherwise may not have been able to do on my own.

## Screenshots

*Post images are blurred for this page.*

| | |
|---|---|
| ![Search grid](docs/screenshots/grid.png) | ![Post viewer](docs/screenshots/viewer.png) |
| **Search** - tag-chip search over a resizable masonry grid | **Post viewer** - voting, favorites, downloads, info and color-coded tags |
| ![Settings](docs/screenshots/settings.png) | ![Games](docs/screenshots/games.png) |
| **Settings** - themes, palettes, accent colours and more | **Games** - Tagdle, Tag Hopper, Tag Bingo and friends |
