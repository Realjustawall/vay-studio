# Native builds

Use Node.js 24 and run `npm ci` in the VAY directory. The desktop and Android backends support text, simple canvas text elements, counters, numeric registers, inputs, outputs, buttons and four arithmetic operations. Use `--target native` to require native desktop support. Unsupported programs receive a diagnostic. Platform targets retain the existing web renderer for other programs where supported.

## Build and run

```sh
node cli.mjs build examples/counter.vay --target windows
node cli.mjs build examples/calculator.vay --target linux
node cli.mjs build examples/counter.vay --target android
node cli.mjs run examples/counter.vay --target native
```

- Windows x64 builds use direct Win32 when VAY_ZIG or VAY_LINUX_ZIG points to Zig 0.15.2. The Windows host can also use its .NET Framework compiler and Forms backend when Zig is absent.
- Linux builds use the system C compiler on Linux or the configured Zig executable for x86-64 glibc cross-compilation. The executable loads GTK 3 and needs a graphical display. Mark the binary executable after extraction if necessary.
- Android needs a JDK and Android SDK platform 35 with build tools. Development APKs use a local debug key. Keep it private.
- The web renderer remains available with `--target web`.

## Debug

Add `--debug native` to a supported platform build. With Zig, the output directory contains generated C and a JSON table of controls and starting values. Windows builds include a PDB, Linux builds include DWARF, and Android development builds preserve Java debugging information and enable attaching a debugger. Use the generated source to set native breakpoints. Native builds with a release Android signing store reject debug mode.

For direct Win32 and GTK binaries, pass `--smoke` to run the numeric actions in order without opening a window. Output lists the control index, value and any calculation error. Run `npm test` for the core regression tests.
