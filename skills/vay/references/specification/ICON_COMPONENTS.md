# Named icon components and Android audio decks

```xny
Ix{"mark","lucide:disc-3","Record"}
Bi{"play","Play","lucide:play",0}
Bi{"upload","Import audio","lucide:upload",2}
```

Ix renders a standalone icon. Its inputs are authored names, a catalog reference and an optional accessible label. An empty label makes the icon decorative. Bi renders a native button. Its inputs are authored names, required accessible label, icon reference and presentation. Presentation 0 shows only the glyph, 1 shows glyph and label, and 2 hides only the visible label below 36 rem. Icon-only controls retain their accessible names. Use `--xny-icon-size` for control glyph sizing.

References have the form `pack:name` or `pack:name:style`. The catalog supports Tabler, Lucide, Heroicons, Bootstrap, Simple Icons and VAY's own glyphs. Style can be outline, filled or brand where the pack provides one. The compiler validates SVG assets, rejects missing names, bundles used icons only and includes applicable notices. The earlier Ic numeric IDs remain available.

## Trusted Android deck

```xny
@A.Cn{}Ys{"./skin.vayc"}Ak{}
Ad{"assets/cue.mp3","Cue","Artist","Ambient",""}
Bi{"play","Play","lucide:play",0}
Fd{"range","seek","Playback position","0"}
```

Ak mounts the trusted deck on a canvas with at least one Ad. On Android it allows project-local styling and compiled VAY behavior. Authored script companions and network grants are rejected for APK builds. The APK includes the page, icon glyphs and demo media. The Android Activity supplies a system audio-only picker, DOM storage, audio focus and Back handling for authored dialogs. Playback pauses when the Activity stops or loses audio focus. Bundled audio can resume its saved position without autoplay. Both targets use the same authored UI.

Use the SDK API 35 platform, build tools and a JDK to package an APK.

```sh
node cli.mjs build /path/to/needle.vay --target android --policy strict --version-code 18 --version-name 0.18.0
```

Vocabulary 18 adds IDs 110–112 and preserves earlier opcodes and binary format.
