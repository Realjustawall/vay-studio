# VAY web projects

VAY 0.21 uses one naming family for source files, companion files and built-in module imports.

| File | Responsibility |
| --- | --- |
| .vay | VAY instructions for structure, composition and built-in components |
| .vayc | Browser CSS, including native nesting, layers, container queries, media queries, custom properties, animation and fonts |
| .vays | Browser ECMAScript modules, including imports and exports, classes, async code and top-level await |
| .vaya | Authored animation tracks |
| .vaylib | Reusable component library manifest |
| .vayjslib | Project-local JavaScript library |
| .vayb | Compiled binary program |

```sh
node cli.mjs init app.vay --web
node cli.mjs check app.vay --policy strict
node cli.mjs build app.vay --target web --policy strict
node cli.mjs run app.vay
```

The scaffold writes one file of each type and fails on an existing path. The web build embeds local companions into a single HTML file. The binary and model forms retain the link declarations. Keep the companion files beside the entry or binary when rebuilding.

## Structure

```xny
@A.
Cn{}
Ys{"./panel.vayc"}
Yj{"./panel.vays"}
El{"h1","heading","Listening room"}
Fd{"search","filter","Filter items",""}
Bu{"play","Play"}
Ot{"details","Current item"}
```

Place Ys and Yj at top level. Multiple files can be declared in order. Bx, El, Bu, Fd and Ot expose their reusable names as CSS classes when companions are enabled. All keep their existing data-xny-el markers. Fd supports text, search, email, number, range, date, color and checkbox. Checkboxes use an initial string value of "true" for checked. Ot provides a named region for a module to populate. Native button and input semantics support keyboard access through the browser.

Companion CSS is unlayered unless it declares an explicit layer. VAY's base stylesheet is in xny-base when companion CSS is used. Audio-library regions expose CSS parts, including feature, library, player and search.

## Scripts and reusable components

```js
import {ready, find, outlet, listen} from "vay:ui";
await ready();
listen(find("play"), "click", () => {
  outlet("details").textContent = "Playing selected item";
});
```

Use native DOM, Web Components, SVG, Canvas, browser storage and standard browser modules as needed. ready() resolves after VAY mounts the interface. The helpers also provide all(name). Each lookup can accept an optional root. Imports of relative .vays files are bundled. Compiler checks parse and bundle the scripts. Strict VAY verification covers the declarative program. Module behavior is tested in the browser.

When the composition uses Cn and only the documented core canvas elements, links, fonts and visual declarations, the compiler uses a small DOM renderer. Compositions that include richer VAY runtime components use the standard renderer. Both can run the same browser modules. Use browser developer tools to profile application scripts and rendering. Runtime script bytes are a download-size measurement.

## Assets and network

- CSS can import local .vayc files and bundle image and font URL references. JavaScript imports local .vays files. Paths and resolved symlinks are confined to the entry file's directory. The companion budget is 128 files, 256 KiB for each text companion, 4 MiB for each CSS asset and 12 MiB total.
- For an online font, for example use `Yo{"font","https://fonts.example.org"}` and reference its exact WOFF2 URL in @font-face. The origin must serve the proper CORS headers. font-display:swap and a bundled or system fallback keep the screen usable during loading. Existing VAY Tf also supports direct HTTPS fonts in the web target.
- Yo accepts exact HTTPS origins for font, img, media, connect and style. The output declares these permissions in CSP. The browser requests allowed resources at runtime.
- Browser support determines available CSS features and web APIs. The web target bundles local browser modules. npm package resolution, Node APIs and native host execution are outside the companion format. Native packages still support the existing declarative styling features.

Ridgeline demonstrates author-defined layout, dark and light themes, a responsive Canvas map, drag and keyboard marker movement, persistent positions, local fonts and station search using the lightweight runtime.

## Migrate an existing project

| Historical extension | VAY extension |
| --- | --- |
| `.xny`, `.xty`, `.vey` | `.vay` |
| `.xnyc`, `.xtyc`, `.veyc` | `.vayc` |
| `.xnys`, `.xtys`, `.veys` | `.vays` |
| `.xnya`, `.veya` | `.vaya` |
| `.xnylib`, `.veylib` | `.vaylib` |
| `.xnyjslib`, `.veyjslib` | `.vayjslib` |
| `.xnyb`, `.veyb` | `.vayb` |

Update references in `Ys`, `Yj`, `Ya`, `Xi`, library exports, stylesheet imports and script imports. Update headers to `!vay`, `!vaya` or `!vaylib` and built-in import prefixes to `vay:`. The compiler still accepts extensions from Vey, XNY and XTY as well as their historical headers and built-in imports. Keep the companion paths referenced inside an existing binary when rebuilding it.

`init app.vay --web` creates the companion scaffold. `init app.vay` creates the basic counter. Opcode IDs and model tokens retain their published meanings. Existing DOM selectors and host protocol identifiers are still used by the runtime. Anonymous programs that derive storage keys from their complete instruction list may receive a new identity if you change path operands in that list.
