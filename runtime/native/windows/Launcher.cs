using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("VAY Application")]
[assembly: AssemblyDescription("VAY local application launcher")]
[assembly: AssemblyVersion("0.4.0.0")]
[assembly: AssemblyFileVersion("0.4.0.0")]

internal static class Launcher {
    private static string Quote(string value) {
        return "\"" + value.Replace("\"", "\\\"") + "\"";
    }
    private static string EdgePath() {
        string[] roots = {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        };
        foreach (string root in roots) {
            string path = Path.Combine(root, "Microsoft", "Edge", "Application", "msedge.exe");
            if (File.Exists(path)) return path;
        }
        throw new FileNotFoundException("Microsoft Edge is required to display this application.");
    }
    [STAThread]
    public static int Main(string[] args) {
        bool smoke = args.Length == 1 && args[0] == "--smoke";
        Process server = null;
        try {
            var dir = AppDomain.CurrentDomain.BaseDirectory;
            var start = new ProcessStartInfo(Path.Combine(dir, "host.exe"), Quote(Path.Combine(dir, "server.mjs")));
            start.WorkingDirectory = dir;
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            start.RedirectStandardOutput = true;
            start.EnvironmentVariables["XNY_LAUNCHER_PID"] = Process.GetCurrentProcess().Id.ToString();
            server = Process.Start(start);
            var pending = server.StandardOutput.ReadLineAsync();
            if (!pending.Wait(15000)) throw new TimeoutException("The local application service did not start.");
            Uri url;
            if (!Uri.TryCreate(pending.Result, UriKind.Absolute, out url) || url.Scheme != "http" || url.Host != "127.0.0.1") {
                throw new InvalidOperationException("The local application service could not open its database.");
            }
            if (smoke) {
                using (var client = new WebClient()) {
                    if (!client.DownloadString(url).Contains("id=\"root\"")) return 3;
                    client.Headers[HttpRequestHeader.ContentType] = "application/json";
                    client.Headers["Origin"] = url.GetLeftPart(UriPartial.Authority);
                    client.UploadData(new Uri(url, "db"), "POST", Encoding.UTF8.GetBytes("{\"method\":\"snapshot\"}"));
                    return 0;
                }
            }
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "XNY", "Sessions", Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(profile);
            try {
                var app = new ProcessStartInfo(EdgePath(),
                    "--user-data-dir=" + Quote(profile) + " --no-first-run --disable-background-networking --app=" + Quote(url.AbsoluteUri));
                app.UseShellExecute = false;
                using (var browser = Process.Start(app)) {
                    browser.WaitForExit();
                    return browser.ExitCode;
                }
            } finally {
                for (int attempt = 0; attempt < 3; attempt++) {
                    try { Directory.Delete(profile, true); break; }
                    catch (IOException) { Thread.Sleep(150); }
                    catch (UnauthorizedAccessException) { break; }
                }
            }
        } catch (Exception error) {
            if (!smoke) MessageBox.Show(error.Message, "VAY application", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 2;
        } finally {
            if (server != null) {
                try { if (!server.HasExited) { server.Kill(); server.WaitForExit(3000); } } catch (InvalidOperationException) {}
                server.Dispose();
            }
        }
    }
}

