# <img src="icon.svg" width="40" height="40" align="top" alt=""> Journal Grid

Your Logseq DB journal as a month: one row per day, one column per habit, and your sleep drawn as a line down the side. The grid is where you log, not only a report: a click or a key press writes the property to that day's journal page.

![Journal Grid docked beside today's journal page (Inkwell Slate dark theme)](docs/screenshots/grid-docked-dark.jpg)

- **Habits are your own properties.** Tag a checkbox property `#habit` and it becomes a column. Tag it `#bad-habit` too and it shows in the theme's red.
- **Three states per cell:** done, not done, not logged. "Didn't do it" stays different from "didn't write it down", so totals stay honest.
- **Sleep as a line.** Tag a number property `#sleep-hours` and each night's hours are drawn down the side.
- **Calendar view.** The same month as a calendar: colour it by one habit and see each habit's streak.
- **Keyboard-first.** Every action has a key; see below.
- **Matches your theme.** Colours and font come from the theme loaded in Logseq, light or dark, and follow it when you switch.
- **Docks beside your notes**, next to other docked plugins such as OutlineCanvas, or goes full screen.

| The same grid in the light theme | Calendar, coloured by Jogging |
|---|---|
| ![Journal Grid in the Inkwell Slate light theme](docs/screenshots/grid-docked-light.jpg) | ![Calendar view coloured by one habit, with streaks](docs/screenshots/calendar-dark.jpg) |

## Setup

Journal Grid reads properties you already have; it never creates any. Logseq doesn't let plugins create user properties, and your data stays yours.

1. Create a **checkbox** property for each habit (for example *Jogging*, *Meditation*, *Smoking*) and tag the property `#habit`. Add `#bad-habit` to the ones you want fewer of.
2. Optional: create a **number** property for hours slept and tag it `#sleep-hours`.
3. Optional: a text property called `title` on a journal page overrides that day's title. Otherwise the day's first block is the title.
4. Open Journal Grid from the toolbar button (▦), the command palette (*Journal Grid: Open*), or `mod+shift+j`.

Columns follow the order of the properties in your graph. Tagging another property `#habit` adds its column while the grid is open.

## Using it

| Key | Does |
|---|---|
| `j` / `k` (or ↓ ↑) | next / previous day; the day opens with its first lines |
| `h` / `l` (or ← →) | previous / next habit |
| `space` (or a click) | cycle the cell: not logged → done → not done → not logged |
| `enter` | open the day's journal page |
| `t` | today |
| `[` / `]` | previous / next month |
| `v` | switch between grid and calendar |
| `esc`, `mod+shift+j` | close |

Days without a journal page show "No journal" and can't be logged; creating the page is up to you. Future days are read-only.

The totals row under the grid counts each habit over the days you logged (bad habits count days), and averages your sleep.

## Settings

| Setting | Default | |
|---|---|---|
| View | Grid | The view it opens with; switching views in the panel updates it. |
| Habit tag | `habit` | Checkbox properties tagged with this become columns. |
| Bad-habit tag | `bad-habit` | Habits also tagged with this show in red and count days. |
| Sleep tag | `sleep-hours` | The number property tagged with this holds hours slept. |
| Day title property | `title` | A text property with this name overrides a day's title. |

## Privacy

Everything stays in your graph. The plugin reads journal pages and the properties you tagged, and writes only the habit values you set. It makes no network requests and stores nothing outside Logseq except its own settings.

## Install

- **From the marketplace:** *Plugins → Marketplace*, search for *Journal Grid*.
- **By hand:** download `logseq-journal-grid.zip` from the [latest release](https://github.com/hdansou/logseq-journal-grid/releases/latest), unzip it, enable *Settings → Advanced → Developer mode*, then *Plugins → Load unpacked plugin* and pick the unzipped folder.

Requires a Logseq **DB graph**; file graphs aren't supported.

## Development

```bash
npm install
npm run dev        # Vite dev server at http://localhost:8092
npm test           # Vitest
npm run typecheck
npm run build      # dist/
```

`scripts/e2e/` seeds an example month and renders the views against a live graph. `scripts/teaser/make-teaser.sh` records the teaser video from a test instance of the desktop app (port 9347 by default, `PORT=` to change; it refuses to run on any graph but `JG-Test`). The spec is in `docs/spec.md`, the task log in `tasks/todo.md`.

## License

MIT
