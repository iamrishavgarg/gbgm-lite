import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sky_gbgm", "smali",
                 "com", "skypaths", "app", "MainActivity$setupMainWebView$3.smali")
t = open(p, encoding="utf-8").read()
i = t.find("Developer Pro Hack skin")
print(repr(t[i:i+1000]))
