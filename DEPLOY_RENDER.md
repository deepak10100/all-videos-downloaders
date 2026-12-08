# Render.com Complete Setup Guide — AllVideoSaver v1.3.0

Yeh package **100% Render.com ke liye optimized** hai. Isme **Pure Node.js `youtubei.js@18.3.0` (Primary YouTube Engine)** + **`yt-dlp` (Automatic Fallback + Instagram/Facebook/TikTok)** dono included hain!

### Docker Container Me Kya-Kya Pre-Installed Hai
- **Pure Node.js YouTube Engine (`youtubei.js@18.3.0` + `undici`, NEW in `v1.3.0`):** YouTube metadata (`~100–600 ms`, **~10× faster**) aur downloads (**2 MB chunked HTTP Range streaming, ~2 MB RAM!**) seedha Express Node process ke andar chalte hain — **zero Python spawn, zero EJS subprocess, zero `[TIMEOUT]` on Render Free Tier `0.1 vCPU`!** Automatic cookies (`SAPISIDHASH`) & `YOUTUBE_PROXY` support. *(Override via `YOUTUBE_ENGINE=auto|youtubei|ytdlp`.)*
- **Node.js 22 LTS** (`node:22-bookworm-slim`)
- **React/Vite Production Frontend** (13 SEO routes, SSR meta tags, JSON-LD, `sitemap.xml`, `robots.txt`, `og-image.png`, 98s fetch timeout + slow-server progress note)
- **System FFmpeg** (instant lossless remux for H.264 + AAC-LC video+audio + universal **AAC-LC** audio + direct **MP3/M4A** extraction, zero `ffprobe` dependency)
- **Latest `yt-dlp[default,curl-cffi]` Fallback** (Instagram, Facebook, TikTok + SABR-only YouTube fallback, `tv_downgraded,tv_samsung` fast cookie path, persistent `--cache-dir`, `42s` attempt timeout, POSIX process-group cleanup)
- **Built-in loopback `bgutil-ytdlp-pot-provider` v2.0.2** (`127.0.0.1:4416`, `POT_MAX_HEAP_MB=160` — Render Free Tier 512 MB RAM safe!)
- **Smart Auto-Converting Cookies Loader:** Netscape `cookies.txt` **AUR** Cookie-Editor **JSON** dono automatically detect & normalize karta hai (missing `# Netscape` header, BOM, Windows CRLF, escaped `\n` sab auto-fix!), aur **invalid file par crash nahi hota**!
- **YouTube-Only Proxy (`YOUTUBE_PROXY`):** Sirf YouTube ko residential proxy se bhejta hai — **Instagram, Facebook, aur TikTok direct** chalenge (proxy bandwidth bachta hai!).
- **Self-Check `/api/health` Endpoint:** Directly batata hai `youtubeNodeEngine: "youtubei.js@18.3.0"`, `renderYoutubeReady: true/false`, `cookies.youtubeAuth: true/false`, aur `hints`.

> **Tip (Render Free Tier 512 MB RAM):** Optional `DISABLE_POT_SERVER=1` set karne par `bgutil` off ho jaata hai (~150 MB extra RAM free), jabki **`youtubei.js@18.3.0`** + `tv_downgraded,tv_samsung` fallback smoothly chalte rehte hain!
> **Honest Note (YouTube Cloud IP):** Koi bhi Node ya Python library Render ke datacenter IP ko YouTube se chhupa nahi sakti — isliye Render par `AUTH_REQUIRED` ("Sign in to confirm you're not a bot") aane par **`COOKIES_BASE64` / `COOKIES_TEXT` / `cookies.txt`** ya **`YOUTUBE_PROXY`** zaroori rehta hai (`youtubei.js` wahi existing env vars automatically read kar leta hai!).

---

## Step 1: GitHub Push & Render Deploy / Redeploy

1. **`allvideosaver-render.zip`** download karke **unzip** karo.
2. Apne GitHub repo me **`allvideosaver/` folder ke andar ki saari files** push/update karo (`Dockerfile`, `docker-entrypoint.sh`, `render.yaml`, `package.json`, `server/`, `client/` — dhyan rahe `Dockerfile` repo ke **root** par ho!).
   ```bash
   cd allvideosaver
   git init
   git add .
   git commit -m "Deploy AllVideoSaver v1.3.0 (youtubei.js Node engine)"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/allvideosaver.git
   git push -u origin main
   ```
3. **https://dashboard.render.com** par jao:
   - **Naya deploy:** **New +** → **Blueprint** → apna GitHub repo select karo → **Apply** *(automatically `render.yaml` + `Dockerfile` detect ho jaayega)*.
   - **Existing Render service update:** apni Service kholo → **Manual Deploy** → **Clear build cache & deploy**.
     *(Make sure **Settings → Runtime** `Docker` hai. Agar galti se `Node` runtime chal raha ho, to Blueprint se Docker service banao taaki Node 22 + FFmpeg + `bgutil` PO Token server teeno chalein!)*

---

## Step 2: YouTube `AUTH_REQUIRED` Fix — Render Par `cookies.txt` Add Karo

Render ke shared cloud IPs par YouTube `"Sign in to confirm you're not a bot"` (`AUTH_REQUIRED`) dikhaata hai. Ise fix karne ke liye **Incognito method** use karo *(normal daily browser tab ki cookies YouTube kuch ghanton me rotate/expire kar deta hai!)*:

> **Security Rule:** Hamesha ek **secondary/extra Google account** use karo (main personal account nahi), aur `cookies.txt` kabhi GitHub par commit mat karna.

1. PC browser (**Firefox** recommended, ya Chrome) me **koi ek** extension install karo:
   - **`Get cookies.txt LOCALLY`** *(Netscape `.txt` format — recommended)*, **YA**
   - **`Cookie-Editor`** *(JSON format — `v1.2.2` automatically Netscape me convert kar dega!)*
2. Browser ke **Extensions settings** me jao aur extension ke liye **Allow in Incognito / Run in Private Windows** ON karo.
3. Naya **Incognito / Private window** kholo (`Ctrl+Shift+N` Chrome / `Ctrl+Shift+P` Firefox).
4. **`https://www.youtube.com`** open karke apne **secondary Google account** se **Sign In** karo.
5. Sign in hone ke baad **usi tab me** open karo:
   **`https://www.youtube.com/robots.txt`** *(koi aur YouTube tab khula mat rakho)*.
6. Extension icon click karo → **Export** karo (`cookies.txt` ya JSON copy karo).
7. **Sign out MAT karna — seedha Incognito window `X` dabakar band kar do!**
8. **Render Dashboard** → apni Service → **Environment** tab:
   - **Option A (Recommended — Secret File):**
     - **Secret Files → Add Secret File**
     - **Filename:** `cookies.txt`
     - **Contents:** exported cookies ka poora text paste karo → **Save, rebuild, and deploy**.
     *(Auto-mounted at `/etc/secrets/cookies.txt`.)*
   - **Option B (Environment Variable — agar Secret File option na dikhe):**
     - **Environment Variables → Add Environment Variable**
     - **Key:** `COOKIES_TEXT`
     - **Value:** exported cookies (Netscape ya JSON) paste karo → **Save Changes**.
   - **Option C:** `COOKIES_BASE64` (base64-encoded `cookies.txt`).

*(Bonus: Agar Instagram private/licensed-audio Reels ke liye cookies add karni hon to usi `cookies.txt` me `instagram.com` cookies bhi append kar sakte ho!)*

---

## Step 3: 5-Second Health Check Verify Karo

Deploy **Live** hone ke baad browser me open karo:
**`https://<your-app>.onrender.com/api/health`**

Sab sahi hone par yeh dikhna chahiye:
```json
{
  "ok": true,
  "version": "1.2.2",
  "renderYoutubeReady": true,
  "engine": {
    "ytdlpAvailable": true,
    "ffmpegAvailable": true,
    "jsRuntime": "node-22.x.x",
    "ejsAvailable": true,
    "impersonationReady": true,
    "potPluginAvailable": true,
    "potServerReady": true,
    "cookiesLoaded": true,
    "cookiesSource": "secret",
    "cookies": {
      "loaded": true,
      "validFormat": true,
      "convertedFromJson": false,
      "cookieCount": 42,
      "youtube": true,
      "youtubeAuth": true
    },
    "youtubeProxySet": false,
    "globalProxySet": false
  },
  "hints": []
}
```
Agar **`hints` empty nahi hai**, to jo line wahan likhi ho wahi exact cheez fix karni hai!
- `validFormat: false` → galat text copy hua; dubara `Get cookies.txt LOCALLY` ya `Cookie-Editor` se export karke paste karo.
- `loaded: true, youtubeAuth: false` → logged-out cookies export hui hain (ya expiry beet chuki hai); Incognito me **YouTube Sign In** karke dubara export karo.

---

## Step 4 (Optional — Permanent Fix for Public/Heavy Traffic): `YOUTUBE_PROXY`

Agar `cookies.youtubeAuth: true` aur `potServerReady: true` hone ke **baad bhi** YouTube Render ke IP ko hard-block kare (ya aap public SEO site chala rahe ho), to Render **Environment Variables** me add karo:
```
YOUTUBE_PROXY=http://USERNAME:PASSWORD@RESIDENTIAL_PROXY_HOST:PORT
```
- **Sirf rotating residential / ISP proxy** use karo (normal datacenter VPN/proxy YouTube block kar deta hai).
- **Money Saver:** `YOUTUBE_PROXY` se **sirf YouTube** requests proxy par jaati hain; **Instagram, Facebook, aur TikTok direct** (0 proxy GB) chalte hain!
- `/api/health` me `"youtubeProxySet": true` dikhega *(password/URL kabhi expose ya log nahi hota)*.

---

## All Supported Render Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `production` | Production mode |
| `HOST` | `0.0.0.0` | Bind all interfaces |
| `POT_MAX_HEAP_MB` | `160` | `bgutil` PO token server RAM cap (512 MB Free Tier safe) |
| `DISABLE_POT_SERVER` | `0` | `1` set karo agar ~60 MB extra RAM chahiye (heavy 4K merges par) |
| `COOKIES_TEXT` | unset | Raw Netscape `cookies.txt` **ya** Cookie-Editor JSON paste |
| `COOKIES_BASE64` | unset | Base64-encoded `cookies.txt` |
| `YOUTUBE_PROXY` | unset | YouTube-only residential proxy (`http://user:pass@host:port`) |
| `YTDLP_PROXY` | unset | Global proxy (YouTube + IG + FB + TikTok) |
| `YTDLP_FORCE_IPV4` | `0` | `1` set karo agar IPv6 DNS timeout aaye |
| `SITE_URL` | auto | Custom domain (`https://yourdomain.com`) for `sitemap.xml`, `robots.txt`, canonical & OG tags |

---

## Custom Domain & SEO Setup (Google Search Console)
1. Render Dashboard → **Settings → Custom Domains** → apna domain connect karo.
2. **Environment** tab me add karo: `SITE_URL=https://yourdomain.com` *(bina trailing slash ke)*.
3. Verify karo: `/sitemap.xml`, `/robots.txt`, `/og-image.png`, `/site.webmanifest`.
4. Google Search Console me submit karo: `https://yourdomain.com/sitemap.xml`.

## Extra Tips for Render Free Tier
- **Cold start:** 15 min idle ke baad Render Free Tier sleep hota hai (~30–50 sec wake-up). Pehli request par timeout aaye to **Try Again** dabao.
- **Region change:** Agar koi specific video `GEO_BLOCKED` de, to `render.yaml` me `region: singapore` ki jagah `frankfurt`, `oregon`, `ohio`, ya `virginia` try kar sakte ho.
- **Native Node (without Docker):** Agar kabhi Native Node use karo to `NODE_VERSION=22`, Build `bash render-build.sh`, Start `node server/index.js` rakho *(built-in PO token server sirf Docker me auto-start hota hai)*.
- **Monthly refresh:** Har 3–4 weeks me **Manual Deploy → Clear build cache & deploy** run kar do taaki `yt-dlp` latest version par rahe.
