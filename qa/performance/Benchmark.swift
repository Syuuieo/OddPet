import Cocoa
import WebKit
final class Bench:NSObject,NSApplicationDelegate,WKNavigationDelegate {
 var web:WKWebView!;var panel:NSPanel!;var attempts=0
 func applicationDidFinishLaunching(_ n:Notification){NSApp.setActivationPolicy(.accessory);web=WKWebView(frame:NSRect(x:0,y:0,width:420,height:440));web.navigationDelegate=self;panel=NSPanel(contentRect:web.frame,styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false);panel.contentView=web;panel.orderFrontRegardless();let file=URL(fileURLWithPath:CommandLine.arguments[1]);web.loadFileURL(file,allowingReadAccessTo:file.deletingLastPathComponent());DispatchQueue.main.asyncAfter(deadline:.now()+180){fputs("Benchmark timeout\n",stderr);exit(2)}}
 func webView(_ w:WKWebView,didFinish navigation:WKNavigation!){ready()}
 func ready(){web.evaluateJavaScript("Boolean(window.ggQA && window.ggQA.ready())"){v,_ in if v as? Bool == true{let js=try! String(contentsOfFile:CommandLine.arguments[2],encoding:.utf8);self.web.evaluateJavaScript(js){_,_ in self.poll()}}else{DispatchQueue.main.asyncAfter(deadline:.now()+0.1){self.ready()}}}}
 func poll(){web.evaluateJavaScript("window.__perfDone ? JSON.stringify({results:window.__perfResults,error:window.__perfError}) : null"){v,_ in if let json=v as? String{try! json.write(toFile:CommandLine.arguments[3],atomically:true,encoding:.utf8);print(json);NSApp.terminate(nil)}else{DispatchQueue.main.asyncAfter(deadline:.now()+0.25){self.poll()}}}}
}
let app=NSApplication.shared;let delegate=Bench();app.delegate=delegate;app.run()
