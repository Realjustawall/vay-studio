# VAY Studio

VAY Studio is a Windows coding workspace built on Code OSS. It adds the neutral Studio Dark theme, VAY tooling, and Y Assistant to a full editor with an Explorer, search, source control, an integrated terminal, debugger support, and an extension host.

## Start

Run **VAY Studio Setup.exe** and launch **VAY Studio**. The Windows application includes the editor, Node.js 24, VAY 0.22.0 and the Linux cross compiler. Open a local project from Studio Home. Open **Y Assistant** from the activity bar or press **Ctrl+Alt+Y**. To keep the Explorer open next to chat, use **Move View → Secondary Side Bar** from the Y Assistant view menu.

To add the tooling to an existing Windows x64 VS Code or VSCodium installation, use **Extensions: Install from VSIX** and select the Studio VSIX. That installation uses Node.js 24 from your PATH or the `VAY Studio: Node Path` setting. The bundled compiler can be overridden with `VAY Studio: Cli Path`.

The installed Studio workspace focuses on VAY, JavaScript, HTML and CSS. Other project files can be opened as plain text. Local editor and JavaScript package configuration files retain JSON editing. The Studio distribution ships JavaScript, HTML and CSS support with the editor, plus the VAY debugger, completion, hover help and binary inspector.

Studio Home includes Codex, ChatGPT, Claude, ZCode and DeepSeek cards. A card selects a built-in Y connector. Use **AI Connections** to configure your local CLI or supply credentials. The ChatGPT card uses the OpenAI API and its API key. Use the Codex CLI card for Codex signed in with a ChatGPT account.

## Build and check

1. Use **VAY Studio: Create VAY Starter** to make a source file.
2. Use **VAY Studio: Check Active VAY Program** for strict compiler diagnostics.
3. Use **VAY Studio: Build** or **Ctrl+Shift+B** and choose Web, Android APK, Windows, or Linux. Outputs are written to the project's `dist/` directory.
4. Open **VAY Studio: Open Language Reference** for the syntax and opcode reference.

Press **F5** on any supported file to open a live browser tab beside the editor. The preview refreshes on save. Use the address bar to navigate, or select **Open in Browser** to open the active URL in your system browser. External pages must use HTTPS and may prevent embedding. A VAY companion file opens the app that uses it. Standalone JavaScript or CSS receives a browser document when a project HTML entry is absent. Browser previews use browser-compatible JavaScript.

Select **VAY: Trace VM Function** in the debug configuration to step through an integer VM function and inspect its stack.

VAY file associations cover `.vay`, `.vayc`, `.vays`, `.vaya`, `.vaylib`, `.vayjslib`, and `.vayb`.

**Web** supports VAY and static JavaScript, HTML and CSS projects. The static export copies compatible assets into its own output folder. **Windows**, **Android APK**, and **Linux** package compatible VAY programs. Android builds need an Android SDK and JDK and use a debug signature by default. Windows builds need the .NET Framework C# compiler. Linux builds from the Windows installer use Zig to produce an x86-64 ELF launcher. Run the result on Linux with Chromium installed. VAY 0.22.0 authored browser scripts require the web target.

## Connect Y

Choose a provider in chat and use **Configure** to supply its model and credentials. API keys are stored in the editor's SecretStorage. Attaching the active file is opt-in. The selected provider receives your prompt and up to 12,000 characters from the attached file. The editor keeps a short in-memory conversation for that provider and workspace.

| Connection | Setup |
| --- | --- |
| Codex CLI | Install and sign in to the local CLI. Studio uses read-only ephemeral executions. Configure a native executable path if needed. |
| Claude Code CLI | Install and sign in to the local CLI. Studio starts it in print mode with model tools and MCP disabled. |
| ZCode / Z.ai GLM Coding | Connect the Z.ai Coding API. This uses GLM directly inside Studio. |
| OpenAI, Anthropic, DeepSeek, Gemini, OpenRouter, Mistral, Groq and xAI | Enter an API key and a model ID available to your account. |
| Ollama or compatible custom endpoint | Set the local model ID or configure a compatible HTTPS endpoint and key. |

Studio offers to install the VAY skill on the first VAY request. The local bundle includes the dedicated `PROMPT.md`, the language grammar, opcode metadata, vocabulary, compiler guides, and platform references. On VAY requests, Y automatically retrieves a bounded first pass through the built-in reference MCP. A model can request up to two exact reference pages in one follow-up when it needs details. The current provider receives the relevant excerpts with the prompt. Bundled references remain available when you choose to skip installation.

### MCP connections

**VAY Reference MCP** is ready out of the box and runs in-process with no network endpoint. It lists every bundled reference, reads reference pages, looks up opcodes, and assembles task context. An external MCP host can also run the same server over stdio with `node src/vay-mcp.cjs` after restoring the MCP dependencies.

Use **VAY Studio: Configure MCP Connection** to add a Streamable HTTP endpoint or a local stdio executable. **Browse MCP Tools** lists both the bundled reference and configured servers. Enter arguments and approve each manual call. Studio also asks before launching a configured external stdio executable. Review results in the editor and attach them to a later prompt when needed.

### Edit permissions

| Mode | Behavior |
| --- | --- |
| Sandbox preview | Inspect proposed edits in temporary, read-only diff views. |
| Ask for approval | Inspect diffs and select **Apply edits** to accept the proposal. |
| Approve for me | Auto-apply a validated edit to the single attached existing file. Other edits require review. |
| Full workspace access | After confirmation for this window, auto-apply validated text edits inside the open folder. |

Approved edits save new and previously clean files. Files with existing unsaved edits stay unsaved in the editor.

Y's access modes govern text edits. They do not provide model-driven shell execution or an operating-system sandbox for arbitrary jobs. A human can run commands in the integrated terminal. Provider-specific authentication, availability and billing depend on the selected service.

## Development

Run `npm test` from the source directory. Launch an extension development host with the `--extensionDevelopmentPath` CLI argument. Restore bundled compiler and MCP runtime dependencies with `npm --prefix runtime ci --omit=dev` and `npm --prefix mcp-runtime ci --omit=dev`. Build the extension with `npx --yes @vscode/vsce@4.1.1 package --target win32-x64 --no-dependencies`. Apply the Windows host branding and local-feature manifest to the pinned Code OSS distribution with `python scripts/brand-host.py <staging-directory>`.

Build the Windows installer with `scripts/package-windows.ps1`. Supply the official Windows x64 ZIP archives for VSCodium 1.143.17232, Node.js 24 and Zig 0.15.2, plus the path to `makensis.exe`. The script stages the packaged desktop app in the output directory so it can also be inspected before installation.

This 0.3.0 release targets Windows x64. The Studio launcher is unsigned. The desktop distribution uses binaries from VSCodium, Node.js and Zig and includes their upstream notices.

## Build Studio 0.4

Open a saved entry and press Ctrl+Shift+B. Choose Web, Windows, Linux or Android. Build with debug info selects web traces or native symbols for supported programs. Debug web build reports the browser compilation plan. Use Inspect VAY DB to run a read-only integrity check on a folder inside the workspace. It returns partition numbers and row counts. It does not expose a SQL console to the assistant.

The bundled VAY 0.23 compiler revision is recorded in runtime/UPSTREAM. The Y assistant and the read-only MCP server share the VAY and VAY-DB skill. Request vay_context with a database query or fetch specification/VAY_DB.md via vay_read_reference. Use Node 24, Android build tools for APKs and a Linux C compiler or VAY_LINUX_ZIG for supported Linux builds from Windows.
