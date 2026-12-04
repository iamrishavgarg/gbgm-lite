"""Add scroll forwarding from the game WebView to the overlay WebView.

- MainActivity$setupOverlayWebView$2.OverHit.scroll(dx,dy) JS bridge:
  forwards a scroll delta to window.__skyBoardScroll in the overlay page.
- Game WebView injection: on every scroll, call OverlayHit.scroll(dx,dy).
- wingo-path.html: define __skyBoardScroll so the FAB + open card follow
  the board instead of staying glued to one screen position.
"""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ROOT, "sky_gbgm", "smali", "com", "skypaths", "app")
SKY = os.path.join(ROOT, "sky_gbgm", "assets", "sky")

OVERLAY = os.path.join(APP, "MainActivity$setupOverlayWebView$2.smali")
MAIN3 = os.path.join(APP, "MainActivity$setupMainWebView$3.smali")
WINGO = os.path.join(SKY, "wingo-path.html")

SCROLL_METHOD = """
.method public final scroll(FF)V
    .locals 4
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    .param p1, "dx"    # F
    .param p2, "dy"    # F

    iget-object v0, p0, Lcom/skypaths/app/MainActivity$setupOverlayWebView$2;->this$0:Lcom/skypaths/app/MainActivity;

    invoke-static {v0}, Lcom/skypaths/app/MainActivity;->access$getOverlayWebView$p(Lcom/skypaths/app/MainActivity;)Lcom/skypaths/app/TouchPassWebView;

    move-result-object v0

    if-nez v0, :cond_scroll

    return-void

    :cond_scroll
    new-instance v1, Ljava/lang/StringBuilder;

    invoke-direct {v1}, Ljava/lang/StringBuilder;-><init>()V

    const-string v2, "window.__skyBoardScroll&&window.__skyBoardScroll("

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object v1

    invoke-virtual {v1, p1}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;

    move-result-object v1

    const-string v2, ","

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object v1

    invoke-virtual {v1, p2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;

    move-result-object v1

    const-string v2, ")"

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object v1

    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object v1

    const/4 v2, 0x0

    invoke-virtual {v0, v1, v2}, Lcom/skypaths/app/TouchPassWebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method
"""

GAME_SCROLL = (
    "  // ---- forward board scroll so the hack icon follows the board ----\\n"
    "  var __sx=window.scrollX||0, __sy=window.scrollY||0;\\n"
    "  window.addEventListener('scroll', function(){\\n"
    "    var nx=window.scrollX||0, ny=window.scrollY||0;\\n"
    "    var dx=nx-__sx, dy=ny-__sy; __sx=nx; __sy=ny;\\n"
    "    try{ OverlayHit.scroll(dx,dy); }catch(e){}\\n"
    "  }, true);\\n"
)

JS_SCROLL = """
/* ---- follow the game board when it scrolls (native forwards delta) ---- */
window.__skyBoardScroll = function(dx, dy){
  if(!dx && !dy) return;
  try{
    fabX = clamp(fabX - dx, 6, Math.max(6, innerWidth - FW - 6));
    fabY = clamp(fabY - dy, 6, Math.max(6, innerHeight - FW - 22));
    placeFab();
    if(open) placeCard();
  }catch(e){}
};
"""


def main() -> int:
    # 1) add the scroll() JS bridge method to OverlayHit class
    with open(OVERLAY, "r", encoding="utf-8") as f:
        ov = f.read()
    if "public final scroll(FF)V" not in ov:
        ov = ov.rstrip() + "\n\n" + SCROLL_METHOD
        with open(OVERLAY, "w", encoding="utf-8") as f:
            f.write(ov)
        print("added scroll() JS bridge to OverlayHit")
    else:
        print("scroll() bridge already present")

    # 2) add scroll listener to the game WebView injection (before the IIFE closes)
    with open(MAIN3, "r", encoding="utf-8") as f:
        m3 = f.read()
    marker = '})();"'
    idx = m3.rfind(marker)
    if idx < 0:
        print("MAIN3 close marker not found")
        return 2
    if "OverlayHit.scroll" not in m3:
        m3 = m3[:idx] + GAME_SCROLL + m3[idx:]
        with open(MAIN3, "w", encoding="utf-8") as f:
            f.write(m3)
        print("added scroll listener to game injection")
    else:
        print("game scroll listener already present")

    # 3) add __skyBoardScroll to wingo overlay, right before the panel-skin CSS block
    with open(WINGO, "r", encoding="utf-8") as f:
        w = f.read()
    if "__skyBoardScroll" not in w:
        anchor = "/* ================================================================\n   v8.25 COMPACT"
        if anchor not in w:
            print("wingo anchor not found")
            return 3
        # JS must live inside a <script>, so put it just before </body> instead
        js = "<script>\n" + JS_SCROLL + "</script>\n"
        w = w.replace("</body>", js + "</body>")
        with open(WINGO, "w", encoding="utf-8") as f:
            f.write(w)
        print("added __skyBoardScroll to wingo overlay")
    else:
        print("__skyBoardScroll already present")

    return 0


sys.exit(main())
