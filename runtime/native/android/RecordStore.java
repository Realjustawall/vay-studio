package xny.mobile;

import android.content.ContentValues;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.text.TextUtils;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class RecordStore {
    private static final int PAGE = 25;
    private static final int ROW_LIMIT = 10000;
    private static final long MONEY_LIMIT = 9000000000000L;
    private static final Pattern FIELD = Pattern.compile("([a-z][a-z0-9-]{0,19}):([tqimbd])([?!]?)");
    private static final class Column {
        final String sql;
        final char type;
        final boolean optional, unique;
        Column(int index, Matcher match) {
            sql = "c" + index;
            type = match.group(2).charAt(0);
            optional = "?".equals(match.group(3));
            unique = "!".equals(match.group(3));
        }
        String definition() {
            String checks;
            switch (type) {
                case 't': checks = "length(" + sql + ") BETWEEN 1 AND 160"; break;
                case 'd': checks = "length(" + sql + ") = 10"; break;
                case 'i': checks = sql + " BETWEEN -2147483648 AND 2147483647"; break;
                case 'q': checks = sql + " BETWEEN 0 AND 2147483647"; break;
                case 'm': checks = sql + " BETWEEN -9000000000000 AND 9000000000000"; break;
                default: checks = sql + " IN (0, 1)";
            }
            return sql + ("td".indexOf(type) >= 0 ? " TEXT" : " INTEGER") +
                (optional ? "" : " NOT NULL") + (unique ? " UNIQUE" : "") + " CHECK (" + checks + ")";
        }
    }
    private static final class Table {
        final String name, schema, selection, filter;
        final int slot;
        final List<Column> columns = new ArrayList<>();
        final int textColumns;
        Table(SQLiteDatabase db, int slot, String schema, boolean create) {
            this.slot = slot;
            this.schema = schema;
            name = "records_" + slot;
            String[] parts = schema.split(",", -1);
            if (parts.length > 8) throw new IllegalArgumentException("Invalid table schema.");
            HashSet<String> names = new HashSet<>();
            List<String> definitions = new ArrayList<>();
            List<String> terms = new ArrayList<>();
            StringBuilder select = new StringBuilder("id, revision");
            for (int i = 0; i < parts.length; i++) {
                Matcher match = FIELD.matcher(parts[i]);
                if (!match.matches() || !names.add(match.group(1))) throw new IllegalArgumentException("Invalid table schema.");
                Column column = new Column(i, match);
                columns.add(column);
                definitions.add(column.definition());
                select.append(", ").append(column.sql);
                if (column.type == 't') terms.add("instr(lower(" + column.sql + "), lower(?)) > 0");
            }
            selection = select.toString();
            filter = terms.isEmpty() ? " WHERE 0" : " WHERE " + TextUtils.join(" OR ", terms);
            textColumns = terms.size();
            if (create) {
                db.execSQL("CREATE TABLE IF NOT EXISTS " + name +
                    " (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, revision INTEGER NOT NULL CHECK (revision BETWEEN 0 AND 2147483647), " +
                    TextUtils.join(", ", definitions) + ")");
                for (Column column : columns) if (!column.unique) {
                    db.execSQL("CREATE INDEX IF NOT EXISTS " + name + "_" + column.sql +
                        " ON " + name + " (" + column.sql + ", seq)");
                }
            }
        }
        JSONObject row(Cursor cursor) throws Exception {
            JSONArray values = new JSONArray();
            for (int i = 0; i < columns.size(); i++) {
                int cell = i + 2;
                char type = columns.get(i).type;
                if (cursor.isNull(cell)) values.put(JSONObject.NULL);
                else if (type == 'b') values.put(cursor.getInt(cell) != 0);
                else if (type == 'd' || type == 't') values.put(cursor.getString(cell));
                else values.put(cursor.getLong(cell));
            }
            return new JSONObject().put("id", cursor.getString(0)).put("revision", cursor.getInt(1)).put("values", values);
        }
    }
    private final Map<Integer, Table> tables = new LinkedHashMap<>();
    RecordStore(SQLiteDatabase db, JSONArray declarations) throws Exception {
        if (declarations == null || declarations.length() == 0) return;
        if (declarations.length() > 32) throw new IllegalArgumentException("Invalid record manifest.");
        db.execSQL("CREATE TABLE IF NOT EXISTS record_schemas (slot INTEGER PRIMARY KEY, schema TEXT NOT NULL)");
        for (int i = 0; i < declarations.length(); i++) {
            JSONObject declaration = declarations.getJSONObject(i);
            int slot = (int) number(declaration, "slot", 0, 31);
            String schema = declaration.getString("schema");
            if (tables.containsKey(slot)) throw new IllegalArgumentException("Duplicate record table.");
            String existing = null;
            try (Cursor cursor = db.rawQuery("SELECT schema FROM record_schemas WHERE slot = ?", new String[] {Integer.toString(slot)})) {
                if (cursor.moveToFirst()) existing = cursor.getString(0);
            }
            if (existing != null && !existing.equals(schema)) {
                if (!schema.startsWith(existing + ",")) { tables.put(slot, null); continue; }
                Table expanded = new Table(db, slot, schema, false);
                int oldCount = existing.split(",", -1).length;
                List<Column> added = expanded.columns.subList(oldCount, expanded.columns.size());
                boolean safe = true;
                for (Column column : added) if (!column.optional) { safe = false; break; }
                if (!safe) { tables.put(slot, null); continue; }
                for (Column column : added) db.execSQL("ALTER TABLE " + expanded.name + " ADD COLUMN " + column.definition());
                db.execSQL("UPDATE record_schemas SET schema = ? WHERE slot = ?", new Object[] {schema, slot});
            }
            Table table = new Table(db, slot, schema, true);
            if (existing == null) db.execSQL("INSERT INTO record_schemas(slot, schema) VALUES (?, ?)", new Object[] {slot, schema});
            tables.put(slot, table);
        }
    }

    private static long number(JSONObject request, String key, long min, long max) throws Exception {
        return integer(request.get(key), min, max);
    }
    private static long integer(Object value, long min, long max) {
        if (!(value instanceof Long) && !(value instanceof Integer)) throw new IllegalArgumentException("Expected integer.");
        long number = ((Number) value).longValue();
        if (number < min || number > max) throw new IllegalArgumentException("Integer outside bounds.");
        return number;
    }
    private static String text(Object value, int min, int max) {
        if (!(value instanceof String)) throw new IllegalArgumentException("Expected text.");
        String text = (String) value;
        if (text.indexOf(0) >= 0 || text.length() < min || text.length() > max) throw new IllegalArgumentException("Invalid text.");
        for (int i = 0; i < text.length(); i++) {
            char character = text.charAt(i);
            if (Character.isHighSurrogate(character)) {
                if (++i == text.length() || !Character.isLowSurrogate(text.charAt(i))) throw new IllegalArgumentException("Invalid Unicode.");
            } else if (Character.isLowSurrogate(character)) throw new IllegalArgumentException("Invalid Unicode.");
        }
        return text;
    }
    private static String date(Object value) {
        String text = text(value, 10, 10);
        if (!text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new IllegalArgumentException("Invalid date.");
        int year = Integer.parseInt(text.substring(0, 4));
        int month = Integer.parseInt(text.substring(5, 7));
        int day = Integer.parseInt(text.substring(8, 10));
        int[] days = {31, (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
        if (year == 0 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) throw new IllegalArgumentException("Invalid date.");
        return text;
    }
    private static String bind(ContentValues values, Column column, Object value) {
        if (value == JSONObject.NULL && column.optional) { values.putNull(column.sql); return null; }
        switch (column.type) {
            case 't': values.put(column.sql, text(value, 1, 160)); break;
            case 'd': values.put(column.sql, date(value)); break;
            case 'i': values.put(column.sql, integer(value, Integer.MIN_VALUE, Integer.MAX_VALUE)); break;
            case 'q': values.put(column.sql, integer(value, 0, Integer.MAX_VALUE)); break;
            case 'm': values.put(column.sql, integer(value, -MONEY_LIMIT, MONEY_LIMIT)); break;
            default:
                if (!(value instanceof Boolean)) throw new IllegalArgumentException("Expected boolean.");
                values.put(column.sql, (Boolean) value ? 1 : 0);
        }
        return values.getAsString(column.sql);
    }
    private static boolean current(SQLiteDatabase db, Table table) {
        try (Cursor cursor = db.rawQuery("SELECT schema FROM record_schemas WHERE slot = ?", new String[] {Integer.toString(table.slot)})) {
            return cursor.moveToFirst() && table.schema.equals(cursor.getString(0));
        }
    }
    private static int count(SQLiteDatabase db, Table table, String filter, String[] params) {
        try (Cursor cursor = db.rawQuery("SELECT COUNT(*) FROM " + table.name + filter, params)) {
            cursor.moveToFirst();
            return cursor.getInt(0);
        }
    }
    private static JSONObject state(String value) throws Exception {
        return new JSONObject().put("state", value);
    }
    private JSONObject page(SQLiteDatabase db, Table table, JSONObject request) throws Exception {
        int page = (int) number(request, "page", 0, ROW_LIMIT / PAGE - 1);
        int sort = (int) number(request, "sort", -1, table.columns.size() - 1);
        Object direction = request.get("descending");
        if (!(direction instanceof Boolean)) throw new IllegalArgumentException("Expected direction.");
        String search = text(request.get("search"), 0, 100);
        String filter = search.isEmpty() ? "" : table.filter;
        List<String> params = new ArrayList<>();
        if (!search.isEmpty()) for (int i = 0; i < table.textColumns; i++) params.add(search);
        String order = sort < 0 ? "seq DESC" : table.columns.get(sort).sql + ((Boolean) direction ? " DESC" : " ASC") + ", seq DESC";
        db.beginTransactionNonExclusive();
        try {
            if (!current(db, table)) return state("schema-changed");
            int total = count(db, table, filter, params.toArray(new String[0]));
            params.add(Integer.toString(PAGE));
            params.add(Integer.toString(page * PAGE));
            JSONArray rows = new JSONArray();
            try (Cursor cursor = db.rawQuery("SELECT " + table.selection + " FROM " + table.name + filter +
                    " ORDER BY " + order + " LIMIT ? OFFSET ?", params.toArray(new String[0]))) {
                while (cursor.moveToNext()) rows.put(table.row(cursor));
            }
            db.setTransactionSuccessful();
            return new JSONObject().put("total", total).put("rows", rows);
        } finally { db.endTransaction(); }
    }
    JSONObject request(SQLiteDatabase db, JSONObject request) throws Exception {
        int slot = (int) number(request, "slot", 0, 31);
        if (!tables.containsKey(slot)) throw new IllegalArgumentException("Unknown table.");
        Table table = tables.get(slot);
        if (table == null) return state("schema-changed");
        String action = request.getString("action");
        if ("list".equals(action)) return page(db, table, request);
        if ("below".equals(action)) {
            Column column = table.columns.get((int) number(request, "column", 0, table.columns.size() - 1));
            if ("qim".indexOf(column.type) < 0) throw new IllegalArgumentException("Expected numeric column.");
            String boundary = Long.toString(number(request, "limit", -32768, 32767));
            if (!current(db, table)) return state("schema-changed");
            return new JSONObject().put("total", count(db, table, " WHERE " + column.sql + " <= ?", new String[] {boundary}));
        }
        boolean create = "create".equals(action);
        boolean delete = "delete".equals(action);
        if (!create && !delete && !"update".equals(action)) throw new IllegalArgumentException("Unknown operation.");
        String id = text(request.get("id"), 32, 32);
        if (!id.matches("[a-f0-9]{32}")) throw new IllegalArgumentException("Invalid record ID.");
        long revision = create ? 0 : number(request, "revision", 0, Integer.MAX_VALUE - 1);
        String[] identity = new String[] {id, Long.toString(revision)};
        db.beginTransaction();
        try {
            if (!current(db, table)) return state("schema-changed");
            JSONObject result;
            if (delete) result = state(db.delete(table.name, "id = ? AND revision = ?", identity) == 1 ? "saved" : "conflict");
            else result = write(db, table, request, create, id, revision, identity);
            db.setTransactionSuccessful();
            return result;
        } finally { db.endTransaction(); }
    }
    private JSONObject write(SQLiteDatabase db, Table table, JSONObject request,
            boolean create, String id, long revision, String[] identity) throws Exception {
        JSONArray input = request.getJSONArray("values");
        if (input.length() != table.columns.size()) throw new IllegalArgumentException("Wrong number of values.");
        ContentValues values = new ContentValues();
        String[] bound = new String[input.length()];
        for (int i = 0; i < input.length(); i++) bound[i] = bind(values, table.columns.get(i), input.get(i));
        try (Cursor current = db.rawQuery("SELECT " + table.selection + " FROM " + table.name + " WHERE id = ?", new String[] {id})) {
            boolean exists = current.moveToFirst();
            if (!create && (!exists || current.getLong(1) != revision)) return state("conflict");
            if (create && exists) return state(current.getLong(1) == 0 &&
                table.row(current).getJSONArray("values").toString().equals(input.toString()) ? "saved" : "conflict");
        }
        if (create && count(db, table, "", new String[0]) >= ROW_LIMIT) return state("full");
        for (int i = 0; i < bound.length; i++) {
            Column column = table.columns.get(i);
            if (column.unique && bound[i] != null) {
                try (Cursor match = db.rawQuery("SELECT id FROM " + table.name + " WHERE " + column.sql +
                        " = ? AND id <> ?", new String[] {bound[i], id})) {
                    if (match.moveToFirst()) return state("duplicate").put("field", i);
                }
            }
        }
        if (create) {
            values.put("id", id);
            values.put("revision", 0);
            db.insertOrThrow(table.name, null, values);
        } else {
            values.put("revision", revision + 1);
            if (db.update(table.name, values, "id = ? AND revision = ?", identity) != 1) return state("conflict");
        }
        return state("saved");
    }
}

