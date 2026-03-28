# HomeBase OS — PWA Setup Guide

## Quick Start (GitHub Pages)

1. **Create the repo:**
   - Go to https://github.com/new
   - Name it `llbpll-netizen.github.io` (for your main GitHub Pages site)
   - Or name it `homebase` (will be at `llbpll-netizen.github.io/homebase`)

2. **Upload these files to the repo root:**
   ```
   index.html
   manifest.json
   sw.js
   offline.html
   icons/
     icon-192.svg  (replace with .png for production)
     icon-512.svg  (replace with .png for production)
   ```

3. **Update the Apps Script URL:**
   - Open `index.html`
   - Replace `YOUR_APPS_SCRIPT_DEPLOYMENT_URL` with your actual web app URL
   - It looks like: `https://script.google.com/macros/s/AKfycb.../exec`

4. **Enable GitHub Pages:**
   - Go to repo Settings → Pages
   - Source: Deploy from a branch
   - Branch: `main` / root
   - Save

5. **Install as PWA:**
   - Visit your site on your phone
   - iOS: Tap Share → Add to Home Screen
   - Android: Tap the browser menu → Install app

## Icon Setup
The included SVG icons are placeholders. For production:
- Use https://realfavicongenerator.net/ to generate proper PNG icons
- Replace the SVG files with PNG files
- Update `manifest.json` to reference `.png` instead of `.svg`

## What This Gives You
- **Home screen icon** — Launch HomeBase like a native app
- **Offline support** — See your last-cached data when offline
- **No address bar** — Full-screen standalone experience
- **Push notifications** (future) — Overdue task reminders
- **Fast cold start** — Service worker caches the shell

## Architecture
```
[Phone/Desktop] → [GitHub Pages PWA Shell] → [iframe] → [Apps Script Web App]
                   ↓                                      ↓
              Service Worker                         Google Sheets DB
              (offline cache)                        (primary storage)
```

The PWA is a thin wrapper. All logic stays in Apps Script.
Your data never leaves Google's infrastructure.
