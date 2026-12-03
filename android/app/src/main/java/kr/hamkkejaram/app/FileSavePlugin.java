package kr.hamkkejaram.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * 웹 화면의 '내려받기'(blob 링크)는 안드로이드 WebView에서 아무 일도 하지 않는다. 앱에서는 이 플러그인으로 저장한다.
 * - 안드로이드 10(API 29) 이상: 휴대폰의 '다운로드' 폴더에 바로 저장한다(MediaStore, 권한 요청 없음).
 * - 그보다 낮으면: 앱 캐시에 쓴 뒤 공유 창을 띄워 저장할 곳(파일·드라이브 등)을 고르게 한다.
 * 웹에서 부르는 곳: src/nativeFiles.ts. 글(JSON 등)만 받는다. 파일 이름은 영문·숫자·.-_ 만 허용한다.
 */
@CapacitorPlugin(name = "FileSave")
public class FileSavePlugin extends Plugin {

    private static final Pattern SAFE_NAME = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$");
    private static final Pattern SAFE_MIME = Pattern.compile("^[a-z]+/[a-z0-9.+-]+$");
    /** 내 데이터 파일은 보통 수백 KB다. 잘못된 호출로 저장 공간을 채우지 않게 막는다. */
    private static final int MAX_BYTES = 20 * 1024 * 1024;

    @PluginMethod
    public void saveText(PluginCall call) {
        String name = call.getString("name", "");
        String mime = call.getString("mimeType", "application/json");
        String text = call.getString("text");
        if (!SAFE_NAME.matcher(name).matches() || name.contains("..")) {
            call.reject("파일 이름을 확인해 주세요.", "BAD_NAME");
            return;
        }
        if (mime == null || !SAFE_MIME.matcher(mime).matches()) {
            call.reject("파일 종류를 확인해 주세요.", "BAD_MIME");
            return;
        }
        if (text == null) {
            call.reject("저장할 내용이 없어요.", "NO_TEXT");
            return;
        }
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) {
            call.reject("파일이 너무 커요.", "TOO_LARGE");
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                saveToDownloads(call, name, mime, bytes);
            } else {
                shareFromCache(call, name, mime, bytes);
            }
        } catch (Exception e) {
            call.reject("파일을 저장하지 못했어요.", "SAVE_FAILED", e);
        }
    }

    private void saveToDownloads(PluginCall call, String name, String mime, byte[] bytes) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, name);
        values.put(MediaStore.Downloads.MIME_TYPE, mime);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IllegalStateException("insert returned null");
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IllegalStateException("no output stream");
            out.write(bytes);
        } catch (Exception e) {
            resolver.delete(uri, null, null); // 반쯤 쓴 파일을 남기지 않는다
            throw e;
        }
        values.clear();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        if (resolver.update(uri, values, null, null) < 1) {
            // 보류 상태로 남으면 다운로드 폴더에 보이지 않는다. '저장했어요'라고 하지 않고 실패로 알린다.
            resolver.delete(uri, null, null);
            throw new IllegalStateException("not published");
        }
        JSObject result = new JSObject();
        result.put("saved", true);
        result.put("shared", false);
        result.put("name", savedName(resolver, uri, name));
        call.resolve(result);
    }

    /** 같은 이름이 이미 있으면 휴대폰이 'name (1).json'처럼 바꿔 저장한다. 실제 이름을 읽어 화면이 알맞게 알리게 한다. */
    private static String savedName(ContentResolver resolver, Uri uri, String fallback) {
        try (Cursor cursor = resolver.query(uri, new String[] { MediaStore.Downloads.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                String actual = cursor.getString(0);
                if (actual != null && !actual.isEmpty()) return actual;
            }
        } catch (Exception ignored) {
            // 이름을 읽지 못해도 저장은 끝났다.
        }
        return fallback;
    }

    private void shareFromCache(PluginCall call, String name, String mime, byte[] bytes) throws Exception {
        File dir = new File(getContext().getCacheDir(), "export");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IllegalStateException("no cache dir");
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, "저장할 곳 고르기");
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(chooser);
        JSObject result = new JSObject();
        result.put("saved", false);
        result.put("shared", true);
        call.resolve(result);
    }
}
