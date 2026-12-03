package kr.hamkkejaram.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebBackForwardList;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** 화면 프로세스가 연달아 충돌하면(시작 화면을 그리다 매번 죽는 기기) 다시 만들기를 끝없이 되풀이하지 않게 한다. */
    private static final long CRASH_WINDOW_MS = 60_000;
    private static long lastCrashAt = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 앱 안 플러그인은 super.onCreate 전에 등록해야 웹에서 부를 수 있다.
        registerPlugin(FileSavePlugin.class);
        super.onCreate(savedInstanceState);

        // 화면(WebView)을 그리는 프로세스가 메모리 부족 등으로 죽으면, 처리하지 않을 때 안드로이드가 앱 전체를 닫는다.
        // (크롬은 그 탭만 '앗, 이런'이 되지만 앱은 아무 안내 없이 꺼진다.) 화면만 다시 만들어 앱을 이어 간다.
        if (getBridge() != null) {
            getBridge()
                .addWebViewListener(
                    new WebViewListener() {
                        @Override
                        public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                            // 시스템이 메모리를 비우려고 정리한 경우(앱이 뒤에 있을 때 흔함)는 충돌이 아니다. 화면만 다시 만든다.
                            if (!detail.didCrash()) {
                                recreate();
                                return true;
                            }
                            long now = android.os.SystemClock.elapsedRealtime();
                            if (lastCrashAt != 0 && now - lastCrashAt < CRASH_WINDOW_MS) {
                                // 1분 안에 또 충돌했다: 되풀이하지 않고 알린 뒤 닫는다(다시 열면 처음부터 시작한다).
                                lastCrashAt = 0;
                                android.widget.Toast
                                    .makeText(getApplicationContext(), "화면을 다시 열지 못해 앱을 닫았어요. 다시 열어 주세요.", android.widget.Toast.LENGTH_LONG)
                                    .show();
                                finish();
                                return true;
                            }
                            lastCrashAt = now;
                            recreate();
                            return true;
                        }
                    }
                );
        }

        // 뒤로 가기 버튼(또는 뒤로 가기 손짓): 앱 안에서 앞 화면으로 돌아간다.
        // 첫 화면(소개, 보호자 홈, 선생님 홈)이거나 더 돌아갈 화면이 없으면 앱을 닫는다.
        // 로그인한 화면에서 소개·로그인·가입 화면으로 돌아가게 되면(로그인 상태라 그 화면은 곧바로 홈으로 다시 넘어간다) 앱을 닫는다.
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                        if (webView != null && !isHomeScreen(webView.getUrl()) && webView.canGoBack() && !backLeavesSignedIn(webView)) {
                            webView.goBack();
                        } else {
                            finish();
                        }
                    }
                }
            );
    }

    private static String pathOf(String url) {
        if (url == null) return "/";
        String path = Uri.parse(url).getPath();
        if (path == null || path.isEmpty()) return "/";
        while (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
        return path;
    }

    private static boolean isHomeScreen(String url) {
        String path = pathOf(url);
        return path.equals("/") || path.equals("/p") || path.equals("/t");
    }

    /** 지금 로그인한 사람의 화면(/p…, /t…)인데 바로 앞 기록이 소개·로그인·가입 화면이면 true. */
    private static boolean backLeavesSignedIn(WebView webView) {
        String now = pathOf(webView.getUrl());
        if (!(now.startsWith("/p/") || now.startsWith("/t/"))) return false;
        WebBackForwardList list = webView.copyBackForwardList();
        int index = list.getCurrentIndex() - 1;
        if (index < 0) return false;
        String prev = pathOf(list.getItemAtIndex(index).getUrl());
        return prev.equals("/") || prev.equals("/login") || prev.equals("/signup");
    }
}
