package kr.seailab.ssokasmr;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.os.VibrationEffect;
import org.json.JSONArray;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.InputStream;
import java.io.ByteArrayInputStream;
import java.util.Collections;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/index.html";
    private WebView web;
    private Vibrator vibrator;
    private boolean active;
    private boolean local(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPath() != null && uri.getPath().startsWith("/assets/");
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(23,35,34));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(23,35,34));
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        setContentView(root);
        root.requestApplyInsets();
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setUserAgentString(settings.getUserAgentString()+" SeaAiLabAndroid");
        vibrator=(Vibrator)getSystemService(VIBRATOR_SERVICE);
        web.addJavascriptInterface(new HapticBridge(),"NativeHaptics");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request){
                return !local(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (!local(uri)) return response(403,"Forbidden");
                String path=uri.getPath().substring("/assets/".length());
                if(path.isEmpty()||path.endsWith("/")) path+="index.html";
                if(path.contains("..")||path.contains("\\")) return response(403,"Forbidden");
                try {
                    InputStream stream=getAssets().open(path);
                    String low=path.toLowerCase(Locale.ROOT);
                    String mime=low.endsWith(".html")?"text/html":low.endsWith(".js")?"application/javascript":low.endsWith(".css")?"text/css":low.endsWith(".webp")?"image/webp":low.endsWith(".png")?"image/png":low.endsWith(".svg")?"image/svg+xml":"application/octet-stream";
                    return new WebResourceResponse(mime,mime.startsWith("text/")||mime.equals("application/javascript")?"UTF-8":null,200,"OK",Collections.singletonMap("Cache-Control","no-cache"),stream);
                } catch(Exception e){return response(404,"Not Found");}
            }
        });
        if(Build.VERSION.SDK_INT>=33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::goBack);
        web.loadUrl(START);
    }
    private WebResourceResponse response(int code,String message){
        return new WebResourceResponse("text/plain","UTF-8",code,message,Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private void goBack(){
        if(web==null){finish();return;}
        web.evaluateJavascript("typeof window.closeAppOverlay === 'function' && window.closeAppOverlay()", closed -> {
            if ("true".equals(closed) || web == null || isFinishing()) return;
            String u=web.getUrl();
            if(u!=null&&Uri.parse(u).getPath()!=null&&Uri.parse(u).getPath().endsWith("privacy.html")&&web.canGoBack()){web.goBack();return;}
            if(u!=null&&getMode(u)!=null){web.loadUrl(START);return;}
            finish();
        });
    }
    private String getMode(String url){try{return Uri.parse(url).getQueryParameter("mode");}catch(Exception e){return null;}}
    @Override public void onBackPressed(){goBack();}
    @Override protected void onPause(){active=false;if(vibrator!=null)vibrator.cancel();super.onPause();if(web!=null)web.onPause();}
    @Override protected void onResume(){super.onResume();active=true;if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("NativeHaptics");web.destroy();web=null;}super.onDestroy();}
    private class HapticBridge {
        @JavascriptInterface public String releaseChannel(){return BuildConfig.SSOK_PRODUCTION ? "production" : "beta";}
        @JavascriptInterface public void vibrateWithStrength(String pattern, int strength){vibratePattern(pattern,Math.max(1,Math.min(255,Math.round(strength*2.55f))));}
        @JavascriptInterface public void vibrate(String pattern){vibratePattern(pattern,VibrationEffect.DEFAULT_AMPLITUDE);}
        private void vibratePattern(String pattern,int amplitude){
            if(pattern==null||pattern.length()>120)return;
            try {
                JSONArray arr=new JSONArray(pattern);
                int n=Math.min(arr.length(),8);
                if(n==0)return;
                long[] wave=new long[n+1];
                long sum=0;
                for(int j=0;j<n;j++){wave[j+1]=Math.min(250,Math.max(0,arr.getInt(j)));sum+=wave[j+1];}
                if(sum==0||sum>1000)return;
                runOnUiThread(()->{if(active&&vibrator!=null&&vibrator.hasVibrator()){
                    if(n==1)vibrator.vibrate(VibrationEffect.createOneShot(wave[1],amplitude));
                    else if(amplitude==VibrationEffect.DEFAULT_AMPLITUDE||!vibrator.hasAmplitudeControl())vibrator.vibrate(VibrationEffect.createWaveform(wave,-1));
                    else {int[] amplitudes=new int[wave.length];for(int i=1;i<amplitudes.length;i+=2)amplitudes[i]=amplitude;vibrator.vibrate(VibrationEffect.createWaveform(wave,amplitudes,-1));}
                }});
            }catch(Exception ignored){}
        }
        @JavascriptInterface public void cancel(){runOnUiThread(()->{if(vibrator!=null)vibrator.cancel();});}
    }
}
