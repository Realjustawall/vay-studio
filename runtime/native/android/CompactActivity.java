package xny.mobile;

import android.app.Activity;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.widget.*;
import java.util.ArrayList;

public final class MainActivity extends Activity {
    private final double[] values = { /*values*/ };
    private final ArrayList<TextView> fields = new ArrayList<>();
    private LinearLayout layout;
    private TextView error;
    private boolean updating;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) {
            double[] saved = state.getDoubleArray("values");
            if (saved != null && saved.length == values.length)
                System.arraycopy(saved, 0, values, 0, saved.length);
        }
        ScrollView scroll = new ScrollView(this);
        layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(20 * getResources().getDisplayMetrics().density);
        layout.setPadding(padding, padding, padding, padding);
        scroll.addView(layout);
        error = new TextView(this);
        /*program*/
        layout.addView(error);
        setContentView(scroll);
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putDoubleArray("values", values);
    }

    private static String format(double x) {
        if (Double.isNaN(x)) return "—";
        return x == (long)x ? Long.toString((long)x) : Double.toString(x);
    }

    private void refresh(int slot, TextView sender) {
        updating = true;
        String text = format(values[slot]);
        for (TextView field : fields)
            if (field != sender && (Integer)field.getTag() == slot) field.setText(text);
        updating = false;
        error.setText("");
    }

    private static boolean valid(double n) { return Math.abs(n) <= 9007199254740991d; }

    private void action(String kind, int slot, int a, int b, int op) {
        double next = a;
        if ("ADD".equals(kind)) {
            if (!valid(values[slot])) { error.setText("Enter a valid number."); return; }
            next += values[slot];
        } else if ("CALC".equals(kind)) {
            double x = values[a], y = values[b];
            if (!valid(x) || !valid(y)) { error.setText("Enter two valid numbers."); return; }
            if (op == 3 && y == 0) { error.setText("Cannot divide by zero."); return; }
            next = op == 0 ? x+y : op == 1 ? x-y : op == 2 ? x*y : x/y;
        }
        if (!valid(next)) { error.setText("Number exceeds the supported range."); return; }
        values[slot] = next == 0 ? 0 : next;
        refresh(slot, null);
    }

    private void row(String kind, String label, int slot, int a, int b, int op) {
        if ("INPUT".equals(kind)) {
            final EditText field = new EditText(this);
            field.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_SIGNED |
                               InputType.TYPE_NUMBER_FLAG_DECIMAL);
            field.setHint(label);
            field.setContentDescription(label);
            field.setTag(slot);
            field.setText(format(values[slot]));
            field.addTextChangedListener(new TextWatcher() {
                public void beforeTextChanged(CharSequence s,int start,int count,int after) {}
                public void onTextChanged(CharSequence s,int start,int before,int count) {}
                public void afterTextChanged(Editable s) {
                    if (updating) return;
                    try { values[slot] = Double.parseDouble(s.toString()); }
                    catch (NumberFormatException e) { values[slot] = Double.NaN; }
                    refresh(slot, field);
                }
            });
            fields.add(field);
            layout.addView(field);
        } else if ("ADD".equals(kind) || "SET".equals(kind) || "CALC".equals(kind)) {
            Button button = new Button(this);
            button.setText(label);
            button.setOnClickListener(v -> action(kind, slot, a, b, op));
            layout.addView(button);
        } else {
            TextView view = new TextView(this);
            view.setTextSize("TITLE".equals(kind) ? 26 : 18);
            if ("OUTPUT".equals(kind)) {
                view.setTag(slot);
                view.setText(format(values[slot]));
                fields.add(view);
            } else view.setText(label);
            layout.addView(view);
        }
    }
}
