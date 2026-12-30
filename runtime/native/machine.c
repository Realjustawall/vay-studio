#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

enum Kind { VAY_TEXT, VAY_TITLE, VAY_INPUT, VAY_OUTPUT, VAY_ADD, VAY_SET, VAY_CALC };
typedef struct {
    enum Kind kind;
    const char *label;
    int slot, a, b, op;
} Row;
static double values[] = { /*values*/ };
static const Row rows[] = { /*rows*/ };
#define COUNT (sizeof(rows) / sizeof(rows[0]))
static void *controls[COUNT];
static const char *error = "";

static int valid(double x) {
    return x >= -9007199254740991.0 && x <= 9007199254740991.0;
}

static void format_number(char *text, double value) {
    if (isnan(value)) { strcpy(text, "—"); return; }
    for (int digits = 1; digits <= 17; ++digits) {
        snprintf(text, 64, "%.*g", digits, value);
        if (strtod(text, NULL) == value) break;
    }
    if (valid(value) && (long long)value == value)
        snprintf(text, 64, "%lld", (long long)value);
}

static void input_number(int slot, const char *text) {
    char *end;
    double x = strtod(text, &end);
    values[slot] = end != text && !*end && isfinite(x) ? x : NAN;
    error = "";
}

static void execute(const Row *row) {
    double next = row->a;
    error = "";
    if (row->kind == VAY_ADD) {
        if (!valid(values[row->slot])) { error = "Enter a valid number."; return; }
        next += values[row->slot];
    } else if (row->kind == VAY_CALC) {
        double x = values[row->a], y = values[row->b];
        if (!valid(x) || !valid(y)) { error = "Enter two valid numbers."; return; }
        if (row->op == 3 && y == 0) { error = "Cannot divide by zero."; return; }
        switch (row->op) {
            case 0: next = x+y; break;
            case 1: next = x-y; break;
            case 2: next = x*y; break;
            case 3: next = x/y; break;
        }
    }
    if (!valid(next)) { error = "Number exceeds the supported range."; return; }
    values[row->slot] = next == 0 ? 0 : next;
}

static void smoke(void) {
    for (size_t i = 0; i < COUNT; i++) {
        const Row *row = &rows[i];
        if (row->kind < VAY_ADD) continue;
        execute(row);
        char value[64];
        format_number(value, values[row->slot]);
        printf("%zu %s %s\n", i, value, error);
    }
}
