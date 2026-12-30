# Virtual collections, motion controls and UI diagnostics

These VAY 0.20 features are available in web projects. They preserve vocabulary 19 and existing binary opcodes.

## Virtual collections

Give an VAY outlet an accessible name and its viewport a bounded height and scrolling in VAYC.

```xty
Ot{"list scroller","Record list"}
```

```xtyc
$scroller | h:24rem; ov:auto
```

Import the built-in collection module in VAYS.

```xtys
!vay
use ready find from ui
use mountVirtual from virtual
aw ready()
do mountVirtual(find("list"),{count:100000,rowHeight:42,render:index=>"Record "+(index+1)})
```

The renderer receives a zero-based index and returns text or a new DOM node. Each item occupies a fixed-height row. The count can range from zero to 100,000. Row heights range from 24 to 240 CSS pixels and default to 44. Set `minColumnWidth` to an integer from 96 to 1600 CSS pixels for a responsive grid. The collection keeps three extra rows mounted on each side by default. Change this with `overscan` (0–24).

Set `onActivate(index)` for a single-selection listbox. Arrow keys, Page Up and Down, Home and End change the active item. Enter, Space and a pointer click activate it. Keep nested interactive controls outside listbox options to preserve keyboard and assistive-technology behavior. Without an activation callback, the collection uses list semantics.

The returned controller provides `scrollTo(index)`, `setCount(count)`, `invalidate()` and `dispose()`. Call `invalidate()` when external data changes for a mounted item. Call `dispose()` before replacing a viewport or mounting another collection into it. Data import, search and persistence belong to the caller. Virtualization limits DOM nodes, while record storage depends on the application's data source.

## Motion control

The VAYA `spring` easing has a predefined overshoot curve. The browser evaluates it through CSS linear easing. Bind the animation to a named element with `apply` as with other VAYA motions. Import `controlMotion` in VAYS.

```xtys
use controlMotion from motion
co-player = controlMotion(find("tile"),"bounce")
on click @pause -> player.pause()
on click @play -> player.play()
on input @position -> player.seek(event.target.valueAsNumber/100)
```

`count()` reports the number of applicable active animations, `seek(fraction)` sets the position within the first iteration, and `rate(multiplier)` accepts positive multipliers between 0.1 and 8. Omitting the name controls all compiled VAYA animations on the element. Controls act on animations present when called, including after a style change. With reduced motion enabled, VAYA disables its CSS animations and the controls operate on an empty set.

## Diagnose the browser build

```sh
node cli.mjs build app.vay --target web --debug ui
node cli.mjs build app.vay --target web --debug all
node cli.mjs diagnose app.vay --target web --debug all
```

`ui` enables a trace, `sources` embeds source maps, and `all` enables both. The application root exposes `document.querySelector("#root").xnyDiagnostics.snapshot()` and `clear()` in UI debug builds. The trace holds up to 128 events describing startup, named button clicks, declared state changes, dialog visibility and virtual windows. Time is in milliseconds relative to page navigation. Release builds omit the trace controller.
