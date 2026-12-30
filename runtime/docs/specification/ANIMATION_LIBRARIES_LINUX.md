# VAYA, VAY libraries and Linux builds

## VAYA motion

Use `Ya{"./motion.vaya"}` in a .vay entry.

```text
!vaya
motion entrance 520 out once
at 0 | opacity 0; move 0 18 0
at 100 | opacity 1; move 0 0 0
end
motion turn 4900 inout alternate
at 0 | ry -23
at 100 | ry 27
end
apply card entrance,turn
```

A motion specifies milliseconds, easing and repetition. Easing is linear, in, out, inout or ease. Repetition is once, loop or alternate. Frames start at 0, end at 100 and use the same set of typed properties. The properties are opacity, move in three pixel axes, rx, ry, rz in degrees, scale and blur in pixels. Multiple motions compose when they affect distinct CSS properties. Rotations share one CSS rotate property. An apply references earlier motions and targets an authored semantic name. Reduced-motion mode disables these decorative animations. Compiler errors identify the animation file and line.

## Mesh views

```text
Zr{"mesh","torus","#b8e965","Interactive torus"}
```

Zr takes authored names, a mesh type, RGB color and accessible label. Mesh types are cube, diamond and torus. The trusted runtime draws a lit perspective scene with WebGL and includes a Canvas 2D fallback. Drag or use arrow keys to rotate. Automatic rotation pauses off screen and honors reduced motion. The renderer is shared between the compact DOM canvas and React. The canvas exposes `data-xny-renderer` for diagnostics, with webgl, canvas2d, context-lost or unavailable as possible states.

## Libraries and project debugging

```text
!vaylib
export card "./card.vay"
export viewport "./viewport.vay"
```

Mount a named export with `Xi{"./ui.vaylib#card","featured","{}"}`. The library manifest can live in a subdirectory. Export paths resolve relative to the manifest. Existing component instance scoping, property validation and recursion limits still apply. The expanded program is serializable as source, binary and model tokens.

A .vayjslib is a project-local JavaScript ES module. Import it from .vays with `use name from "./logic.vayjslib"`, or use regular ES import syntax in a noncompact companion. JavaScript imports cannot escape the project directory and do not resolve arbitrary packages. Authored JavaScript modules target web.

```sh
node cli.mjs diagnose app.vay --target web
node cli.mjs build app.vay --target web --debug sources
```

Diagnose reports project dependencies, capabilities, renderer, instruction count and byte counts. The optional web debug build keeps the authored JavaScript bundle unminified and embeds source maps. For compact .vays, mapped lines refer to the lowered statements. Regular builds still minify the module. For animation or component layout problems, use the source path and line shown by validation errors.

## Styling

`theme ink` and `theme canvas` set reusable surface, line, text and focus tokens in a compact .vayc file. Use `@box lab <=760` and `@end` for a named container-width group. The container is declared with a rule such as `$wrap | container:lab / inline-size`. Compact scene canvases use a smaller style bundle. Applications requiring the full renderer continue to use the standard stylesheet.

## Linux

```sh
node cli.mjs build app.vay --target linux --policy strict
```

Run the emitted ELF launcher next to index.html. Build requires Linux and a C compiler, selected with CC when needed. Running requires an installed Chromium-compatible browser. The launcher serves only the bundled page on 127.0.0.1 while its app window is running. It uses a stable local port and isolated Chromium profile for that app, starts no public service and needs no Node installation at run time. Linux packages in this release accept declarative canvas operations, local styling and animations. Authored script companions and network grants are rejected for Linux packages. The architecture and C library of the build machine determine binary compatibility.

Vocabulary 19 adds IDs 113 and 114. Earlier opcodes, model token meanings and the binary format are preserved.
