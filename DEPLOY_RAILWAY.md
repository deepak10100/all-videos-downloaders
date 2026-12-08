# Railway.app Par Deploy Karne Ka Guide (AllVideoSaver v1.2.1)

Is ZIP (`allvideosaver-railway.zip`) me **single-container production `Dockerfile`** included hai jise **Railway automatically detect karke build karta hai** — zero extra config needed!

> **Note (`railway.json` kyun nahi hai?):** Railway ne naye services ke liye purana `railway.json` Config-as-Code deprecate kar diya hai. Root par capital `D` wala `Dockerfile` hone par Railway seedha Docker build karta hai bina kisi deprecation warning ke.

### Container Me Kya-Kya Pre-Installed Milta Hai
- **Node.js 22 LTS** (`node:22-bookworm-slim` — `yt-dlp` EJS JS runtime requirement satisfy karta hai)
- **Built React/Vite Frontend** (13 SEO routes + SSR meta tags + sitemap + robots.txt)
- **System FFmpeg** (HD/2K/4K merge + universal **AAC-LC** audio + direct **MP3/M4A** extraction)
- **Latest `yt-dlp[default,curl-cffi]`** (`yt-dlp-ejs` solver + Chrome TLS impersonation)
- **Built-in loopback `bgutil-ytdlp-pot-provider` v2.0.2** (`127.0.0.1:4416` — YouTube PO Tokens auto-mint karta hai)
- **Railway-friendly Env Vars:** `COOKIES_TEXT` (raw paste, bina base64!), `COOKIES_BASE64`, `/app/secrets/cookies.txt` (Volume), aur **`YOUTUBE_PROXY`** (sirf YouTube traffic proxy se, IG/FB/TT direct!)

---

## Method 1: GitHub Se Deploy Karo (Recommended)

1. **`allvideosaver-railway.zip`** ko unzip karo.
2. Apne GitHub repo me **`allvideosaver/` ke andar ki saari files** push karo (`Dockerfile`, `docker-entrypoint.sh`, `package.json`, `server/`, `client/` — dhyan rahe `Dockerfile` repo ke **root** par ho!).
   ```bash
   cd allvideosaver
   git init
   git add .
   git commit -m "Deploy AllVideoSaver v1.2.1 on Railway"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/allvideosaver.git
   git push -u origin main
   ```
3. **https://railway.com/new** par jao → **Deploy from GitHub repo** → apna repo select karo → **Deploy Now**.
   *(Railway root `Dockerfile` detect karke ~2–3 min me build complete kar dega.)*
4. Service open karo → **Settings** tab me:
   - **Networking → Public Networking → Generate Domain** par click karo.
     *(Agar port puche to `10000` ya jo `PORT` variable aapne set kiya ho woh choose karo — server automatically Railway ke `PORT` env var par `0.0.0.0` bind karta hai!)*
   - **Deploy → Healthcheck Path** me daalo: **`/api/health`** (Timeout: `120` sec).
5. **Variables** tab me add karo:
   ```
   NODE_ENV=production
   ```
   *(Optional custom domain ke baad: `SITE_URL=https://yourdomain.com` bina trailing slash ke.)*

---

## Method 2: Bina GitHub Ke Seedha Railway CLI Se Deploy

Agar GitHub push nahi karna to apne PC terminal se directly deploy kar sakte ho:
```bash
npm i -g @railway/cli
cd allvideosaver
railway login
railway init
railway up
railway domain
```

---

## Deploy Verify Karo

Live URL milne ke baad browser me open karo:
`https://<your-service>.up.railway.app/api/health`

Yeh dikhna chahiye:
```json
{
  "ok": true,
  "version": "1.2.1",
  "engine": {
    "ytdlpAvailable": true,
    "ffmpegAvailable": true,
    "jsRuntime": "node-22.x.x",
    "ejsAvailable": true,
    "impersonationReady": true,
    "potPluginAvailable": true,
    "potServerReady": true,
    "cookiesLoaded": false,
    "cookiesSource": "none",
    "youtubeProxySet": false,
    "globalProxySet": false
  }
}
```

---

## YouTube Bot Check (`AUTH_REQUIRED`) Aaye To Railway Par Fix Kaise Karein

> **Honest Note:** Railway bhi cloud datacenter IPs use karta hai — kabhi direct + built-in PO token se YouTube chal jaata hai, aur kabhi YouTube `"Sign in to confirm you're not a bot"` dikha deta hai. Agar aaye to neeche dono options me se koi ek set karo:

### Option A: `COOKIES_TEXT` Variable (Free — Sabse Aasaan, Bina Base64!)
**CRITICAL:** Normal daily browser tab se cookies export mat karna warna YouTube kuch ghanton me rotate/expire kar deta hai. **Incognito method** use karo:
1. **Firefox** (recommended) ya Chrome me *Get cookies.txt LOCALLY* extension install karke **Private/Incognito** me allow karo.
2. Naya **Private / Incognito window** kholo aur kisi **secondary/dedicated Google account** se YouTube login karo *(apna main personal account mat use karna)*.
3. Usi tab me **`https://www.youtube.com/robots.txt`** open karo (koi aur YouTube tab open mat rakho).
4. Extension se Netscape format **`cookies.txt`** export karo.
5. **Sign out MAT karna — seedha Incognito window band kar do!**
6. Railway Service → **Variables → New Variable**:
   - **Name:** `COOKIES_TEXT`
   - **Value:** `cookies.txt` ka poora content **Raw Editor** me paste karo → **Save / Redeploy**.
   - `/api/health` me ab **`"cookiesLoaded": true, "cookiesSource": "env"`** dikhega!
   *(Alternative: `COOKIES_BASE64` env var, ya Railway Volume `/app/secrets` par `cookies.txt` rakho.)*

### Option B: `YOUTUBE_PROXY` (Public Website Ke Liye Permanent Fix!)
Railway Service → **Variables → New Variable**:
- **Name:** `YOUTUBE_PROXY`
- **Value:** `http://USERNAME:PASSWORD@RESIDENTIAL_PROXY_HOST:PORT` (rotating **residential/ISP** proxy — normal datacenter VPN/proxy kaam nahi karta).
- **Benefit:** Sirf **YouTube** traffic proxy se jaayega; **Instagram, Facebook, aur TikTok** direct chalenge taaki aapka proxy per-GB bill kam rahe!
- `/api/health` me **`"youtubeProxySet": true`** dikhega *(actual URL/password kabhi expose ya log nahi hota)*.

---

## Extra Railway Tuning Variables (Optional)
| Variable | Default | Use |
|---|---|---|
| `SITE_URL` | auto | Custom domain (e.g. `https://allvideosaver.com`) for `sitemap.xml`, `robots.txt`, OG tags |
| `POT_MAX_HEAP_MB` | `192` | `bgutil` PO token server RAM cap (Hobby 8 GB plan par `256`–`384` kar sakte ho) |
| `DISABLE_POT_SERVER` | `0` | `1` karo agar local PO token server band karke ~60 MB RAM bachani ho |
| `YTDLP_FORCE_IPV4` | `0` | `1` karo agar IPv6 DNS/socket timeout aaye |
| `YTDLP_PROXY` | unset | Sabhi platforms (YT + IG + FB + TT) ko ek proxy se route karne ke liye |

## Troubleshooting
- Kisi video par error aaye to error card me **`Technical details` → `Copy error`** dabao, ya Railway **Deploy Logs** me `[/api/info]` line dekho.
- `yt-dlp` ko latest rakhne ke liye har mahine Railway dashboard me **Redeploy** kar do (ya `Dockerfile` me fresh build chala do).
