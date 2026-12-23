# Deploying OopsMath as a Phone-Installable App (WhatsApp Ready)

To install **OopsMath** on Android/iOS phones and share it on WhatsApp, it needs a public **HTTPS** URL.

---

## Option 1 — Single-URL Deploy on Render (Recommended: Frontend + Live 1v1 Server Together)

1. Push this folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** (or **Web Service**) and select your repo.
   - Render detects `render.yaml` automatically!
   - Build Command: `npm install && npm run build && npm --prefix server install --omit=dev`
   - Start Command: `node server/index.js`
3. *(Optional)* Add a `MONGODB_URI` environment variable (free tier MongoDB Atlas) so leaderboards & match history persist across restarts. Without it, OopsMath still runs smoothly using its JSON fallback store.
4. Once deployed, Render gives you a free HTTPS URL like `https://oopsmath.onrender.com`.

**That single URL serves:**
- The full installable PWA (`manifest.json`, Service Worker, offline daily puzzles)
- Live 1v1 Socket.io duels & friend rooms over secure WSS
- Rich WhatsApp link preview card (`og-image.png`)

---

## Option 2 — Static PWA on Vercel (Fastest, Free, Always-On)

1. Import the GitHub repo into [vercel.com](https://vercel.com) (`vercel.json` is already included).
2. Click **Deploy** — daily puzzles, AI Bot duels, Pass & Play, Quick Practice, Streaks, Badges, and WhatsApp sharing all work immediately offline and online!
3. *(Optional)* To connect live human-vs-human rooms later, deploy `server/` to Render/Railway and set `VITE_SERVER_URL` in Vercel.

---

## Installing OopsMath on Your Phone & Sharing on WhatsApp

### Android (Chrome)
1. Open your HTTPS OopsMath URL in Chrome.
2. Tap the **Install** banner at the top (or Chrome menu `⋮` → **Install app**).
3. OopsMath appears on your home screen with its own icon and launches fullscreen offline.

### iPhone / iPad (Safari)
1. Open your HTTPS OopsMath URL in Safari.
2. Tap **Share** (`□↑`) → **Add to Home Screen** → **Add**.

### Sharing on WhatsApp
- Tap **Share App (WA)** in the Profile tab (or **WhatsApp** on any daily puzzle / duel result card).
- Friends receive a clickable link with the OopsMath preview card and can install it in 2 taps — **no app store needed, zero warnings**.

### Optional: Native Android `.apk`
Once live on HTTPS, paste your OopsMath URL into [pwabuilder.com](https://www.pwabuilder.com) → **Package for Stores** → **Android** to generate a signed `.apk` / `.aab` in ~60 seconds.
