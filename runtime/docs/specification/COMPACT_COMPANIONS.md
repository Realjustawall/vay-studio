# Compact VAY companions

Put !vay on the first line of a .vayc or .vays file to enable compact syntax. Existing standards-only companion files compile as before. The compiler lowers compact statements before running the browser bundle step. A line beginning with > passes a standard CSS or JavaScript line directly to that step.

## Styles

Write one rule as selector | declarations. Selectors are standard CSS selectors. Properties accept CSS values and either their usual names or short aliases such as p, px, bg, c, br, w, h, gr, ai and jc.

```text
!vay
.dashboard | split:220px/12px
.cards | fit:180px/12px
.card | frame:10px; p:12px
.card:hover | sh:0 6px 24px #172a2220
@<=640
.dashboard | cols:1
@end
```

- cols:3/12px builds three equal grid columns with a 12 px gap. The column count is 1–16 and the gap is optional.
- split:220px/12px gives a fixed first track and a flexible second track.
- fit:180px/12px makes an auto-fit grid that shrinks to one column when space is narrow.
- row:8px and stack:8px create horizontal or vertical flex groups with a gap.
- frame:10px gives a surface, one-pixel border, radius and zero minimum width. Customize it with --x-frame-fill and --x-frame-line.
- @<=640 opens a width query. Queries also support >, >= and <. Explicit @media, @container, @supports, @layer and @keyframes groups close with @end.

## Scripts

```text
!vay
use signal from ui
co-q=signal('')
on input @search -> q.set(event.target.value)
fn-active(value)
if value
re "active"
else
re "idle"
end
end
```

co-name and le-name declare a constant or mutable value. Prefix either with ex- to export it. fn-name declares a function and af-name declares an async function. Use if, else, each name in expression, re and end for control flow. aw awaits an expression and do runs one. use names from ui, use names from board or use names from "./local.vays" imports named bindings. The event shortcut accepts an expression target or a named @element and gives the callback an event variable. Expressions use JavaScript syntax.

A cfg-name block takes named fields separated by semicolons or newlines. A tab-name block takes a whitespace-delimited header and pipe-delimited rows. Values are strings by default. Numeric literals, true, false and null keep their JSON types. Quote a string to preserve whitespace, pipes or numeric-looking content. Prefix either block with ex- to export it and close it with end. Compact syntax errors report the source file and line.

## Board kit

Use kit board in the stylesheet, or import vay:board from standard companion CSS, to enable the scoped board styles and intrinsic responsive columns. Use mountBoard from the vay:board module for state, filtering, grid and table views, pointer and keyboard moves, editing, local persistence, undo and export. The board stylesheet is layered below project overrides.

```text
!vay
use mountBoard from board
use model from "./records.vays"
aw mountBoard(model)
```

The board root defaults to the mounted VAY app. The layout supplies named board, list, search, scene-filter, dialog-outlet, board-nav, list-nav, board-view, list-view, create, export, progress-number, progress-fill and progress-copy controls and outlets. Lane instances match the stage IDs. Each lane supplies a lane container, cards outlet, lane-count and lane-add. The reference app has a reusable lane.vay file.

The configuration supplies key, project, entries, stages, groups and types. Stage and group lists contain ID/display-name pairs. Entry fields are id, name, scene (group ID), type, status (stage ID), photo (CSS photo index, or -1) and notes. Optional labels customize the record, group and type names. complete selects the stage included in progress. images is the number of CSS photo classes available. exportName and collection select the output filename and JSON property. The project keeps its own data, layout, theme and image files.

In 0.17, `use mountDeck from deck` imports the composable browser player. [Audio deck](AUDIO_DECK.md)
