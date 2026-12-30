# Charts, local file previews and editorial layout

## Composable chart

```xny
Ct{"Water level","assets/tide.csv","Hour UTC","Shore (m)|Offshore (m)","line"}
```

Ct has five operands. They are the title, a bundled CSV, TSV or JSON table, the numeric X column, a pipe-delimited list of one to six numeric Y columns, and the drawing mode. Modes are line, scatter and bar. The build validates the column names and data. A chart accepts up to 2,000 source rows. Nonzero numeric values must have magnitude between 1e-100 and 1e100. Rows with missing X are skipped, and missing Y values leave gaps in line series. Data are sorted by numeric X with stable ordering for ties. Bar charts require unique X values and include zero in their scale. Series share a Y axis, so they should have compatible units.

The chart supports an all-data or last-12 view, individual series toggles and a readout. Focus the plot and use Left, Right, Home or End to inspect numeric values. Its CSS variables `--x-chart-0` to `--x-chart-5` can override series colors. Lines also use distinct patterns. Ct is opcode 102.

## Local file preview

```xny
Pv{"Field archive","assets/shore.webp|assets/shore-study.mp4|assets/tide.csv|assets/field-note.pdf"}
Pv{"Open any local file",""}
```

Pv accepts a title and up to eight bundled assets using pipe-delimited paths, or an empty second operand. Users can select or drop multiple local files. Files are held in memory and object URLs are released when the selected item changes. The browser decodes images, video and audio according to its codec support. PDF uses the browser's viewer in a separate tab. Unsupported and unreadable formats offer a download. Text including HTML or script source is displayed as plain text. CSV and TSV use a table preview. JSON is shown as formatted text when valid. Very long text previews show the first 128 KiB. Each viewer holds up to 24 items, with 64 MiB per local file and 160 MiB in total for locally added files. Compiler-side embedded assets also follow the global asset budget. Pv is opcode 103.

Ct and Pv are web operators. They can be used in a blank canvas, groups, pages and VAY components. Component properties can substitute their title. Asset paths and chart definitions are declared in the component source.

## Editorial design kit

```text
!vay
kit editorial
$cover | split:minmax(0,.8fr) / 2rem; ai:center
$cover h1, $section-heading | ff:Georgia,serif; ls:-.045em
@<=850
$cover | gr:minmax(0,1fr)
@end
```

The kit supplies a warm neutral palette, panel and text tokens, and responsive styling for the built-in Nv navigation. Use Nv with G pages to obtain active-page styling, edge placement, minimization and the fullscreen switcher. Arrow keys or Home and End move focus between visible page buttons. Enter or Space selects the focused button. The kit is a stylesheet and may be used alongside any authored layout. Set `--x-kit-paper`, `--x-kit-panel`, `--x-kit-ink`, `--x-kit-muted`, `--x-kit-accent` and `--x-kit-line` in the canvas to customize it.

A compact style selector that begins with `$name` maps to the semantic VAY name `name`. It can have a descendant selector or pseudo-class. Comma-separated selectors can use the shortcut independently. A custom canvas with no chart or viewer does not include their browser styles.

Headland uses 25 lines of .vay and 20 lines of .vayc. Its authored files declare the navigation, gallery, charts and layout. The app does not import a script. Build the sample, then point the browser fixture at the generated HTML to verify file playback, charts and responsive navigation.

```sh
XNY_BROWSER=/usr/bin/chromium node tests/headland-browser.mjs /path/to/Headland/dist/headland.html
```
