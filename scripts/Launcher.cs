using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static void Main(string[] arguments)
    {
        string directory = AppDomain.CurrentDomain.BaseDirectory;
        try
        {
            string host = Path.Combine(directory, "VSCodium.exe");
            string node = Path.Combine(directory, "toolchain", "node.exe");
            if (!File.Exists(host) || !File.Exists(node))
                throw new FileNotFoundException("Extract the entire VAY Studio archive before launching.");

            string user = Path.Combine(directory, "data", "user-data", "User");
            string settings = Path.Combine(user, "settings.json");
            Directory.CreateDirectory(user);
            if (!File.Exists(settings))
                File.Copy(Path.Combine(directory, "studio-defaults.json"), settings);
            string keybindings = Path.Combine(user, "keybindings.json");
            if (!File.Exists(keybindings))
                File.WriteAllText(keybindings, "[{\"key\":\"ctrl+shift+x\",\"command\":\"-workbench.view.extensions\"}]");

            var start = new ProcessStartInfo(host);
            start.UseShellExecute = false;
            start.WorkingDirectory = directory;
            start.EnvironmentVariables["PATH"] = Path.GetDirectoryName(node) + ";" + Environment.GetEnvironmentVariable("PATH");
            start.EnvironmentVariables["VSCODE_CLI"] = "";
            start.EnvironmentVariables["VAY_STUDIO_DESKTOP"] = "1";
            string zig = Path.Combine(directory, "toolchain", "zig", "zig.exe");
            if (File.Exists(zig)) start.EnvironmentVariables["VAY_LINUX_ZIG"] = zig;
            foreach (string key in Environment.GetEnvironmentVariables().Keys)
                if (key.StartsWith("VSCODE_GALLERY_", StringComparison.OrdinalIgnoreCase))
                    start.EnvironmentVariables.Remove(key);
            start.Arguments = "--locale=en ";
            if (arguments.Length == 0)
                arguments = new[] { Path.Combine(directory, "examples") };
            foreach (string argument in arguments)
                start.Arguments += Quote(argument) + " ";
            Process.Start(start);
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "VAY Studio", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private static string Quote(string argument)
    {
        var result = new StringBuilder("\"");
        int slashes = 0;
        foreach (char character in argument)
        {
            if (character == '\\')
            {
                slashes++;
                continue;
            }
            result.Append('\\', character == '"' ? slashes * 2 + 1 : slashes);
            slashes = 0;
            result.Append(character);
        }
        result.Append('\\', slashes * 2);
        return result.Append('"').ToString();
    }
}
