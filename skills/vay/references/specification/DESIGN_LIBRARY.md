# Design library

`Hi` renders a heading with a bundled icon. `Ic` renders the icon by its registry ID and accessible label. `Sb` renders a semantic notice. `Dc` opens a disclosure group and `Ge` closes it. Run `node cli.mjs icons radar` for current icon IDs. Icons are embedded into the built page as needed, and the Tabler license is included with the source assets.

`Th` selects a palette, layout, density and appearance. `Ty` selects an embedded font profile. `Ag` authorizes an adaptive grid of authored child components. The command `node cli.mjs themes` returns the complete design configuration keys and their operands. The gallery generator compiles working VAY examples for selected configurations. See the [grammar](../../spec/grammar.md) and [Relay example](../../examples/relay.vay) for a board stored in the browser.

## Version 0.7

`Pn` groups an icon, heading, optional description, and its own children. `Bg` provides a short status badge. `Bt` makes an action link with the same destination checks as `Li`. `Ts` and `Ta` form an accessible tabs group. The browser test covers automatic keyboard activation in RTL, focus directions, and retained panel state.

The shared design system has 40 palettes, 11 bundled font families, and 19,800 generated configuration keys. The gallery shows a runnable example for each palette. Each valid key can be rendered by `node tools/theme-gallery.mjs key`.

The icon catalog has 12,408 entries, keeping all 7,129 original Tabler IDs. The additions are 2,537 Lucide, 648 Heroicons, 2,078 Bootstrap Icons, 12 selected Simple Icons with explicit per-icon CC0 metadata, and four original VAY marks. A Simple Icons entry may also be subject to its brand owner's trademark requirements. Source and version information appears in [design-packs/sources.json](../../assets/design-packs/sources.json). Build-time SVG checks apply to every included icon. Source icon notices and font OFL files accompany the assets.
