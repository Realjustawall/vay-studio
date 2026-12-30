package xny.mobile;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class FolderPicker {
    static final int REQUEST = 1705;
    private static final int ENTRY_LIMIT = 2500;
    private static final int PREVIEW_LIMIT = 2 * 1024 * 1024;
    private final Activity activity;
    private final ContentResolver resolver;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Map<String, String> jobs = new HashMap<>();
    private Map<String, Uri> preview = new HashMap<>();
    private String root;
    private String pendingPick;
    private boolean closed;

    FolderPicker(Activity activity) {
        this.activity = activity;
        resolver = activity.getContentResolver();
    }
    private synchronized String job() {
        if (closed || jobs.size() >= 4) return "";
        String id = UUID.randomUUID().toString();
        jobs.put(id, null);
        return id;
    }
    @JavascriptInterface public synchronized String pick() {
        if (pendingPick != null) return "";
        final String id = job();
        if (id.isEmpty()) return id;
        pendingPick = id;
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                activity.startActivityForResult(intent, REQUEST);
            } catch (Exception failure) {
                synchronized (FolderPicker.this) { pendingPick = null; }
                finish(id, null, "The Android folder picker is unavailable.");
            }
        });
        return id;
    }
    void activityResult(int result, Intent data) {
        final String id;
        synchronized (this) { id = pendingPick; pendingPick = null; }
        if (id == null) return;
        final Uri uri = result == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (uri == null) { finish(id, JSONObject.NULL, null); return; }
        if (!"content".equals(uri.getScheme()) || !DocumentsContract.isTreeUri(uri)) {
            finish(id, null, "Android did not grant a readable folder.");
            return;
        }
        worker.submit(() -> {
            try { enumerate(id, uri); }
            catch (Exception error) { finish(id, null, "The selected Android folder could not be read."); }
        });
    }
    @JavascriptInterface public synchronized String read(String requestedRoot, String id, int limit) {
        if (root == null || !root.equals(requestedRoot) || limit < 1 || limit > PREVIEW_LIMIT) return "";
        final Uri uri = preview.get(id);
        if (uri == null) return "";
        final String ticket = job();
        if (ticket.isEmpty()) return ticket;
        worker.submit(() -> {
            try (InputStream input = resolver.openInputStream(uri);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                if (input == null) throw new IllegalStateException("File unavailable");
                byte[] buffer = new byte[8192];
                int left = limit;
                while (left > 0) {
                    int count = input.read(buffer, 0, Math.min(buffer.length, left));
                    if (count < 0) break;
                    output.write(buffer, 0, count);
                    left -= count;
                }
                finish(ticket, Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP), null);
            } catch (Exception error) { finish(ticket, null, "The selected file could not be read."); }
        });
        return ticket;
    }
    @JavascriptInterface public synchronized String take(String id) { return jobs.get(id); }
    @JavascriptInterface public synchronized void release(String id) {
        jobs.remove(id);
        if (id != null && id.equals(pendingPick)) pendingPick = null;
    }
    synchronized void close() {
        closed = true;
        preview.clear();
        root = null;
        jobs.clear();
        worker.shutdownNow();
    }
    private synchronized void finish(String id, Object data, String error) {
        if (!jobs.containsKey(id)) return;
        try {
            JSONObject reply = new JSONObject();
            if (error == null) reply.put("data", data);
            else reply.put("error", error);
            jobs.put(id, reply.toString());
        } catch (Exception unexpected) { jobs.put(id, "{\"error\":\"Folder operation failed.\"}"); }
    }
    private static final class Path {
        final String id, path;
        final int depth;
        Path(String id, String path, int depth) { this.id = id; this.path = path; this.depth = depth; }
    }
    private static boolean validName(String name) {
        if (name == null || name.length() == 0 || name.length() > 255 || name.equals(".") || name.equals("..")) return false;
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if (c == '/' || c == '\\' || c < 32) return false;
        }
        return true;
    }
    private void enumerate(String ticket, Uri chosen) throws Exception {
        final String rootId = DocumentsContract.getTreeDocumentId(chosen);
        String label = "Selected folder";
        try (Cursor metadata = resolver.query(DocumentsContract.buildDocumentUriUsingTree(chosen, rootId),
                new String[] {Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (metadata != null && metadata.moveToFirst() && validName(metadata.getString(0))) label = metadata.getString(0);
        }
        final String[] columns = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE,
            Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};
        final ArrayDeque<Path> pending = new ArrayDeque<>();
        final HashSet<String> seen = new HashSet<>();
        final HashSet<String> paths = new HashSet<>();
        final Map<String, Uri> files = new HashMap<>();
        final JSONArray entries = new JSONArray();
        pending.add(new Path(rootId, "", 0));
        seen.add(rootId);
        boolean limited = false;
        int scanned = 0;
        while (!pending.isEmpty() && scanned < ENTRY_LIMIT) {
            if (Thread.interrupted()) return;
            final Path parent = pending.remove();
            try (Cursor cursor = resolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(chosen, parent.id),
                    columns, null, null, null)) {
                if (cursor == null) continue;
                while (scanned < ENTRY_LIMIT && cursor.moveToNext()) {
                    scanned++;
                    String id = cursor.getString(0);
                    String name = cursor.getString(1);
                    if (id == null || !validName(name)) continue;
                    String path = parent.path.isEmpty() ? name : parent.path + "/" + name;
                    if (path.length() > 1024) { limited = true; continue; }
                    if (!paths.add(path)) continue;
                    boolean directory = Document.MIME_TYPE_DIR.equals(cursor.getString(2));
                    String key = Integer.toString(entries.length());
                    entries.put(new JSONObject().put("id", key).put("name", name).put("path", path)
                        .put("directory", directory).put("size", directory || cursor.isNull(3) ? JSONObject.NULL : cursor.getLong(3))
                        .put("modified", cursor.isNull(4) ? JSONObject.NULL : cursor.getLong(4)));
                    if (directory) {
                        if (parent.depth < 11 && seen.add(id)) pending.add(new Path(id, path, parent.depth + 1));
                        else limited = true;
                    } else files.put(key, DocumentsContract.buildDocumentUriUsingTree(chosen, id));
                }
            }
        }
        final String token = UUID.randomUUID().toString();
        synchronized (this) {
            if (!jobs.containsKey(ticket)) return;
            root = token;
            preview = files;
        }
        finish(ticket, new JSONObject().put("root", token).put("label", label)
            .put("entries", entries).put("limited", limited || scanned == ENTRY_LIMIT), null);
    }
}
