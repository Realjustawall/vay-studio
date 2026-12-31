# VAY Studio · Pixel Copy

Use Ctrl+Shift+P or right-click the code editor and choose Pixel Copy. Choose one or more PNG or JPEG files, pick a screen and drag over a region. Use Undo to remove the last mapping. Build and edit creates a fresh folder and opens the VAY source in Studio. Python 3.10+, Pillow and Tk are required for importing, but not for running the resulting Windows program. Windows OCR depends on installed recognition languages. The importer never calls a cloud service.

- **page** navigates to Target. The desktop selectors start at 1. JSON pages start at 0.
- **label** covers a rectangle with its top-left color and writes a new VAY Label. Enter text or leave blank to use the words whose centers are inside the region. OCR can be inaccurate.
- **paint** creates a solid Rect. **toggle** controls a conditional underline and can be extended in the generated source.
- **open**, **playing**, **previous**, **next**, **mute**, **shuffle**, **repeat**, **like**, **library**, **recent**, **liked**, **volume** and **seek** use the local audio runtime. Sliders draw over the corresponding area. **fullscreen** switches the window mode.

The original screenshots are stored in screen.png. Unmapped content is a bitmap. It does not become working application logic. Labels and fills overlay the bitmap. layout.json contains word boxes, sampled background colors, estimated foreground colors and region bindings. A null word count means OCR was unavailable. Keep private screenshots and the generated images, executables and OCR output private. Up to 16 screens, 120 regions, a 4096 × 4096 combined atlas and a 16 MiB PNG are supported. Smaller screens are padded to the largest width and height. Compare at the native canvas size.

## CLI

Run `vay.exe pixel-copy` for the designer or `vay.exe pixel-copy project.json` for build. Use absolute image paths or paths relative to the working directory.

```json
{"images":["screen.png"],"regions":[{"x":20,"y":20,"w":80,"h":32,"action":"toggle"},{"x":20,"y":75,"w":160,"h":36,"action":"label","text":"Welcome","ink":"#ffffff","color":"#222222"}]}
```

## MCP

The local stdio tool is named pixel_copy. Configure python.exe with the arguments pixel.py, --mcp and an explicit workspace directory. See pixel-mcp.json for an example. Only point it at a folder containing images you intend to share with the tool. File paths are resolved within that root. The tool creates a new project and returns the source path and OCR counts. It never launches a generated executable. Review the source before building. No account settings are edited by the installer.

## Editor

Ctrl+Space opens snippets. Tab completes unambiguous VAY prefixes of at least two letters. Toggle Auto Fill and Auto Save in the editor context menu. Auto Save is opt-in, waits 1.1 seconds and checks the original file before replacing it. F7 reuses the running preview when timestamps and sizes of source, compiler and a standard Atlas are unchanged. F5 runs a new build. Chat uses the installed Claude Code CLI with confirmation and a bounded context. Ctrl+Enter sends and Ctrl+Shift+K clears the local conversation.

The transport region needs at least 960 × 60 pixels. Its center play control opens a local file if needed. While loaded it draws the real title, queue index, play/pause, previous/next, repeat, shuffle, volume, position and duration over that region. The left quarter opens local audio. The library, search, menu and settings actions open native controls. These actions do not authenticate to any external service.
