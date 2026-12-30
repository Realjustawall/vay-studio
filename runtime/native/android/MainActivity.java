package xny.mobile;

import android.app.Activity;
import android.content.ContentValues;
import android.content.ClipData;
import java.util.ArrayList;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.util.TypedValue;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.security.MessageDigest;

public final class MainActivity extends Activity {
    private static final int OPEN_CSV = 1704;
    private WebView view;
    private FolderPicker folders;
    private AudioFocus audioFocus;
    private ValueCallback<Uri[]> pendingFile;
    private static final String APP_ORIGIN = "https://xny.invalid/";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            JSONObject manifest = new JSONObject(asset("manifest.json"));
            Bridge bridge = new Bridge(this, manifest);
            final boolean audioDeck = manifest.optBoolean("audioDeck");
            view = new WebView(this);
            FrameLayout layout = new FrameLayout(this);
            int surface = audioDeck ? Color.rgb(44, 28, 24) : Color.rgb(17, 26, 34);
            layout.setBackgroundColor(surface);
            if (audioDeck) view.setBackgroundColor(surface);
            layout.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            layout.setOnApplyWindowInsetsListener((window, insets) -> {
                window.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                return insets;
            });
            setContentView(layout);
            WebSettings policy = view.getSettings();
            policy.setJavaScriptEnabled(true);
            policy.setDomStorageEnabled(audioDeck || manifest.optBoolean("mediaLocal"));
            policy.setAllowFileAccess(false);
            policy.setAllowContentAccess(audioDeck);
            policy.setBlockNetworkLoads(true);
            policy.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            view.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
                    return true;
                }
                @Override public boolean shouldOverrideUrlLoading(WebView web, String url) { return true; }
            });
            final boolean mediaLocal = manifest.optBoolean("mediaLocal");
            if (manifest.optBoolean("filePicker")) {
                view.setWebChromeClient(new WebChromeClient() {
                    @Override public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> callback,
                            FileChooserParams params) {
                        if (pendingFile != null) pendingFile.onReceiveValue(null);
                        boolean multiple = (audioDeck || mediaLocal) && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                        if ((!multiple && params.getMode() != FileChooserParams.MODE_OPEN) || params.isCaptureEnabled()) {
                            callback.onReceiveValue(null);
                            return true;
                        }
                        pendingFile = callback;
                        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        picker.addCategory(Intent.CATEGORY_OPENABLE);
                        picker.setType(audioDeck ? "audio/*" : "*/*");
                        picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
                        picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try { startActivityForResult(picker, OPEN_CSV); }
                        catch (android.content.ActivityNotFoundException failure) {
                            pendingFile = null;
                            callback.onReceiveValue(null);
                        }
                        return true;
                    }
                });
            }
            if (manifest.optBoolean("folderPicker")) {
                folders = new FolderPicker(this);
                view.addJavascriptInterface(folders, "XnyFolders");
            }
            view.addJavascriptInterface(bridge, "XnyNative");
            if (audioDeck) {
                audioFocus = new AudioFocus();
                view.addJavascriptInterface(audioFocus, "XnyAudio");
            }
            view.loadDataWithBaseURL(APP_ORIGIN, asset("index.html"), "text/html", "UTF-8", APP_ORIGIN);
        } catch (Exception error) {
            TextView message = new TextView(this);
            message.setText("This application could not open its local database.");
            message.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
            message.setGravity(Gravity.CENTER);
            setContentView(message);
        }
    }
    private String asset(String name) throws Exception {
        try (InputStream input = getAssets().open(name); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return new String(output.toByteArray(), StandardCharsets.UTF_8);
        }
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FolderPicker.REQUEST && folders != null) {
            folders.activityResult(resultCode, data);
            return;
        }
        if (requestCode != OPEN_CSV || pendingFile == null) return;
        ValueCallback<Uri[]> callback = pendingFile;
        pendingFile = null;
        ArrayList<Uri> chosen = new ArrayList<>();
        if (resultCode == RESULT_OK && data != null) {
            ClipData items = data.getClipData();
            if (items == null) {
                Uri uri = data.getData();
                if (uri != null && "content".equals(uri.getScheme())) chosen.add(uri);
            } else {
                for (int i = 0; i < Math.min(items.getItemCount(), 100); i++) {
                    Uri uri = items.getItemAt(i).getUri();
                    if (uri != null && "content".equals(uri.getScheme())) chosen.add(uri);
                }
            }
        }
        callback.onReceiveValue(chosen.isEmpty() ? null : chosen.toArray(new Uri[0]));
    }
    private void pauseDeck() {
        if (view != null) view.evaluateJavascript(
            "window.dispatchEvent(new Event('xty:pause-audio'))", null);
    }
    @Override protected void onStop() {
        if (audioFocus != null) {
            pauseDeck();
            audioFocus.releaseFocus();
        }
        super.onStop();
    }
    @Override public void onBackPressed() {
        if (audioFocus == null || view == null) {
            super.onBackPressed();
            return;
        }
        view.evaluateJavascript("(function(){var d=document.querySelector('dialog[open]');" +
            "if(!d)return false;d.close();return true;})()", handled -> {
                if (!"true".equals(handled)) super.onBackPressed();
            });
    }
    public final class AudioFocus implements AudioManager.OnAudioFocusChangeListener {
        private final AudioManager manager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        private AudioFocusRequest request;
        private boolean held;

        @JavascriptInterface public synchronized boolean requestFocus() {
            if (held) return true;
            if (manager == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (request == null) request = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    .setOnAudioFocusChangeListener(this, new Handler(Looper.getMainLooper()))
                    .setWillPauseWhenDucked(true).build();
                held = manager.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            } else {
                held = manager.requestAudioFocus(this, AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            return held;
        }
        @JavascriptInterface public synchronized void releaseFocus() {
            if (!held) return;
            held = false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) manager.abandonAudioFocusRequest(request);
            else manager.abandonAudioFocus(this);
        }
        @Override public void onAudioFocusChange(int change) {
            if (change < 0) runOnUiThread(() -> pauseDeck());
        }
    }
    @Override public void onDestroy() {
        if (audioFocus != null) {
            audioFocus.releaseFocus();
            if (view != null) view.removeJavascriptInterface("XnyAudio");
            audioFocus = null;
        }
        if (folders != null) {
            folders.close();
            if (view != null) view.removeJavascriptInterface("XnyFolders");
            folders = null;
        }
        if (pendingFile != null) {
            pendingFile.onReceiveValue(null);
            pendingFile = null;
        }
        if (view != null) {
            view.removeJavascriptInterface("XnyNative");
            ((ViewGroup) view.getParent()).removeView(view);
            view.destroy();
            view = null;
        }
        super.onDestroy();
    }
    private static final class Store extends SQLiteOpenHelper {
        Store(Context context) { super(context, "xny.sqlite", null, 3); }
        @Override public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE cells (key TEXT PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision >= 0))");
            createReceipts(db);
            createHistory(db);
        }
        private void createReceipts(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE receipts (sequence INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, key TEXT NOT NULL, expected INTEGER NOT NULL, value TEXT NOT NULL)");
        }
        private void createHistory(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE savings_history (sequence INTEGER PRIMARY KEY, key TEXT NOT NULL, before_cents INTEGER NOT NULL, after_cents INTEGER NOT NULL, created_ms INTEGER NOT NULL)");
            db.execSQL("CREATE INDEX savings_history_key ON savings_history(key, sequence)");
        }
        @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            if (newVersion != 3 || oldVersion < 1 || oldVersion > 2) throw new IllegalStateException("Unsupported database migration.");
            if (oldVersion == 1) createReceipts(db);
            createHistory(db);
        }
    }
    public static final class Bridge {
        private final Store store;
        private final RecordStore records;
        private final Map<String, String> slots = new LinkedHashMap<>();
        Bridge(Context context, JSONObject manifest) throws Exception {
            if (manifest.getInt("version") != 1) throw new IllegalArgumentException("Invalid manifest.");
            store = new Store(context.getApplicationContext());
            JSONArray declarations = manifest.getJSONArray("slots");
            if (declarations.length() > 32) throw new IllegalArgumentException("Too many slots.");
            SQLiteDatabase db = store.getWritableDatabase();
            db.beginTransaction();
            try {
                for (int i = 0; i < declarations.length(); i++) {
                    JSONObject declaration = declarations.getJSONObject(i);
                    String key = declaration.getString("key");
                    String kind = declaration.getString("kind");
                    String initial = declaration.getString("initial");
                    if (!valid(kind, initial) || slots.put(key, kind) != null) {
                        throw new IllegalArgumentException("Invalid slot.");
                    }
                    ContentValues row = new ContentValues();
                    row.put("key", key);
                    row.put("kind", kind);
                    row.put("value", initial);
                    row.put("revision", 0);
                    db.insertWithOnConflict("cells", null, row, SQLiteDatabase.CONFLICT_IGNORE);
                }
                records = new RecordStore(db, manifest.optJSONArray("records"));
                db.setTransactionSuccessful();
            } finally { db.endTransaction(); }
        }
        private boolean valid(String kind, String value) {
            if (kind == null || value.length() > 200000) return false;
            try {
                if (kind.equals("stock")) return value.matches("0|[1-9][0-9]{0,4}") && Integer.parseInt(value) <= 32767;
                if (kind.equals("savings")) return value.matches("0|[1-9][0-9]{0,12}") && Long.parseLong(value) <= 9000000000000L;
                if (!kind.equals("tasks")) return false;
                JSONArray tasks = new JSONArray(value);
                if (tasks.length() > 128) return false;
                for (int i = 0; i < tasks.length(); i++) {
                    JSONArray task = tasks.getJSONArray(i);
                    if (task.length() != 2 || !(task.get(0) instanceof String) ||
                        task.getString(0).length() > 240 || !(task.get(1) instanceof Boolean)) return false;
                }
                return true;
            } catch (Exception error) { return false; }
        }
        private JSONObject read(SQLiteDatabase db, String key) throws Exception {
            try (Cursor cursor = db.rawQuery("SELECT kind, value, revision FROM cells WHERE key = ?", new String[] {key})) {
                if (!cursor.moveToFirst() || !cursor.getString(0).equals(slots.get(key)) ||
                    !valid(cursor.getString(0), cursor.getString(1))) {
                    throw new IllegalStateException("Invalid saved data.");
                }
                return new JSONObject().put("value", cursor.getString(1)).put("revision", cursor.getLong(2));
            }
        }
        private String digest(String value) throws Exception {
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder result = new StringBuilder(64);
            for (byte b : bytes) {
                result.append(Character.forDigit((b & 255) >>> 4, 16));
                result.append(Character.forDigit(b & 15, 16));
            }
            return result.toString();
        }
        private JSONArray history(SQLiteDatabase db, String key) throws Exception {
            if (!"savings".equals(slots.get(key))) throw new IllegalArgumentException("Invalid savings slot.");
            JSONArray result = new JSONArray();
            try (Cursor rows = db.rawQuery("SELECT before_cents, after_cents, created_ms FROM savings_history WHERE key = ? ORDER BY sequence DESC LIMIT 100", new String[] {key})) {
                while (rows.moveToNext()) {
                    result.put(new JSONObject().put("before", rows.getLong(0))
                        .put("after", rows.getLong(1)).put("time", rows.getLong(2)));
                }
            }
            return result;
        }
        @JavascriptInterface public synchronized String request(String text) {
            try {
                if (text == null || text.length() > 220000) return "{\"ok\":false}";
                JSONObject request = new JSONObject(text);
                SQLiteDatabase db = store.getWritableDatabase();
                Object response;
                switch (request.getString("method")) {
                    case "snapshot":
                        response = new JSONObject();
                        for (String key : slots.keySet()) ((JSONObject) response).put(key, read(db, key));
                        break;
                    case "records":
                        response = records.request(db, request);
                        break;
                    case "history":
                        response = history(db, request.getString("key"));
                        break;
                    case "commit":
                        String key = request.getString("key");
                        String value = request.getString("value");
                        String id = request.getString("id");
                        if (!id.matches("[a-f0-9]{32}")) return "{\"ok\":false}";
                        String kind = slots.get(key);
                        Object revisionValue = request.get("revision");
                        if (!(revisionValue instanceof Integer) && !(revisionValue instanceof Long)) return "{\"ok\":false}";
                        long revision = ((Number) revisionValue).longValue();
                        if (!valid(kind, value) || revision < 0 || revision >= 9007199254740991L) return "{\"ok\":false}";
                        String hash = digest(value);
                        db.beginTransaction();
                        try {
                            boolean replay;
                            try (Cursor previous = db.rawQuery("SELECT key, expected, value FROM receipts WHERE id = ?", new String[] {id})) {
                                replay = previous.moveToFirst();
                                if (replay && (!key.equals(previous.getString(0)) || revision != previous.getLong(1) ||
                                    !hash.equals(previous.getString(2)))) return "{\"ok\":false}";
                            }
                            ContentValues values = new ContentValues();
                            values.put("value", value);
                            values.put("revision", revision + 1);
                            String previousValue = "savings".equals(kind) && !replay ? read(db, key).getString("value") : null;
                            boolean saved = replay || db.update("cells", values, "key = ? AND kind = ? AND revision = ?",
                                new String[] {key, kind, Long.toString(revision)}) == 1;
                            if (saved && previousValue != null && !previousValue.equals(value)) {
                                ContentValues movement = new ContentValues();
                                movement.put("key", key);
                                movement.put("before_cents", Long.parseLong(previousValue));
                                movement.put("after_cents", Long.parseLong(value));
                                movement.put("created_ms", System.currentTimeMillis());
                                db.insertOrThrow("savings_history", null, movement);
                                db.execSQL("DELETE FROM savings_history WHERE key = ? AND sequence <= (SELECT sequence FROM savings_history WHERE key = ? ORDER BY sequence DESC LIMIT 1 OFFSET 100)", new String[] {key, key});
                            }
                            if (saved && !replay) {
                                ContentValues receipt = new ContentValues();
                                receipt.put("id", id);
                                receipt.put("key", key);
                                receipt.put("expected", revision);
                                receipt.put("value", hash);
                                long sequence = db.insertOrThrow("receipts", null, receipt);
                                if (sequence % 128 == 0) {
                                    db.execSQL("DELETE FROM receipts WHERE sequence <= (SELECT sequence FROM receipts ORDER BY sequence DESC LIMIT 1 OFFSET 2048)");
                                }
                            }
                            response = read(db, key).put("saved", saved);
                            db.setTransactionSuccessful();
                        } finally { db.endTransaction(); }
                        break;
                    default: return "{\"ok\":false}";
                }
                return new JSONObject().put("ok", true).put("data", response).toString();
            } catch (Exception failure) { return "{\"ok\":false}"; }
        }
    }
}



