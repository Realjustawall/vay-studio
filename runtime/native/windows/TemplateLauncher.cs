using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

internal static class TemplateLauncher {
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool CreateHardLink(string link, string source, IntPtr reserved);

    private sealed class Entry {
        public readonly string Id;
        public readonly string Name;
        public readonly string Category;
        public Entry(string id, string name, string category) { Id = id; Name = name; Category = category; }
        public override string ToString() { return Name + "   ·   " + Category; }
    }

    private static List<Entry> ReadEntries(string root) {
        var entries = new List<Entry>();
        foreach (var line in File.ReadAllLines(Path.Combine(root, "templates.tsv"), Encoding.UTF8)) {
            var fields = line.Split('\t');
            if (fields.Length != 3 || !Regex.IsMatch(fields[0], @"\A[a-z0-9][a-z0-9-]{0,47}\z")) {
                throw new InvalidDataException("A template entry is invalid.");
            }
            entries.Add(new Entry(fields[0], fields[1], fields[2]));
        }
        if (entries.Count == 0 || entries.Select(entry => entry.Id).Distinct().Count() != entries.Count) {
            throw new InvalidDataException("The template index is empty or contains duplicate entries.");
        }
        return entries;
    }

    private static void Materialize(string original, string target) {
        if (File.Exists(target) || CreateHardLink(target, original, IntPtr.Zero)) return;
        var staging = target + "." + Guid.NewGuid().ToString("N") + ".part";
        try {
            File.Copy(original, staging);
            try { File.Move(staging, target); }
            catch (IOException) { if (!File.Exists(target)) throw; }
        } finally { if (File.Exists(staging)) File.Delete(staging); }
    }

    private static int Launch(string root, Entry entry, bool smoke) {
        var folder = Path.Combine(root, "Apps", entry.Id);
        if (!File.Exists(Path.Combine(folder, "manifest.json")) || !File.Exists(Path.Combine(folder, "index.html"))) {
            throw new FileNotFoundException("The selected application files are missing.");
        }
        foreach (var file in new[] {"host.exe", "server.mjs", "VAY.exe", "NODE-LICENSE.txt"}) {
            Materialize(Path.Combine(root, "Runtime", file), Path.Combine(folder, file));
        }
        var start = new ProcessStartInfo(Path.Combine(folder, "VAY.exe"), smoke ? "--smoke" : "") {
            WorkingDirectory = folder,
            UseShellExecute = false,
            CreateNoWindow = smoke
        };
        using (var app = Process.Start(start)) {
            if (!smoke) return 0;
            if (app.WaitForExit(22000)) return app.ExitCode;
            app.Kill();
            return 2;
        }
    }

    [STAThread]
    public static int Main(string[] args) {
        var root = AppDomain.CurrentDomain.BaseDirectory;
        try {
            var entries = ReadEntries(root);
            if (args.Length != 0) {
                if (args.Length != 2 || args[0] != "--smoke") return 2;
                var entry = entries.Find(item => item.Id == args[1]);
                return entry == null ? 2 : Launch(root, entry, true);
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var form = new Form()) {
                form.Text = "VAY Design Library";
                form.StartPosition = FormStartPosition.CenterScreen;
                form.ClientSize = new Size(610, 505);
                form.MinimumSize = new Size(455, 385);
                form.Font = new Font("Segoe UI", 10);
                form.BackColor = Color.FromArgb(235, 241, 234);
                var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(18), RowCount = 4, ColumnCount = 1 };
                layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
                layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
                layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
                layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
                var heading = new Label { Text = "Open a VAY template", AutoSize = true, Font = new Font("Segoe UI", 17, FontStyle.Bold),
                    ForeColor = Color.FromArgb(21, 54, 41), Margin = new Padding(3, 3, 3, 12) };
                var query = new TextBox { AccessibleName = "Search templates", Dock = DockStyle.Top, Margin = new Padding(3, 3, 3, 9) };
                var list = new ListBox { AccessibleName = "Templates", Dock = DockStyle.Fill, IntegralHeight = false };
                var open = new Button { Text = "Open template", Anchor = AnchorStyles.Right, AutoSize = true, MinimumSize = new Size(134, 42) };
                Action refresh = () => {
                    var needle = query.Text.Trim();
                    list.BeginUpdate();
                    list.Items.Clear();
                    foreach (var item in entries.Where(item => item.ToString().IndexOf(needle, StringComparison.OrdinalIgnoreCase) >= 0)) list.Items.Add(item);
                    if (list.Items.Count > 0) list.SelectedIndex = 0;
                    list.EndUpdate();
                    open.Enabled = list.Items.Count > 0;
                };
                Action select = () => {
                    var entry = list.SelectedItem as Entry;
                    if (entry == null) return;
                    try { Launch(root, entry, false); }
                    catch (Exception error) { MessageBox.Show(form, error.Message, "VAY Design Library", MessageBoxButtons.OK, MessageBoxIcon.Error); }
                };
                query.TextChanged += (sender, eventArgs) => refresh();
                list.DoubleClick += (sender, eventArgs) => select();
                open.Click += (sender, eventArgs) => select();
                form.AcceptButton = open;
                layout.Controls.Add(heading);
                layout.Controls.Add(query);
                layout.Controls.Add(list);
                layout.Controls.Add(open);
                form.Controls.Add(layout);
                refresh();
                Application.Run(form);
            }
            return 0;
        } catch (Exception error) {
            if (args.Length == 0) MessageBox.Show(error.Message, "VAY Design Library", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 2;
        }
    }
}
