import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(ROOT, "sky_gbgm", "smali", "com", "skypaths", "app",
                 "MainActivity$setupMainWebView$3.smali")
OLD = (
    '[class*=\\"activity-bar\\"] img,[class*=\\"game-icon\\"] img,'
    '[class*=\\"icon\\"]:not(svg):not(i){border-radius:14px;'
    'box-shadow:0 6px 16px rgba(0,0,0,.35),0 0 12px rgba(255,36,64,.25);'
    'transition:transform .18s} [class*=\\"activity-bar\\"] img:hover,'
    '[class*=\\"game-icon\\"] img:hover{transform:translateY(-3px) scale(1.04)}'
)
NEW = (
    '[class*=\\"activity-bar\\"] img,[class*=\\"game-icon\\"] img,'
    '[class*=\\"icon\\"]:not(svg):not(i){border-radius:18px!important;'
    'min-width:56px!important;min-height:56px!important;object-fit:contain!important;'
    'box-shadow:0 8px 20px rgba(0,0,0,.45),0 0 16px rgba(255,36,64,.4);'
    'transition:transform .18s} '
    '[class*=\\"activity-bar\\"] img:hover,[class*=\\"game-icon\\"] img:hover'
    '{transform:translateY(-4px) scale(1.08)} '
    '[class*=\\"activity-bar\\"]{gap:14px!important;padding:10px 6px!important}'
)
with open(F, encoding="utf-8") as f:
    t = f.read()
if OLD in t:
    t = t.replace(OLD, NEW)
    with open(F, "w", encoding="utf-8") as f:
        f.write(t)
    print("game icons bumped")
elif NEW in t:
    print("already bumped")
else:
    print("pattern not found")
    sys.exit(2)
