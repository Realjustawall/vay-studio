# VAY 0.23.0 verification

91 Linux tests passed. Windows passed 87 of 91. Three symlink creation checks required additional permissions and one path assertion compared a short path with its expanded form. Chrome passed the offline Canvas workflow. See [adapter coverage](docs/CORE.md).

## Previous release

# VAY 0.22.0 verification

- The CLI reports VAY 0.22.0. Canonical files are .vay, .vayc, .vays, .vaya, .vaylib, .vayjslib and .vayb. Examples, Spindle source, documentation and new scaffolds use VAY. Released Vey, XNY and XTY source conventions continue to load. Opcode IDs and runtime protocol identifiers remain compatible.
- All 75 Node tests passed on Linux with Node.js 24.22.3. Tests exercise every canonical suffix, binary and model round trips, old binary extensions, and a complete legacy Vey project that includes both library formats.
- Spindle passed strict verification and produced a web build with canonical VAY paths. Authored scripts still require the web target. Native Windows and Android execution are outside this release check.

# Vey 0.21.0 verification

- The CLI, web scaffold, companion loader, examples and documentation use Vey. The source family consists of .vey, .veyc, .veys, .veya, .veylib and .veyjslib, with .veyb for binary programs. Compact headers and built-in import names follow the new brand. The compiler accepts historical formats and identifiers. Vocabulary 19 and existing binary opcodes remain compatible.
- The Node suite passed 74 tests on Linux with Node.js 24.22.3. It exercises canonical compilation, libraries, text and binary round trips, and legacy XTY companion builds.
- Spindle is included as a separate application source directory. The web build exercises the canonical companion suffixes. The naming migration does not add native support for authored browser scripts. The renamed Windows launcher source was not run on Windows in this cycle.

# XNY 0.20.0 verification

- Added `xty:virtual` for responsive, fixed-height lists and grids, `xty:motion` for live controls over compiled XNYA animations, spring easing, and UI trace builds. Vocabulary 19 and binary opcode IDs are unchanged.
- All 74 Node tests passed with Node.js 24.22.3 on Linux. The XNY-only Index Lab fixture passed strict verification and four canonical round trips. It uses 69 authored lines across XTY, XTYC, XTYS and XNYA.
- Headless Chromium exercised keyboard and touch, seven viewport widths from 320 to 1440 CSS pixels, a jump to record 100,000, pause and seek, reduced motion and a 128-event trace. The desktop list mounted 14 options at the top. The production fixture had no trace controller. Source-map paths are stable when project files move. The baseline browser smoke suite passed.
- Index Lab measures about 115 KiB of generated HTML for release and 148 KiB with source maps and UI tracing. These sizes describe this fixture. Data ingestion and indexing, physical GPU timings, Android and Windows execution, and the Linux desktop runtime for these new controls were outside these checks.

# XNY 0.19.0 verification

- Vocabulary 19 adds Ya and Zr with IDs 113 and 114. Earlier opcodes, model token meanings and the binary format are preserved. XNYA compiles typed motion and reduced-motion behavior, XNYLIB resolves reusable component exports and XNYJSLIB bundles local ES modules for browser use.
- All 72 Node tests passed with Node.js 24.22.3 on Linux. Tests cover typed animation diagnostics, composed tracks, component and script libraries, project confinement, source maps, canonical representations and geometry.
- Chromium exercised WebGL with SwiftShader and the Canvas 2D fallback, including keyboard rotation, reduced motion, pressure on eight viewport widths (320–1440 CSS pixels), component-width styling and both DOM and React renderers. Facet web diagnoses at about 43 KiB HTML and 16 KiB gzip, including its embedded module and styles. These are transfer sizes, not paint timings or physical GPU benchmarks.
- The x86-64 Linux ELF launcher started Chromium and served the built page on loopback. A browser exercised the page through the native listener. The fixture verified matching response bytes, rejection of foreign Host headers and an unknown route. The Linux target requires system Chromium and a compatible C library. Authored JavaScript remains scoped to web builds. Windows and Android execution of the new scene feature are outside this release.

# XNY 0.18.1 verification

- The audio deck synchronizes repeated transport controls, cover artwork, playback state and seek and volume styling across a dock and expanded player. Queue entries can start the selected track. Opcode IDs and vocabulary 18 are unchanged.
- All 69 Node tests passed with Node.js 24.22.3 on Linux. Chromium verified playback, seek and volume synchronization through both surfaces, the centered desktop dialog, the mobile bottom sheet, queue playback and eight viewport widths (320–1440 CSS pixels).
- Needle Studio uses its own app identity and playback storage. Its Android package uses target API 35 and minimum API 24. Signature verification passed. This release does not establish on-device Android execution.

# XNY 0.18.0 verification

- Added opcodes 110–112 for named icons, accessible icon buttons and declarative deck mounting. The 12,408-entry pinned icon catalog retains earlier numeric IDs. Vocabulary 18 preserves the binary format.
- All 69 Node tests passed with Node.js 24.22.3 on Linux. Tests cover binary, model and text round trips, named icon deduplication and notices, playback bookmark bounds and the Android authored-script and network guard.
- Needle uses 40 .xty lines and 82 .xtyc lines. Chromium verified static and dynamic icons, accessible control names, the responsive icon label, transport, resume after reload, playlist persistence and eight viewport widths (320–1440 CSS pixels). The baseline browser smoke suite passed.
- The standalone Android APK built with compile and target API 35 and minimum API 24. APK signature schemes v2 and v3 verified and the manifest has no Internet permission. Chromium also ran the HTML extracted from the APK with a simulated audio-focus bridge. The available Android emulator could not boot because this Cloud VM has no KVM access, so on-device installation, file-picker behavior and actual OS audio focus were not exercised.

# XNY 0.17.0 verification

- Added opcode 109 and vocabulary 17 for the composable web audio catalog. Existing opcode IDs, model token meanings, audio library programs and the binary format retain their earlier contracts.
- All 67 Node tests passed with Node.js 24.22.3 on Linux. New tests cover capability validation, four canonical representations, bounded playlists, queue order and persisted metadata.
- Needle has 40 authored .xty lines, 71 .xtyc lines and 3 .xtys lines. Chromium verified playback, seek, volume, automatic advancement, manual queue reordering, favorites, history, playlist creation, renaming, removal and deletion, local audio import, persistence and eight viewport widths (320–1440 CSS pixels).
- The baseline Chromium smoke suite passed for existing examples. The legacy audio-library fixture passed its geometry, playback and mobile checks.
- Needle ships three original Sound instrumentals. All three MP3s decoded and measured 24.024 seconds including encoder padding. The browser uses its installed codecs. Playback and playlist management are local to the web app. Imported files are session-scoped, and bundled track membership and preferences persist in that browser. Streaming catalog access, service accounts and native platform execution are outside this release.

# XNY 0.16.0 verification

- Added opcodes 104–108 for declarative UI state and dialogs. Compact styles can respond to state. Local dialogs in reusable fragments are scoped by instance. Vocabulary 16 preserves previous opcodes, token IDs and the binary format.
- All 65 Node tests passed with Node.js 24.22.3 on Linux. Tests cover binary, model and text round trips, state and dialog reference validation, capability denial, web selection and component scoping.
- Chromium verified Contour's URL history and reload, local preference and saved item persistence, dark and light selection, modal focus and Escape in the lightweight and full renderers, and the layout and headline at eight viewport widths (320–1440 CSS pixels). Baseline smoke and RTL navigation tests also passed.
- Contour uses 44 lines of .xty and 53 lines of .xtyc. The optional lightweight interactive runtime is 12,756 script bytes (5,287 bytes gzip). The full browser script with the same interaction controller is 375,849 bytes (121,895 bytes gzip). The figures exclude styles, data and images and do not measure memory or paint time.
- The new interaction operators target web. Browser storage and URL access determine persistence. Native Windows and Android execution were outside this cycle.

# XNY 0.15.0 verification

- Added opcodes 102 and 103 for composable charts and local file previews, plus an opt-in editorial style kit and compact named selectors. Vocabulary 15 preserves existing opcodes, token IDs and the binary format.
- All 61 Node tests passed with Node.js 24.22.3 on Linux x86-64. New tests cover numeric spacing, gaps, negative bars, format fallback, resource validation and source, binary and model round trips.
- Headland uses 25 lines of .xty and 20 lines of .xtyc. Its Chromium fixture covers line and bar charts, keyboard readout, range and series controls, MP4 and WAV playback, CSV and dropped TSV previews, a PDF viewer link and PDF download, plain-text HTML, unsupported-format downloads, navigation and nine widths from 320 to 1440 CSS pixels.
- The baseline Chromium browser smoke suite passed for the existing examples, including persistent tasks and records.
- Chart and file preview are web features. Video and audio decoding and the PDF viewer depend on browser support. The fixture verified PDF download and the viewer link. Native runtimes and browser memory were not measured in this cycle.

# XNY 0.14.0 verification

- Added four built-in table, statistics, linear algebra and file modules, plus an opt-in typed host dataflow runner. CSV, TSV and JSON share the same transformations in the browser and the CLI. `An` uses opcode 101 in vocabulary 14. Earlier opcode and token IDs and the binary format are preserved.
- All 58 Node tests passed with Node.js 24.22.3 on Linux. Tests cover representation round trips, standard-library imports, numerical results, file formats, workspace path checks and no-clobber publication.
- Spectra uses six authored `.xty` lines for the UI. Chromium verified sample loading, numeric axis selection, cell edits, undo, pagination, CSV and report downloads, TSV and JSON imports and seven viewport widths. Browser smoke, three navigation checks, Fieldwork CSV controls, theme gallery and two Studio checks passed. The optional Studio WebGPU case was skipped.
- The synthetic host workflow reduced 160 rows to 147 and wrote a transformed table and report. On the Linux x86-64 Cloud VM reporting an Intel Xeon Platinum 8370C, five warm-process runs over a synthetic 50,000-row CSV had a median of 938 ms using Node.js 24.22.3. This includes parsing, a derived column, rolling mean, regression and summary with in-memory input. It excludes disk I/O, browser paint and packaging. Memory was not measured.
- Spectra currently uses the web runtime and the host runner was exercised on Linux. Windows and Android native execution and physical GPU performance were not verified in this cycle.

# XNY 0.13.0 verification

- Added opt-in compact .xtyc and .xtys syntax with scoped layout shortcuts, script declarations, module bindings, event handlers, functions, control flow and data blocks. Existing companion syntax, opcodes and binary and model formats remain valid. The reusable browser board kit provides layout, pointer and keyboard moves, views, editing, search, progress, undo, persistence and export.
- Cutline's authored source went from 555 lines and 27,386 bytes to 199 lines and 8,039 bytes. Styles went from 135 to 91 lines. Scripts went from 334 to 22 lines. The declarative .xty total is 86 lines. The compiled document changed from 425,224 to 427,096 bytes with identical font and art assets.
- All 53 Node tests passed with Node.js 24.22.3 on Linux. Tests covered alias expansion, responsive groups, script syntax, location diagnostics, old dialect compatibility and integration with the browser bundler.
- Chromium checked Cutline's pointer and touch moves, keyboard moves, undo, edit and add, filters, list, local storage, export and eight viewport widths. The ordinary browser smoke suite and three navigation regressions passed. The new compact companion stack targets web, and native runtimes were not exercised in this release.

# XNY 0.12.0 verification

- Added compile-time XTY components, named string properties, scoped anchors, and reactive dependency tracking in browser modules. The expanded program budget rose from 96 to 256 instructions. Binary format and published opcode IDs are unchanged. Model vocabulary 12 adds wide typed register references and a mixed resource-bundle format.
- All 49 Node tests passed on Linux with Node.js 24.22.3. Tests exercised component expansion, nested namespaces, invalid and circular imports, four program representations, wide register indices, mixed resource bundles and batched reactive updates.
- Beacon expands to 146 instructions. Its standalone document was 141,233 bytes with its bundled font and 52,070 bytes with gzip. These are transfer sizes. Beacon passed Chromium checks for independent repeated components, interactive chart controls, playback and pause, and six viewport widths.
- The web smoke suite, navigation regressions, theme gallery, Studio typography and CPU cases, and a fresh Ridgeline browser build passed. Optional WebGPU was skipped. Native runtimes were not exercised in this release.

# XNY 0.11.0 verification

- Added opcodes 95–100 and vocabulary 11. The .xty entry, .xtyc CSS companions and .xtys browser modules build through the CLI. All 45 Node tests passed with Node.js 24.22.3 on Linux. Tests covered round trips, companion import confinement, explicit HTTPS origins, HTML delimiter handling and selection of the appropriate renderer.
- Chromium exercised Ridgeline's CSS and modules, desktop pointer dragging, keyboard marker movement, persistence, search, reset, theme switching and mobile layout. The font test authorized an HTTPS origin and served a known WOFF2 file through an intercepted request with CORS.
- In this build, the lightweight runtime was 8,043 uncompressed bytes (3,532 bytes through gzip). The general runtime was 359,275 uncompressed bytes (115,537 through gzip). These figures describe compiler runtime JavaScript, separate from application scripts, CSS, fonts, assets and memory.
- The web smoke test, three navigation checks, theme gallery and audio fixture passed. The Studio typography and CPU cases passed. Optional WebGPU was skipped. Native targets reject authored web modules and their runtimes were not exercised in this release.

# XNY 0.10.0 verification

- Added opcodes 90–94 for semantic composition, blank canvas, authored CSS and keyframes. Vocabulary 10 retains published IDs and supports up to 480 model resources. The binary container format is unchanged.
- 42 Node tests passed on Linux with Node.js 24.22.3. Style tests covered scoped selectors, local images, container queries, keyframes, value diagnostics with source locations, and round trips. Stratum built under strict verification and passed all four representation checks.
- Chromium verified Stratum's outer margins and hero width to within 0.1 CSS pixels at nine viewport widths from 320 to 1920 pixels. The run also checked the responsive grid, container breakpoint, hover and keyboard focus, reduced motion, anchor navigation and video playback.
- The ordinary browser smoke suite, navigation regressions, theme gallery, Studio typography and CPU checks, and audio library fixture passed. The optional Studio WebGPU case was skipped. In a separate Marea build, authored rules altered two audio library regions and playback continued. Native runtime execution was outside this cycle.

# XNY 0.9.0 verification

- Added opcodes 85–89 and model vocabulary 9. Published opcode IDs and the binary container are unchanged. Thirty-seven Node tests passed, including source, binary and model round trips, capability checks and embedding.
- The ordinary browser smoke suite and all three navigation and media regression tests passed in Chromium on Linux x64. The audio library passed desktop and mobile checks for search, genre filters, persistent favorites, offline audio, seek, queue progression, shuffle, repeat, mute, volume and local import.
- A second browser fixture checked attained region placement, geometry, texture, radius, keyboard order, responsive reflow and playback. Marea's two layouts were built directly from XNY sources and their HTTP preview responses matched the compiled files.
- Audio libraries target web. Imported files are session-scoped. The 0.9 native runtimes were not exercised in this cycle.

# XNY 0.8.0 verification

- Added opcodes 79–84 and vocabulary 8 without changing published opcode IDs or the binary container. Thirty-five tests passed after a clean install. Watchtower passed four representation round trips and all 18 examples built under strict web policy.
- Chromium on Linux x64 verified RTL navigation at all four edges, mobile reflow, minimize, fullscreen, focus restoration, offline assets and custom audio/video transport. Remote font CORS was tested with an intercepted HTTPS response. Both browser fullscreen and the viewport fallback passed.
- The baseline browser smoke test, all three Studio checks and theme gallery generation passed. Studio used software WebGPU on this machine.
- Watchtower's Android 0.8 APK built and passed signature verification with target API 35 and minimum API 24. Windows and on-device Android execution and physical GPU performance remain unverified.

# XNY 0.7.0 verification

- 31 Node tests passed from a clean npm install. All 17 examples built under strict verification. The vocabulary is version 7 with existing IDs preserved.
- The design catalog has 19,800 unique keys, 40 palettes and 11 embedded font families. All 5,279 new SVGs passed the compiler's asset validation. The default UI and authored examples were scanned for pictographic emoji characters.
- Chromium checked keyboard tabs and RTL, offline font loading, preview navigation, CSV import, record and board persistence, and mobile pointer interactions. Relay drag works across mobile lanes. CPU fallback and WebGPU were checked against the software adapter.
- The Fieldwork Android build passed debug signature and manifest checks (target API 35, min API 24). Installation and execution on a physical Android device, Windows native validation and physical GPU performance remain unverified.

# XNY 0.6.0 verification

Relay is a web example authored in XNY. The new reusable `Kb` instruction has ID 73 and uses the existing local-storage grant. Vocabulary 6 preserves earlier opcode and token IDs. Native package targets reject programs containing `Kb`.

- 27 tests passed, including validation, representation round trips and board state transitions.
- Chromium board tests passed on Linux x64 for desktop pointer moves, touch reordering, cross-lane touch dragging with auto-scroll, keyboard moves, cancel, undo, editing and persistence after reload. The ordinary browser smoke suite and the CPU and typography Studio checks passed.
- The live preview was recorded in Chromium. The video demonstrates two real pointer moves with animated settling. No frame-rate or device performance benchmark was claimed.
- Board data stays in browser storage. Shared multi-user editing and native packaging for this component are outside this release.

# XNY 0.5.0 verification

| Area | Result |
| --- | --- |
| Design catalog | 5,400 unique keys compile to real `Th` and `Ty` settings. Each palette's primary-button text met a 4.5:1 contrast threshold in both appearances. The keys combine 24 palettes, five layouts, three densities, three appearance modes and five fonts. |
| Typography and layout | Chromium loaded all five bundled fonts. Persian selects Vazirmatn automatically and the authored adaptive grid reflows within its column cap. All seven Abnama sections were checked at a 390 CSS-pixel viewport for horizontal overflow. |
| Language and CLI | 24 tests passed, including 15 examples, old and new representations, CLI CPU matrices and failing VM regressions. Six forecast cases in Abnama passed. Existing opcode IDs and the binary format are preserved. |
| Browser | The baseline smoke suite and three Studio tests passed. Coverage includes automatic CPU fallback, CSV matrix upload/export, full CPU and WebGPU result comparison for a 19 × 19 matrix and a larger WebGPU run. |
| Android | Abnama built and passed debug signature verification with API 35 build tools. Its manifest targets API 35 with minimum API 24. Installation, app execution and compute acceleration on a device remain unverified. |
| Windows and hardware GPU | Packaging on Windows, WebView execution on devices and physical GPU performance remain unverified. |

One browser run of Abnama on Linux x64 and an Intel Xeon Platinum 8370C multiplied 1,024 × 1,024 matrices via the CPU Worker in 3.439 s end to end. A separate Studio run measured 805.9 ms on CPU and 2,401.0 ms using Chromium's software WebGPU adapter for a 384 × 384 sample. These were individual measurements with concurrent verification work. They cover setup, execution and readback. Decimal round-off may differ by backend.

This release provides a catalog of design configurations, a set of built-in components and a local square-matrix operation. The goal of 5,000 independently implemented components and broader scientific operations remains open.

# XNY 0.4.0 verification

This source release restores the cross-platform dependency lock, the compiler and browser test entry points, the executable CLI on Unix, and the `examples` benchmark suite. It preserves the shipped language, opcode IDs and model tokens.

| Area | Result |
| --- | --- |
| Clean install | `npm ci` completed from a clean source copy with Node 24.22.3 and npm 11.19.1 on Linux x64. Lockfile dry runs also resolved the expected Windows x64 and macOS ARM64 esbuild binaries. |
| Compiler and CLI | 17 tests passed. All 14 shipped programs passed strict verification and round-tripped through source text, binary, inline tokens and model bundles. The CLI scaffolded, checked, encoded and built a new program. |
| Web | All 14 examples built using `--target web --policy strict` and rendered in Chromium 156. The smoke suite checked counter updates, task persistence, stock-ledger create/edit/delete, browser restart persistence and the mobile records layout at 390 CSS pixels. |
| SQLite | The native record store passed write/reopen, threshold and search queries, schema extension, revision conflict handling, transactional rollback on a rejected restore and restoration of an older backup. The test ran against Node SQLite on Linux. |
| Android APKs | All 14 examples compiled using OpenJDK 21.0.13, API 35 and Build-Tools 35.0.0. Each APK passed signature verification and has a distinct package ID, launcher activity, minimum API 24 and target API 35. The delivered APKs use a local debug signing key. Runtime verification is pending: the Cloud host lacks KVM, and the software-emulated API 35 device did not reach package-manager startup during the verification runs. |
| Windows | The source includes the Windows host. Building on Linux returned the expected `XNY-E011` diagnostic. Windows packaging and launch require verification on a Windows machine with Edge and the .NET Framework toolchain. |
| Dependencies | `npm audit` reported zero known vulnerabilities at verification time. |

On Linux x64 with an Intel Xeon Platinum 8370C and Node 24.22.3, the example benchmark measured 0.09–3.82 ms for parsing, strict verification and binary round-tripping per example. The first HTML package took 176.51 ms including the shared runtime build. Subsequent packaging ranged from 0.69 to 71.64 ms. These are measurements from a single run.

The supplied reference catalog contains 10,394 distinct candidate URLs, including 4,950 application candidates. This release's benchmark uses the 14 shipped XNY examples. Repository-by-repository review, verification of third-party apps and the broader platform features described in the reference brief remain open.

## VAY DB host preview

Windows, Node 24.11.0. Standalone source 511723c. The CLI, host read-only adapter, parameter binding, dashboard bytecode and removal passed integration testing. Chrome storage smoke passed. Windows regression suite passed 88 of 92 tests. Four filesystem tests failed in component, host, library and project path handling. One local run on 12,408 icon metadata rows took 47.36 ms for writes and 128.27 ms for checked warm lookups. Database files occupied 2,691,072 bytes before closing. No distributed-scale validation or production security audit.
VAY DB ab9bc7e7a0cec096cfa2bdd69349431453d9e57e guards active backups and invalid JSON writes. Windows Node 24.11, 12408 records, 63 ms batch writes and 121 ms checked reads. Plugin registration now snapshots hooks.
