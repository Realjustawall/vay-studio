# VAY 0.23.0 compiler source

VAY compiles `.vay` programs to browser applications and packages them with native Windows or Android hosts. It also supports binary `.vayb` and model-token representations of the same program.

## VAY 0.23 resources

[Compiler, plugins and databases](docs/CORE.md) · [Language and theme reference](docs/REFERENCE.md) · [Canvas](docs/CANVAS.md) · [Native builds](docs/NATIVE-BUILDS.md)

## Build and run an application

Install Node.js 24 and npm, then run these commands from the extracted source directory.

```sh
npm ci
node cli.mjs --version
node cli.mjs init app.vay
node cli.mjs check app.vay --policy strict
node cli.mjs build app.vay --target web --policy strict
```

Open `dist/app.html` for the starter counter. For examples that use browser storage or secure-context APIs, use the loopback preview so the app has a stable browser origin.

```sh
node cli.mjs run examples/stock-ledger.vay --policy strict
```

Edit an example or create your own program with the [language grammar](spec/grammar.md). Use `dev` in place of `run` to rebuild from source when the page is requested. Set `VAY_PORT` to change the preview port from 4173. Use the same host and port to reopen browser data saved under that origin.

## Build for Windows

On Windows, install Node.js 24, Microsoft Edge and the 64-bit .NET Framework C# compiler. Keep the matching official Node license next to the Node executable or put it in `.toolchain/licenses/node-<version>.txt`, where `<version>` is the output of `node --version`.

```powershell
node cli.mjs build examples/stock-ledger.vay --target windows --policy strict
```

The command prints the path to `VAY.exe`. Keep the files in its output directory together. Media export requires FFmpeg and ffprobe with the `fd` protocol, available on PATH or via `XNY_FFMPEG` and `XNY_FFPROBE`. Set `XNY_WINDOWS_SIGNTOOL` and `XNY_WINDOWS_SIGNING_THUMBPRINT` together if signing.

## Build for Android

Set `JAVA_HOME` to JDK 21 and `ANDROID_HOME` to an Android SDK containing Platform 35 and Build-Tools 35.0.0. Run `node cli.mjs doctor` to inspect the detected toolchain.

```sh
node cli.mjs build examples/stock-ledger.vay --target android --policy strict
```

The command prints the path to the APK. The package targets API 35 and requires API 24 or later with an up-to-date Android System WebView. By default VAY signs with a local debug key kept in `.toolchain`. Keep the same signing key for app updates. For release signing, set `XNY_ANDROID_SIGNING_STORE`, `XNY_ANDROID_SIGNING_ALIAS`, `XNY_ANDROID_SIGNING_STORE_PASSFILE` and `XNY_ANDROID_SIGNING_KEY_PASSFILE`. Use `--version-code` and `--version-name` to set the Android package version.

## Verify the source

```sh
npm test
node cli.mjs benchmark --suite examples
```

The benchmark measures parsing, strict verification and binary round-tripping together, then measures HTML packaging separately. Its first HTML package includes the shared runtime build. Each timing is one sample and excludes browser rendering.

Run the browser suite with Chromium installed. Use `XNY_BROWSER` if you want to use an existing installation. With no override, install the managed Chromium with `npx playwright-core install chromium`.

```sh
XNY_BROWSER=/usr/bin/chromium npm run test:browser
```

In Windows PowerShell, set `$env:XNY_BROWSER` to the browser executable before running `npm run test:browser`.

See [STATUS.md](STATUS.md) for verified platform coverage. The compiler, interpreter and React runtime live in `src/`. Host sources live in `native/`, the opcode contracts in `spec/`, and authored templates in `templates/`. Local icons and their license are included for programs that use `Hi`, `Ic` or `Dc`.

## Design and compute

VAY 0.5 embeds Vazirmatn for `Ln{"fa-ir",1}` and when Arabic-script text is detected in a program with no locale. Use `Ty` to choose another bundled font and `Ag{12,3}…Ge{}` to author an adaptive grid of up to three columns. Run `node cli.mjs themes lagoon/sidebar` to find configuration keys and `node tools/theme-gallery.mjs` to build five showcase pages plus the full catalog. The [grammar](spec/grammar.md) documents the new instructions and operands.

Use `Mx{384,0,"Matrix workbench"}` to add local CPU and WebGPU matrix multiplication. It takes two optional numeric CSV files and exports the full result. Launch the web build at HTTPS or localhost to let a compatible browser expose WebGPU. CPU remains available without WebGPU. Run `node cli.mjs matrix left.csv right.csv` for direct CPU computation and CSV output in the terminal.

Function regression cases are JSON arrays of `{"function":0,"input":48,"value":68}` or `{"function":0,"input":0,"error":"Cannot divide by zero."}`. Run `node cli.mjs test app.vay --cases cases.json` to check them against the real VM. The command exits with a failure if any expectation differs.

Run the additional browser suite with `XNY_BROWSER=/usr/bin/chromium node tests/studio-browser.mjs`. Set `XNY_GPU_TEST=1` to include the WebGPU comparison using Chromium’s software adapter.

## Relay board example

Build `examples/relay.vay` with `--target web`. The app uses `Kb` for the board and VAY's shared styling and typography. Cards can be reordered, moved between lanes, added, edited, and deleted. The last mutation can be undone. Data is saved in browser storage.

Run the dedicated interaction checks with `XNY_BROWSER=/usr/bin/chromium npm run test:board`.

## Design library in 0.7

Use [Fieldwork](examples/fieldwork.vay) to see panels, badges, action links, keyboard tabs, Estedad and right-to-left layout together. Run `node tools/theme-gallery.mjs` to build the palette showcase and full design catalog. Search within a pack with `node cli.mjs icons lucide route` or `node cli.mjs icons heroicons map`. For sources and licenses see the [design library](docs/specification/DESIGN_LIBRARY.md).

Run the design browser check with `XNY_BROWSER=/usr/bin/chromium node tests/design-library-browser.mjs`. For a code tour or an extension checklist see the [Persian architecture guide](docs/ARCHITECTURE-fa.md) and [contributor guide](docs/EXTENDING-fa.md).

## Navigation and media in 0.8

Build `examples/watchtower.vay` to try authored navigation and directly addressed assets. The example uses its adjacent `examples/assets/watchtower/` files. `Nv` selects the navigation edge and initial state, and `Nl` or `Ni` selects the mark. Use `Tf`, `Pi` and `Av` for direct fonts, pictures and playback. The full contract is in [the navigation and media specification](docs/specification/NAVIGATION_ASSETS.md).

## VAY 0.9 interface authoring

Use `Ux` for spacing, radius and a local texture. Author a music app using `Mu` and `Tr`, then use `Px` and `Pc` to place regions and order playback controls. The web build embeds local tracks, artwork and fonts. [Interface authoring specification](docs/specification/UI_AUTHORING.md)

## VAY 0.10 embedded CSS

Use `Cn{}` for a blank canvas, compose semantic groups and text with `Bx` and `El`, and write scoped CSS rules with `Cs`. Named tracks, local textures, responsive conditions, focus states and keyframes are authored in the VAY file. [Embedded CSS specification](docs/specification/EMBEDDED_CSS.md)

## VAY 0.11 and VAY web projects

`node cli.mjs init app.vay --web` creates a .vay entry with .vayc and .vays companions. Author the structure in VAY, style it with native CSS and attach browser modules through the VAY UI helpers. The compiler builds one web document for local files and uses an optimized DOM runtime when the composition permits it. [VAY project guide](docs/specification/VAY_PROJECT.md)

## VAY 0.12 modular interfaces

Use Xi in a .vay entry to instantiate component files with independent inputs and scoped anchors. Projects can use up to 256 expanded instructions. Browser modules can import small reactive signals and effects from vay:ui. [Components and reactive state](docs/specification/COMPONENTS.md)

## VAY 0.13 compact companions

Use !vay to opt into short declarations, event bindings, tables, grid and frame shortcuts. The board kit adds reusable workflow behavior and responsive styling. [Compact companions and the board kit](docs/specification/COMPACT_COMPANIONS.md)

## VAY 0.14 data and analytics

An opens a built-in table analysis panel. The table, stats, linear and files libraries are available to browser modules. Use dataflow with a !flow job to run transformations on a host. [Data, numerical libraries and host workflows](docs/specification/DATAFLOW.md)

## VAY 0.15 visual authoring

Ct draws interactive numeric charts and Pv previews local files. The editorial style kit supplies palette tokens and responsive navigation. Compact styles can bind to authored element names with `$name`. [Chart, file preview and layout operators](docs/specification/CANVAS_VISUALS.md)

## VAY 0.16 declarative interaction

Use Iu, Ib and Ig to define state, assign values and show authored sections. Id and Io add custom modal panels. State can live in memory, local browser storage or the URL, and compact styles can select it with `?name=value`. [Declarative UI interaction](docs/specification/UI_INTERACTION.md)

## VAY 0.17 audio authoring

Use Ad to declare local audio tracks and `vay:deck` to connect them to a custom VAY canvas. The reusable module supplies transport, playlist editing, a queue, history, favorites and audio import. [Audio deck](docs/specification/AUDIO_DECK.md)

## VAY 0.18 named icons and Android audio

Ix and Bi use bundled catalog icons by name. Ak mounts the trusted composable deck on the web or in an Android APK. [Named icons and Android audio decks](docs/specification/ICON_COMPONENTS.md)

VAY 0.18.1 adds synchronized controls and artwork slots for multi-surface players. [Audio deck](docs/specification/AUDIO_DECK.md)

## VAY 0.19 animation, libraries and Linux

Use Ya to bind .vaya motion, Zr for interactive 3D geometry, Xi to mount .vaylib exports and .vayjslib for local browser library modules. Use diagnose for dependency and build-size inspection, and build --target linux for a desktop launcher. [Animation, libraries and Linux](docs/specification/ANIMATION_LIBRARIES_LINUX.md)

## VAY 0.20 virtual collections and UI diagnostics

Use `vay:virtual` for responsive lists and grids of up to 100,000 fixed-height items, `vay:motion` for runtime controls over authored VAYA tracks, and `--debug ui` for a bounded browser event trace. [Virtual collections, motion controls and UI diagnostics](docs/specification/VIRTUAL_UI.md)
