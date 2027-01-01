---
name: vay
description: Author, explain, check, and build VAY 0.23 programs, components, styles, scripts, motion, and model-token representations. Use for VAY source, Canvas, debugging, VAY-DB, database snapshots and Studio builds.
---

# VAY 0.23

Use the shortest correct source. Preserve existing app identity, storage slots, register references, target, and companion-file suffixes.

1. Prefer one `.vay` file with built-in instructions. Use companions only for behavior that requires them or when the project already uses them. Never invent instruction names, operand types, or integer mode values.
2. Read [grammar and opcode tables](references/spec/grammar.md) for unfamiliar instructions. Check the [project contract](references/specification/VAY_PROJECT.md) before introducing companions, imports, or legacy migrations.
3. For Windows native builds, follow [Win64 compiler checks](references/win64-core.md). For web, check with `node cli.mjs check app.vay --policy strict`. Build with `node cli.mjs build app.vay --target web --policy strict`. For source/binary/model equivalence, run `node cli.mjs test app.vay`.
4. Report a platform feature only after checking its target contract. Authored scripts require web. Keep compatibility with existing binary opcodes and vocabulary IDs.

For reconstruction, use [visual analysis, variants and paths](references/infinity.md). Test a width that was not provided and document inferred behavior. For Windows UI, read [semantic design and composition](references/surface-design.md) first. Identify the user's primary action, choose a density and create a hierarchy using role names. Group related controls. Preserve visible labels and keyboard focus. Let content determine wrapping. Use default light and dark palettes first and verify both before adding custom colors. Keep motion brief and purposeful. Check --audit-ui, --snapshot and actual keyboard behavior.

Use [state and interaction](references/surface2.md) and [API metadata](references/surface2.json) for component boundaries, bindings and event types. [Explicit styling](references/surface.md) is available when semantic roles are insufficient. Preserve the legacy analytics profile for existing projects that use it.

For native performance work, read [Hypercore contracts and measurements](references/hypercore.md). Use immutable N operands for constants, preserve editable I operands, and keep Surface fields local. Use the headless reduction only for raw signed little-endian i32 input. Verify the result against an independent sum. Check memory and wall time separately. Never assume more workers improve performance or invent unsupported GPU, socket or async syntax.

## Compact reference

- Start an entry with `@A.`. Write `Mnemonic{operands}` with JSON strings and signed integer operands. Instructions can be separated by newlines. Preceding register allocation order determines zero-based references.
- `@A.T{"Hello, world!"}` displays a heading. `@A.Nm{0,1,1,0}` is a counter. `@A.N{10}V{0}` displays register zero. `Ln{"fa-ir",1}` supplies the HTML language and RTL direction.
- `.vay` is an entry; `.vayc` is style; `.vays` is script; `.vaya` is motion; `.vaylib` is a component library; `.vayjslib` is a project-local JavaScript ES module; `.vayb` is compiler-produced binary.
- Use `Th` and `Ty` for built-in visual themes and typography. `node cli.mjs themes <query>` and `node cli.mjs icons <pack> <query>` return real values.
- Use the native model-token vocabulary only when the target model and decoder use it. Standard API models receive compact VAY source.

For VAY-DB use [the host API](references/specification/VAY_DB.md). Keep database access on the Node host. Never invent database opcodes. Use bound values and a private directory. For Canvas, Ui takes type, name, label and value as strings. Test with the bundled compiler.

## Reference routing

For separate web files, binary viewing and host-side data read [Studio workflows](references/specification/STUDIO_WEB.md).

- [Compiler and targets](references/compiler.md), [verification status](references/verification.md), [vocabulary](references/spec/vocabulary.json).
- UI and assets: [authoring](references/specification/UI_AUTHORING.md), [components](references/specification/COMPONENTS.md), [design library](references/specification/DESIGN_LIBRARY.md), [interaction](references/specification/UI_INTERACTION.md), [canvas](references/specification/CANVAS_VISUALS.md), [navigation](references/specification/NAVIGATION_ASSETS.md).
- Companions: [compact forms](references/specification/COMPACT_COMPANIONS.md), [CSS](references/specification/EMBEDDED_CSS.md), [motion and libraries](references/specification/ANIMATION_LIBRARIES_LINUX.md).
- Data and behavior: [records](references/specification/RECORDS.md), [dataflow](references/specification/DATAFLOW.md), [virtual lists](references/specification/VIRTUAL_UI.md), [audio](references/specification/AUDIO_DECK.md), [VM debugger](references/specification/VM_DEBUG.md), [execution semantics](references/specification/SEMANTICS.md).

## Experimental targets

Experimental migration/universal-01 only. Shift+Build or Ctrl+Shift+B requires a separately trusted vay-experimental.exe. Stable Build uses vay.exe.
Windows x64 forms: build-native input.vay output.exe windows-x64. Shared event host, 32 matched traces.
Linux GTK 3 forms: linux-gtk-x64 outputs .elf with VAY_ZIG and VAY_GTK_LIB. X11 calculator tested. No Surface parity or GPU certification.
Linux file reductions: linux-x64, linux-arm64 and linux-x86 produce .elf. ARM64 and x86 ran in QEMU. HTTP reduction tested on x64 loopback only.
Android android-jni-source emits C. android-arm64-abi-probe emits a .so. Neither creates an APK. Use native/universal/android/build.ps1 in VAY for debug APK builds. Android calculator APK verified on API 26 x86 emulator using verify_device.py. ARM device execution and production use are unverified.
Do not route VayFy or general Surface applications through these experimental targets.

## Experimental form inspection

When vay_form_info is advertised, supply inline VAY source in source. For a standalone numerical form use @A.Form{total=price*quantity} with three distinct names. Rows 0 and 1 set inputs, row 2 calculates and row 3 displays the result. Check the returned UTF-8 byte offsets against decoded text. Use explicit Input, Let, On and Show declarations for other labels and initial values. Do not assume the stable compiler accepts this dialect.

When vay_plan_memory is available, use integer budget and optional power-of-two alignment in bytes. Pass up to 512 [start, completion, bytes] intervals. Completion is exclusive and must include the last asynchronous consumer. A plan estimates an arena only. Never present it as a measured GPU budget, real model fit or verified speedup. For Windows numeric forms, build-native with windows-pe-x64 emits a new executable. Use rebuild-pe only for a dedicated output in a trusted directory and preserve its .vay-owner sidecar.
