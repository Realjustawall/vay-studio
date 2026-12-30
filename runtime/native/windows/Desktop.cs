using System;
using System.Drawing;
using System.Globalization;
using System.Windows.Forms;

sealed class Desktop : Form {
#if STATE
    readonly double[] values = new double[/*slots*/];
#endif
    readonly FlowLayoutPanel rows = new FlowLayoutPanel {
        Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false,
        AutoScroll = true, Padding = new Padding(18)
    };
#if STATE
    readonly Label error = new Label { AutoSize = true, ForeColor = Color.Firebrick };
#endif
#if ACTIONS
    FlowLayoutPanel actions;
#endif
#if STATE
    event Action<int> Changed = delegate {};
    static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

#endif
    Desktop() {
        Text = "VAY";
        Font = new Font("Segoe UI", 11);
        ClientSize = new Size(480, 360);
        MinimumSize = new Size(400, 260);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        Controls.Add(rows);
        rows.SuspendLayout();
        /*program*/
#if STATE
        rows.Controls.Add(error);
#endif
        rows.ResumeLayout();
    }

    Label TextRow(string text, bool heading) {
#if ACTIONS
        actions = null;
#endif
        var label = new Label { Text = text, AutoSize = true, UseMnemonic = false,
            MaximumSize = new Size(330, 0), Margin = new Padding(4, 6, 4, 6) };
        if (heading) {
            label.Font = new Font(Font.FontFamily, 18, FontStyle.Bold);
            if (Text == "VAY") Text = text;
        }
        rows.Controls.Add(label);
        return label;
    }

#if STATE
    void Output(int index, string name) {
        var label = TextRow(Format(values[index]), false);
        label.AccessibleName = name;
        Changed += i => { if (i == index) label.Text = Format(values[i]); };
    }

    static string Format(double value) {
        return double.IsNaN(value) ? "—" : value.ToString("R", Culture);
    }

#endif
#if INPUT
    void Input(int index, string name) {
        TextRow(name, false);
        var input = new TextBox { Width = 280, AccessibleName = name, Text = Format(values[index]) };
        bool syncing = false;
        input.TextChanged += delegate {
            if (syncing) return;
            double number;
            values[index] = double.TryParse(input.Text, NumberStyles.Float, Culture, out number)
                && !double.IsInfinity(number) ? number : double.NaN;
            error.Text = "";
            Changed(index);
        };
        Changed += i => {
            if (index != i || input.Focused) return;
            syncing = true;
            input.Text = Format(values[i]);
            syncing = false;
        };
        rows.Controls.Add(input);
    }

#endif
#if ACTIONS
    void ButtonFor(string name, Action run) {
        if (actions == null) {
            actions = new FlowLayoutPanel { AutoSize = true, MaximumSize = new Size(335, 0) };
            rows.Controls.Add(actions);
        }
        var button = new Button { Text = name, AutoSize = true, UseMnemonic = false };
        button.Click += delegate { run(); };
        actions.Controls.Add(button);
    }

    static bool Valid(double n) { return Math.Abs(n) <= 9007199254740991d; }

    void Set(int index, double value) {
        if (!Valid(value)) {
            error.Text = double.IsNaN(value) ? "Enter a valid number." : "Number exceeds the supported range.";
            return;
        }
        error.Text = "";
        values[index] = value == 0 ? 0 : value;
        Changed(index);
    }

#endif
#if MATH
    void Calculate(int a, int b, int target, int op) {
        double x = values[a], y = values[b];
        if (!Valid(x) || !Valid(y)) { error.Text = "Enter two valid numbers."; return; }
        if (op == 3 && y == 0) { error.Text = "Cannot divide by zero."; return; }
        Set(target, op == 0 ? x+y : op == 1 ? x-y : op == 2 ? x*y : x/y);
    }

#endif
    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        using (var app = new Desktop()) {
            if (Array.IndexOf(args, "--smoke") >= 0) { app.CreateControl(); return; }
            Application.Run(app);
        }
    }
}
