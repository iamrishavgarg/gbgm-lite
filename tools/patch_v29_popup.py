"""v29 overlay patch: clean instruction text, deterministic hit-rects, robust FAB tap.

Uses ASCII-only anchors so pre-existing mojibake in wingo-path.html can never
break a match. Literal replacements go through lambdas so backslash/unicode
escapes are never re-interpreted as regex templates.
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "tools", "sky_gbgm", "assets", "sky", "wingo-path.html")

src = io.open(W, encoding="utf-8", errors="surrogatepass").read()
orig = src
changes = []


def _apply(pattern, repl, label, count=1, flags=0):
    global src
    new, n = re.subn(pattern, repl, src, count=count, flags=flags)
    if n:
        src = new
        changes.append("ok   %s (%d)" % (label, n))
    else:
        changes.append("MISS %s" % label)


def lit(pattern, text, label, count=1, flags=0):
    """Replace with a literal string (no template processing)."""
    _apply(pattern, lambda m, t=text: t, label, count, flags)


def tpl(pattern, template, label, count=1, flags=0):
    """Replace using a regex template (supports \\1 backrefs)."""
    _apply(pattern, template, label, count, flags)


DOT = u"·"      # ·
RS = u"₹"       # ₹

# ---------------------------------------------------------------- 1. instructions
lit(r"if\(cdep\)\{el\.textContent=.*?\}\n",
    "if(cdep){el.textContent='LIVE PATTERN ACTIVE %s WIN GO SYNCED'}\n" % DOT,
    "inst: deposit-done line")

lit(r"else if\(clk\)\{el\.textContent=.*?\}\n",
    "else if(clk){el.classList.add('hot');"
    "el.textContent='6/6 DEMO DONE %s %s1500 DEPOSIT KARO UNLOCK KE LIYE'}\n" % (DOT, RS),
    "inst: locked line")

lit(r"else if\(!isWg\)\{el\.textContent=.*?\}\n",
    "else if(!isWg){el.textContent='WIN GO KHOLO YA DEMO CHECK DABAO (6 FREE SIGNALS)'}\n",
    "inst: not-wingo line")

lit(r"else if\(cu>0\)\{el\.textContent=.*?\}\n",
    "else if(cu>0){el.classList.add('warn');"
    "el.textContent='DEMO '+cu+'/'+cmx+' %s NUMBER FOLLOW KARO %s AAGE DEPOSIT %s1500'}\n"
    % (DOT, DOT, RS),
    "inst: demo-progress line")

lit(r"else\{el\.textContent=.*?STEP 1.*?\}\n",
    "else{el.textContent='STEP 1: MODE CHUNO (30S/1M) %s DEMO CHECK YA EXECUTE DABAO'}\n" % DOT,
    "inst: step-1 line")

tpl(r"(const cu=\(u!=null\)\?u:used,[^\n]*\n)",
    r"\1  el.classList.remove('warn','hot');" + "\n",
    "inst: reset colour classes")

lit(r'<span class="hkinst" id="hkinst">[^<]*</span>',
    '<span class="hkinst" id="hkinst">STEP 1: MODE CHUNO (30S/1M) %s '
    'DEMO CHECK YA EXECUTE DABAO</span>' % DOT,
    "inst: static markup")


# ------------------------------------------------- 2. single hit-rect authority
GUARD = """<script>
/* v29: claim the native OVERLAY_HIT_JS guard before it is injected, so the
   generic DOM-walking collector never overwrites our precise hit rects. */
window.__skyHit = true;
window.__skyHitInvalidate = function(){ try{ window.__skySyncHits && window.__skySyncHits(); }catch(e){} };
</script>
"""
_apply(r"(<body[^>]*>)", lambda m: m.group(1) + "\n" + GUARD,
       "hit: claim native guard")


# ------------------------------------------------ 3. deterministic rect pushing
lit(r"setInterval\(syncNativeHits, 400\);",
    """setInterval(syncNativeHits, 120);
  ['pointerdown','pointerup','pointercancel','touchstart','touchend',
   'transitionend','animationend','resize','scroll'].forEach(function(t){
    try{ window.addEventListener(t, syncNativeHits, true); }catch(e){}
  });
  try{ new MutationObserver(function(){ syncNativeHits(); })
        .observe(document.documentElement,
                 {subtree:true, childList:true, attributes:true,
                  attributeFilter:['class','style','hidden']}); }catch(e){}""",
    "hit: event-driven sync")

lit(r"pushEl\(document\.getElementById\('fab'\), 16\);",
    "pushEl(document.getElementById('fab'), 22);",
    "hit: fatter FAB pad")

# the .hkpage demo/deposit sheets must also claim the full screen
lit(r"var modals = \['hkRegGuide','hkLobbyCard','hkDemoPage','hkDepPage'\];",
    "var modals = ['hkRegGuide','hkLobbyCard','hkDemoPage','hkDepPage'];\n"
    "      var anyPage = !!document.querySelector('.hkpage.show');",
    "hit: track .hkpage sheets")

lit(r"      if\(anyModal\)\{",
    "      if(anyModal || anyPage){",
    "hit: fullscreen for .hkpage too")


# -------------------------------------------------------- 4. robust FAB tapping
tpl(r"(  var sc=String\(window\.__hkScreen\|\|'login'\)\.toLowerCase\(\);\n)",
    r"\1" + """  var _openIds = ['hkRegGuide','hkLobbyCard','hkDemoPage','hkDepPage'].filter(function(id){
    var e=document.getElementById(id); return e && getComputedStyle(e).display!=='none'; });
  if(_openIds.length || document.querySelector('.hkpage.show')){
    try{ window.__hkClosePreCards && window.__hkClosePreCards(); }catch(e){}
    try{ Array.prototype.forEach.call(document.querySelectorAll('.hkpage.show'),
          function(p){ p.classList.remove('show'); }); }catch(e){}
    try{ window.__skySyncHits && window.__skySyncHits(); }catch(e){}
    return;
  }
""",
    "fab: tap closes an open modal")

lit(r"\}else if\(sc==='login'\|\|sc==='register'\|\|sc===''\)\{",
    "}else if(sc==='login'||sc==='register'){",
    "fab: blank screen no longer treated as login")

lit(r"  \}else\{\n    setOpen\(false\);\n    if\(window\.__hkToggleLobbyCard\) window\.__hkToggleLobbyCard\(\);\n  \}\n",
    """  }else if(sc==='main'){
    setOpen(false);
    if(window.__hkToggleLobbyCard) window.__hkToggleLobbyCard();
  }else{
    setOpen(!open);
  }
""",
    "fab: unknown screen opens the panel")


io.open(W, "w", encoding="utf-8", errors="surrogatepass", newline="").write(src)

print("bytes: %d -> %d" % (len(orig), len(src)))
for c in changes:
    print("  " + c)
sys.exit(1 if [c for c in changes if c.startswith("MISS")] else 0)
