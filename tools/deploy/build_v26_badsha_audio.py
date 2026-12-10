import os, subprocess, imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
DIR = r"C:\Users\RISHAV GARG\.gemini\antigravity\brain\2d70ec5d-8c34-4ab9-adca-ecac1cdd16b4\scratch\badsha_audio"
OUT = r"C:\Users\RISHAV GARG\.gemini\antigravity\brain\2d70ec5d-8c34-4ab9-adca-ecac1cdd16b4\scratch"

# Crisp studio polish (preserve exact Badsha human vocal timber while keeping loud, crystal-clear 48kHz 192k)
MASTER = "highpass=f=75,equalizer=f=3200:width_type=o:width=1.2:g=2.0,highshelf=f=7500:g=2.5,loudnorm=I=-13:TP=-1.0:LRA=8"

def to_wav(src, dst, ss=None, to=None, pad=0.0):
    cmd = [FFMPEG, "-y"]
    if ss is not None: cmd += ["-ss", f"{ss:.3f}"]
    if to is not None: cmd += ["-to", f"{to:.3f}"]
    cmd += ["-i", src, "-ar", "48000", "-ac", "1"]
    af = "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB" if ss is None else "anull"
    if pad > 0:
        af += f",apad=pad_dur={pad:.3f}"
    cmd += ["-af", af, dst]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def concat_master(wavs, out_mp3):
    lst = out_mp3 + ".txt"
    with open(lst, "w", encoding="utf-8") as f:
        for w in wavs:
            f.write(f"file '{w}'\n")
    subprocess.run([
        FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", lst,
        "-ar", "48000", "-ac", "1", "-af", MASTER, "-b:a", "192k", out_mp3
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"{os.path.basename(out_mp3)} -> {os.path.getsize(out_mp3)} bytes")

# 1. LOGIN / REGISTER VOICE: 2564t7ut (Hack connected, create new UID) + sgb29ms (Old UID warning, create new account)
w_conn_uid = os.path.join(DIR, "w_conn_uid.wav")
w_old_warn = os.path.join(DIR, "w_old_warn.wav")
to_wav(os.path.join(DIR, "2564t7ut.mp3"), w_conn_uid, pad=0.35)
to_wav(os.path.join(DIR, "sgb29ms.mp3"),  w_old_warn, pad=0.15)
concat_master([w_conn_uid, w_old_warn], os.path.join(OUT, "v26_login-voice.mp3"))

# 2. MAIN / LOBBY VOICE: 3u0cneio (Connecting to server) + 1s0tt6ft (Low balance, deposit to activate & profit more)
w_conning  = os.path.join(DIR, "w_conning.wav")
w_low_bal  = os.path.join(DIR, "w_low_bal.wav")
to_wav(os.path.join(DIR, "3u0cneio.mp3"), w_conning, pad=0.30)
to_wav(os.path.join(DIR, "1s0tt6ft.mp3"), w_low_bal, pad=0.15)
concat_master([w_conning, w_low_bal], os.path.join(OUT, "v26_main-voice.mp3"))

# 3. LOCK / DEPOSIT 1500 VOICE: 1s0tt6ft + spliced 5qck9e0 ("...minimum ek hazaar") + 3v24ocl0 ("paanch sau") + 5qck9e0 ("deposit karna hoga")
w_p1 = os.path.join(DIR, "w_1500_p1.wav")
w_p2 = os.path.join(DIR, "w_1500_p2.wav")
w_p3 = os.path.join(DIR, "w_1500_p3.wav")
to_wav(os.path.join(DIR, "5qck9e0.mp3"),  w_p1, ss=0.08, to=3.50)   # "...ab aapko minimum ek hazaar"
to_wav(os.path.join(DIR, "3v24ocl0.mp3"), w_p2, ss=3.01, to=3.53)   # "paanch sau"
to_wav(os.path.join(DIR, "5qck9e0.mp3"),  w_p3, ss=3.53, to=4.42, pad=0.15)  # "deposit karna hoga"

# Crossfade p1+p2+p3 cleanly (15ms smooth fade)
w_1500 = os.path.join(DIR, "w_1500_full.wav")
subprocess.run([
    FFMPEG, "-y", "-i", w_p1, "-i", w_p2, "-i", w_p3,
    "-filter_complex", "[0:a][1:a]acrossfade=d=0.015:c1=tri:c2=tri[a01];[a01][2:a]acrossfade=d=0.015:c1=tri:c2=tri[out]",
    "-map", "[out]", "-ar", "48000", "-ac", "1", w_1500
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

w_low_bal2 = os.path.join(DIR, "w_low_bal2.wav")
to_wav(os.path.join(DIR, "1s0tt6ft.mp3"), w_low_bal2, pad=0.32)
concat_master([w_low_bal2, w_1500], os.path.join(OUT, "v26_lock-voice.mp3"))
