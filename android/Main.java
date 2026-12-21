// SPDX-License-Identifier: GPL-3.0-or-later
package studio.omegamotion.editor;
import android.app.Activity;
import android.content.*;
import android.webkit.*;
import android.os.Bundle;
import android.net.Uri;
import android.util.Base64;
import java.io.*;
import java.util.ArrayList;

public class Main extends Activity {
    WebView view;
    PermissionRequest audioRequest;
    static final String MIC="android.permission.RECORD_AUDIO";
    public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        if(code==3&&audioRequest!=null){
            if(results.length>0&&results[0]==0)audioRequest.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else audioRequest.deny();
            audioRequest=null;
        }
    }
    ValueCallback<Uri[]> picker;
    OutputStream output;
    Uri lastSave;
    static final String ROOT="https://motion.invalid/";
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(view!=null && level>=ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN)
            view.evaluateJavascript("window.dispatchEvent(new Event('omega-memory-pressure'))",null);
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        view=new WebView(this);
        setContentView(view);
        view.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        WebSettings s=view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        view.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return r.isForMainFrame() || !r.getUrl().toString().equals(ROOT+"index.html#batch");}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                String u=r.getUrl().toString();
                if(u.startsWith(ROOT)&&!u.contains("..")){
                    String p=u.substring(ROOT.length());
                    String mime=p.endsWith(".wasm")?"application/wasm":p.endsWith(".js")?"application/javascript":p.endsWith(".css")?"text/css":p.endsWith(".png")?"image/png":p.endsWith(".html")?"text/html":"application/octet-stream";
                    try{return new WebResourceResponse(mime,null,getAssets().open(p));}catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            public void onPermissionRequest(PermissionRequest request){
                if(!"motion.invalid".equals(request.getOrigin().getHost())||
                    !java.util.Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){
                    request.deny();return;
                }
                if(checkSelfPermission(MIC)==0)request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else{audioRequest=request;requestPermissions(new String[]{MIC},3);}
            }
            public void onPermissionRequestCanceled(PermissionRequest request){if(request==audioRequest)audioRequest=null;}
            public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),1);
                return true;
            }
        });
        view.addJavascriptInterface(new Saver(),"NativeSave");
        view.loadUrl(ROOT+"index.html");
    }
    public class Saver {
        @JavascriptInterface public void releases(){
            runOnUiThread(()->{
                Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/pastemedia/Omega-Motion/releases"));
                try{startActivity(intent);}catch(ActivityNotFoundException ignored){}
            });
        }
        @JavascriptInterface public void choose(String name,String type){
            runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,name),2));
        }
        @JavascriptInterface public void share(){
            if(lastSave==null)return;
            Intent send=new Intent(Intent.ACTION_SEND).setType("application/octet-stream")
                .putExtra(Intent.EXTRA_STREAM,lastSave).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(()->startActivity(Intent.createChooser(send,"Share project")));
        }
        @JavascriptInterface public synchronized boolean write(String data,boolean last){
            try{
                output.write(Base64.decode(data,Base64.DEFAULT));
                if(last){output.close();output=null;}
                return true;
            }catch(Exception e){closeFile();return false;}
        }
    }
    void closeFile(){if(output!=null)try{output.close();}catch(IOException ignored){} output=null;}
    protected void onDestroy(){closeFile();view.destroy();super.onDestroy();}
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        boolean ok=result==RESULT_OK&&data!=null;
        if(code==1&&picker!=null){
            ArrayList<Uri> paths=new ArrayList<>();
            if(ok&&data.getClipData()!=null){
                ClipData c=data.getClipData();
                for(int i=0;i<c.getItemCount();i++)paths.add(c.getItemAt(i).getUri());
            }else if(ok&&data.getData()!=null)paths.add(data.getData());
            picker.onReceiveValue(paths.isEmpty()?null:paths.toArray(new Uri[0]));picker=null;
        }
        if(code==2){
            closeFile();
            lastSave=ok?data.getData():null;
            if(ok)try{output=getContentResolver().openOutputStream(data.getData(),"wt");}catch(Exception ignored){}
            view.evaluateJavascript("saveReady("+(output!=null)+")",null);
        }
    }
}
