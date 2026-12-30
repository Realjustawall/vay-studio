# Navigation, direct assets and playback

## Navigation

`Nv{position,initialMode,"brand"}` is a top-level declaration. Place it before any optional navigation mark. Position `0` is top, `1` is bottom, `2` is physical left, and `3` is physical right. Placement stays physical when labels use RTL. On narrow viewports a left or right bar reflows to the top. The bottom placement remains anchored at the bottom when the viewport is scrolled.

Mode `0` shows navigation on wide screens and minimizes it on narrow screens until the user expands it. Mode `1` starts minimized. Mode `2` opens the viewport-filling navigation dialog at launch. The controls allow the user to minimize, open the dialog or change the edge during the session. `G` declarations supply the navigation destinations. Dialog selection closes the menu and moves to the chosen page. Escape closes the dialog and restores focus.

Choose at most one mark. `Nl{"assets/brand.svg","Alternative text"}` uses an authored image. `Ni{iconId,"Accessible label"}` selects a bundled icon. A declarative `Ln{"fa-ir",1}` configures Persian RTL labels.

## Assets

`Tf{"assets/text.woff2",400,700}` registers a font file for a weight range of 100 to 900. Up to four disjoint ranges may be declared. The authored font is tried first and missing glyphs fall back to the selected VAY profile or the system stack. The browser uses font swapping during load. Supported files are WOFF2, WOFF, TTF and OTF.

`Pi{"assets/poster.webp","Alternative text","Caption"}` renders a responsive image. Supported formats are PNG, JPEG, WebP, GIF and SVG that passes VAY's restricted SVG validator.

`Av{"assets/sample.mp4","Player title","assets/poster.webp"}` is a standalone player. Use an empty poster for audio or video without artwork. Supported extensions are MP3, WAV, OGG, M4A, FLAC, MP4 and WebM. Decoding depends on the device's media codecs. `Av` provides play/pause, seeking, mute, volume, playback speed, fullscreen and a compact mode that keeps the media mounted. Video and audio controls are keyboard-accessible. When the Fullscreen API is unavailable, the player opens a viewport overlay. A hidden tab or page pauses media.

Local addresses resolve against the `assets/` directory beside the input `.vay` or `.vayb` source. The build validates file signatures and embeds the assets. The output HTML can be moved without those files. To rebuild, keep the assets next to the input. The cap is 24 distinct assets, up to 2 MiB per font, 4 MiB per image, 8 MiB per audio/video file and 16 MiB total embedded bytes. Paths may contain Unicode letters, marks and digits, spaces, underscores, periods and hyphens, with forward slashes between segments. Traversal and references resolving outside the project assets directory are rejected.

`Pi`, `Av` and `Tf` on the web target also accept direct HTTPS resource addresses with a recognized extension. The compiler does not download the resource. The browser requests it from the given origin. Embedded assets work offline. For remote resources the browser needs network access and browser-compatible codecs. Remote fonts must send a CORS header that permits the page's origin. The outbound origins for fonts, media or image requests are declared in the document's CSP. Windows and Android builds require local files for these operands. The React host bridge currently requires separate integration for directly addressed program assets.

## Build and verification

```sh
node cli.mjs check examples/watchtower.vay --policy strict
node cli.mjs test examples/watchtower.vay
node cli.mjs build examples/watchtower.vay --target web --policy strict
node cli.mjs run examples/watchtower.vay
XNY_BROWSER=/usr/bin/chromium node tests/navigation-browser.mjs
```

[Watchtower](../../examples/watchtower.vay) includes a silent synthetic video, poster, calibration sound and an OFL-licensed Estedad subset. The rules are shared by all standalone projects using these instructions.
