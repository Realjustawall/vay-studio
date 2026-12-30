import argparse
import base64
import hashlib
import json
import shutil
from pathlib import Path
from xml.etree import ElementTree


Y_MARK = "M23 23h13l14 19 14-19h13L56 52v19H44V52z"

LOCAL_EXTENSIONS = {
    "configuration-editing", "css", "css-language-features", "debug-auto-launch",
    "debug-server-ready", "diff", "emmet", "extension-editing", "git", "git-base",
    "html", "html-language-features", "javascript", "json", "json-language-features",
    "media-preview", "merge-conflict", "ms-vscode.js-debug",
    "ms-vscode.js-debug-companion", "node_modules", "npm", "search-result",
    "simple-browser", "theme-defaults", "theme-seti", "typescript-language-features",
    "vay-studio",
}


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def replace_once(text, original, replacement):
    if replacement in text:
        return text
    if text.count(original) != 1:
        raise ValueError(f"Code OSS baseline did not match: {original[:100]}")
    return text.replace(original, replacement, 1)


def simplify_workbench(root, configuration):
    out = root / "out"
    js_key = "vs/workbench/workbench.desktop.main.js"
    css_key = "vs/workbench/workbench.desktop.main.css"
    javascript = out / js_key
    workbench = javascript.read_text(encoding="utf-8")
    old_menu = "s===F.CommandPalette&&this._appendImplicitItems(o),o}_appendImplicitItems"
    hidden = (
        r"^(?:workbench\.(?:profiles|userDataProfiles|userDataSync|action\.(?:remote(?:\.|Explorer|$)|"
        r"openRemoteSettings|manageAccounts|signIn|sync|enableSync))|remote(?:-tunnels|\.tunnel)|"
        r"settingsSync|workbench\.view\.extensions|workbench\.extensions\.action\.|"
        r"workbench\.extensions\.installExtension|ExtensionContext|ExtensionEditorContextMenu)"
    )
    new_menu = (
        "s===F.CommandPalette&&this._appendImplicitItems(o),o.filter(e=>!/"
        + hidden + "/i.test(e.command?.id??e.submenu?.id??\"\")"
        + ")}_appendImplicitItems"
    )
    workbench = replace_once(workbench, old_menu, new_menu)
    workbench = replace_once(
        workbench,
        'registerViewContainer({id:mb,title:H(19081,"Extensions"),openCommandActionDescriptor:{id:mb,mnemonicTitle:d(19152,null),keybindings:{primary:3126},order:4},ctorDescriptor:',
        'registerViewContainer({id:mb,title:H(19081,"Extensions"),ctorDescriptor:',
    )
    remote_entry = (
        ',{id:"topLevelRemoteOpen",title:d(26370,null),description:d(26369,null),when:"!isWeb",'
        'icon:A.remote,content:{type:"startEntry",command:"command:workbench.action.remote.showMenu"}}'
    )
    if remote_entry in workbench:
        workbench = replace_once(workbench, remote_entry, "/* VAY Studio local workspace */")
    workbench = replace_once(
        workbench,
        "run(o){return o.get(yt).about()}},Ylo=",
        'run(o){return o.get(yt).info("VAY Studio","Version 0.3.0\\nVAY 0.22.0\\nWindows x64")}},Ylo=',
    )
    javascript.write_text(workbench, encoding="utf-8", newline="\n")

    css = out / css_key
    local_style = (
        "\n/* VAY Studio local workspace */\n"
        '.monaco-workbench [id="status.host"],'
        '.monaco-workbench .activitybar .action-item:has(.codicon-extensions-view-icon),'
        '.monaco-workbench .activitybar .action-item[aria-label="Accounts"],'
        '.monaco-workbench .global-activity .action-item[aria-label="Accounts"]{display:none!important}\n'
    )
    style = css.read_text(encoding="utf-8")
    if local_style not in style:
        css.write_text(style + local_style, encoding="utf-8", newline="\n")
    for key in (js_key, css_key):
        digest = hashlib.sha256((out / key).read_bytes()).digest()
        configuration["checksums"][key] = base64.b64encode(digest).decode().rstrip("=")
    for locale in ("nls.messages.js", "nls.messages.json"):
        messages = out / locale
        original = messages.read_text(encoding="utf-8")
        localized = replace_once(original, '"Editing evolved"', '"VAY, JavaScript, HTML and CSS"')
        messages.write_text(localized, encoding="utf-8", newline="\n")


def limit_extensions(root):
    extensions = root / "extensions"
    if not (root / "out/vs/workbench/workbench.desktop.main.js").is_file() or not (extensions / "javascript/package.json").is_file():
        raise ValueError("Expected the pinned Windows Code OSS staging tree.")
    for directory in extensions.iterdir():
        if directory.is_dir() and directory.name not in LOCAL_EXTENSIONS:
            if directory.is_symlink() or directory.resolve().parent != extensions.resolve():
                raise ValueError(f"Unexpected extension path: {directory}")
            shutil.rmtree(directory)
    keep_languages = {
        "javascript": {"javascript", "jsx-tags"},
        "ms-vscode.js-debug": set(),
        "extension-editing": set(),
        "npm": set(),
    }
    for extension, keep in keep_languages.items():
        manifest = extensions / extension / "package.json"
        package = json.loads(manifest.read_text(encoding="utf-8-sig"))
        contributions = package.get("contributes", {})
        contributions["languages"] = [language for language in contributions.get("languages", []) if language["id"] in keep]
        write_json(manifest, package)
    for extension in ("configuration-editing", "json"):
        manifest = extensions / extension / "package.json"
        package = json.loads(manifest.read_text(encoding="utf-8-sig"))
        language_entries = package["contributes"]["languages"]
        for language in language_entries:
            for key in ("filenames", "extensions", "filenamePatterns", "mimetypes"):
                language.pop(key, None)
            if language["id"] == "jsonc":
                language.update(filenames=["settings.json", "tasks.json", "launch.json", "keybindings.json", "extensions.json"],
                                extensions=[".code-workspace"])
            if language["id"] == "json":
                language.update(filenames=["package.json", "package-lock.json"])
        write_json(manifest, package)


def icon(background, foreground):
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" '
        f'viewBox="0 0 100 100"><rect x="7" y="7" width="86" height="86" rx="22" '
        f'fill="{background}"/><path fill="{foreground}" d="{Y_MARK}"/></svg>\n'
    )


def watermark(foreground):
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" '
        f'viewBox="0 0 100 100"><path fill="{foreground}" d="{Y_MARK}"/></svg>\n'
    )


def brand_host(host):
    root = host / "resources/app"
    product = root / "product.json"
    config = json.loads(product.read_text(encoding="utf-8-sig"))
    config.update(
        nameShort="VAY Studio",
        nameLong="VAY Studio",
        win32DirName="VAY Studio",
        win32NameVersion="VAY Studio",
        win32RegValueName="VAY Studio",
        win32AppUserModelId="JustAWall.VAYStudio",
        win32ShellNameShort="VAY Studio",
    )
    for key in ("updateUrl", "extensionsGallery", "serverDownloadUrlTemplate", "tunnelApplicationConfig"):
        config.pop(key, None)
    config["builtInExtensions"] = []
    config["builtInExtensionsEnabledWithAutoUpdates"] = []
    config["trustedExtensionAuthAccess"] = {}
    # The workbench constructs its default account service even in an offline product.
    # Supply an inert provider record so it can initialize without cloud endpoints.
    agent = {
        "extensionId": "vay-studio.disabled-assistant",
        "chatExtensionId": "vay-studio.disabled-assistant",
        "provider": {
            name: {"id": "vay-studio.local", "name": "VAY Studio"}
            for name in ("default", "enterprise", "google", "apple", "microsoft")
        },
        "providerScopes": [],
        "completionsAdvancedSetting": "vayStudio.unavailable",
    }
    for key in ("entitlementUrl", "tokenEntitlementUrl", "mcpRegistryDataUrl", "managedSettingsUrl",
                "mcpConnectorsUrl", "entitlementSignupLimitedUrl"):
        agent[key] = ""
    config["defaultChatAgent"] = agent
    config["enableTelemetry"] = False
    simplify_workbench(root, config)
    limit_extensions(root)
    write_json(product, config)
    assets = Path(__file__).parent
    win32 = root / "resources/win32"
    for source, target in (
        ("studio.ico", "code.ico"),
        ("studio.ico", "sessions.ico"),
        ("studio-70.png", "code_70x70.png"),
        ("studio-150.png", "code_150x150.png"),
    ):
        if (win32 / target).is_file():
            shutil.copyfile(assets / source, win32 / target)
    manifest = host / "VSCodium.VisualElementsManifest.xml"
    if manifest.is_file():
        document = ElementTree.parse(manifest)
        tile = document.getroot().find("VisualElements")
        if tile is not None:
            tile.set("ShortDisplayName", "VAY Studio")
            tile.set("BackgroundColor", "#212121")
            document.write(manifest, encoding="utf-8", xml_declaration=True)
    out = root / "out"
    for path in out.rglob("*.svg"):
        if path.name in {"code-icon.svg", "vscode-icon.svg", "sessions-icon.svg", "sessions-logo-dark.svg", "sessions-logo-light.svg"}:
            path.write_text(icon("#313131", "#f0f0f0"), encoding="utf-8")
        elif path.name.startswith("letterpress-"):
            shade = "#393939" if "dark" in path.name.lower() or "hclight" in path.name.lower() else "#c4c4c4"
            path.write_text(watermark(shade), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Apply VAY Studio display branding to a Windows Code OSS distribution.")
    parser.add_argument("host", type=Path)
    brand_host(parser.parse_args().host)
