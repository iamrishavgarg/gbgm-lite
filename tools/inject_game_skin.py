"""Inject a GBGM-game skin and LIVE BETTING hider into the native WebView JS.

The APK already runs a long JavaScript block on every page load via
MainActivity$setupMainWebView$3.onPageFinished. This script appends a small
CSS-injecting bootstrap at the tail of that string (before the closing IIFE)
so every GBGM page gets the Developer Pro Hack skin without us having to
touch any app/game CSS from a separate code path.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SMALI = os.path.join(ROOT, "sky_gbgm", "smali", "com", "skypaths", "app",
                     "MainActivity$setupMainWebView$3.smali")

MARKER = 'syncBoard();\\n  }\\n})();"'

# NOTE: Escaped for a smali string literal. Backslashes stay as \ in the
# source, and we double them here so the smali assembler sees them as \" / \\.
CSS = (
    "/* Developer Pro Hack skin injected on every GBGM page load */ "
    ".live-betting,.liveBetting,"
    "[class*=\\\"live-betting\\\"],[class*=\\\"LiveBetting\\\"],"
    "[class*=\\\"live_betting\\\"],[class*=\\\"LiveBet\\\"],"
    "[class*=\\\"liveBet\\\"]{display:none!important} "
    "[class*=\\\"activity-bar\\\"] img,[class*=\\\"game-icon\\\"] img,"
    "[class*=\\\"icon\\\"]:not(svg):not(i){border-radius:14px;"
    "box-shadow:0 6px 16px rgba(0,0,0,.35),0 0 12px rgba(255,36,64,.25);"
    "transition:transform .18s} "
    "[class*=\\\"activity-bar\\\"] img:hover,[class*=\\\"game-icon\\\"] "
    "img:hover{transform:translateY(-3px) scale(1.04)} "
    "body [class*=\\\"recharge-btn\\\"],body [class*=\\\"Deposit\\\"] "
    "button{box-shadow:0 6px 18px rgba(255,36,64,.45)!important} "
    "[class*=\\\"wallet-balance\\\"]{background:linear-gradient(180deg,"
    "rgba(42,9,18,.9),rgba(10,2,4,.95))!important;border:1px solid "
    "rgba(255,36,64,.35)!important}"
)

INJECT = (
    "  // ---- Hide LIVE BETTING + professional skin ----\\n"
    "  function __skySkin(){\\n"
    "    if(document.getElementById(\\\"__skyGameSkin\\\")) return;\\n"
    "    var s=document.createElement(\\\"style\\\"); s.id=\\\"__skyGameSkin\\\";\\n"
    "    s.textContent=\\\"" + CSS + "\\\";\\n"
    "    (document.head||document.documentElement).appendChild(s);\\n"
    "    try{\\n"
    "      var ns=document.querySelectorAll(\\\"div,section,ul,aside\\\");\\n"
    "      ns.forEach(function(n){\\n"
    "        var t=(n.innerText||\\\"\\\").trim();\\n"
    "        if(t && t.length<300 && /\\\\bLIVE\\\\s*BETTING\\\\b/i.test(t) "
    "&& n.children.length>=1 && n.children.length<30){"
    "n.style.display=\\\"none\\\";}\\n"
    "      });\\n"
    "    }catch(e){}\\n"
    "  }\\n"
    "  __skySkin();\\n"
    "  try{ new MutationObserver(function(){ __skySkin(); })"
    ".observe(document.documentElement,{childList:true,subtree:true}); }"
    "catch(e){}\\n"
)

REPLACEMENT = 'syncBoard();\\n  }\\n' + INJECT + '})();"'


def main() -> int:
    if not os.path.exists(SMALI):
        print("smali not found:", SMALI)
        return 1
    with open(SMALI, "r", encoding="utf-8") as f:
        text = f.read()
    # idempotent guard: don't double-inject
    if "__skyGameSkin" in text:
        print("already injected - no change")
        return 0
    if text.count(MARKER) != 1:
        print(f"marker occurrences: {text.count(MARKER)} (expected 1)")
        return 2
    new_text = text.replace(MARKER, REPLACEMENT)
    with open(SMALI, "w", encoding="utf-8") as f:
        f.write(new_text)
    print(f"injected {len(new_text) - len(text)} bytes")
    # sanity check: line 171 still single line
    with open(SMALI, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()
    print(f"line 171 length now: {len(lines[170])}")
    return 0


sys.exit(main())
