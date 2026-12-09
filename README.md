# Sparsha

**Sparsha** is a voice-first, multi-language, mobile-first Progressive Web App (PWA) designed for blind and low-vision users. It reads printed pages from the camera (via on-demand, offline-cached Tesseract.js OCR) or typed/dictated text, converts the text into 6-dot Braille using pluggable language tables, and sends each cell over Bluetooth Low Energy (Web Bluetooth) to an ESP32 refreshable Braille device.

## Key Capabilities

- **Multi-Language with English Primary & Universal Fallback**: Powered by `react-i18next` with 11 built-in languages — English (`en`, default and always listed first), Hindi (`hi`), Telugu (`te`), Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Bengali (`bn`), Marathi (`mr`), Gujarati (`gu`), Spanish (`es`), and French (`fr`).
- **Voice-First Control**: Web Speech API (`SpeechRecognition` + `speechSynthesis`) in the selected language, with localized voice commands in every locale file and **English commands always active as a fallback**. Say `"Change language to Hindi"` from any screen to switch and hear confirmation in the new language. If no TTS voice is installed for a language, Sparsha alerts you in English and offers to switch to English.
- **On-Demand Multi-Language Camera OCR (`Scan Text`)**: Opens the rear camera with spoken guidance and runs Tesseract.js in the chosen language, with an **Auto detect (`English + chosen language`)** toggle. Language training data is downloaded only when selected and cached automatically for offline use.
- **Pluggable 6-Dot Braille Tables (`src/braille/`)**:
  - `src/braille/english.ts` — English Grade 1 6-dot Braille
  - `src/braille/bharati.ts` — Bharati 6-dot Braille for Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, and Gujarati
  - `src/braille/spanish.ts` — Spanish 6-dot Braille (ONCE)
  - `src/braille/french.ts` — French 6-dot Braille (CBFU)
  - Shared interface `textToCells(text, languageCode)` returns an array of 1-byte cells (`bits 0–5 = dots 1–6`). Missing tables gracefully fall back to English with a spoken notice.
- **Single-Cell ESP32 Web Bluetooth (`src/config/protocol.ts`)**: Connects by Nordic UART Service (`6E400001-B5A3-F393-E0A9-E50E24DCCA9E`) and device name prefix `"Sparsha"`. Sends `CLEAR_BUFFER`, chunked `APPEND_CELLS`, speed/mode settings, and `PLAY` so the ESP32 drives playback autonomously while streaming `0x80` status (`Character X of Y`) and `0x81` hardware button presses (`NEXT`, `PAUSE`, `SPEED`) back to the app.
- **Playback, Calibration, Demo Mode & Accessibility**: Huge Play/Pause, Next, Previous, Repeat, Stop & Reset controls, `300 ms–3000 ms` per-character speed slider, Auto/Manual mode switch, single-cell dot Calibration screen (individual dot test, raise/lower all, servo up/down angles per dot), built-in Sample Text & A–Z Demo modes, high-contrast themes (`Calm Dark`, `Black & Yellow`, `White & Blue`), `>= 64px` touch targets, TalkBack/VoiceOver support, haptic vibration, and last-20 history.

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in Chrome (desktop or Android) for full Web Speech and Web Bluetooth support.

## How to add a new language

Adding a new language requires only **two steps** (English remains the automatic fallback for any missing translation key, voice, OCR pack, or Braille table):

1. **Create a locale JSON file** in `src/locales/<code>.json` (for example, `src/locales/de.json`):
   - Copy `src/locales/en.json` to `src/locales/de.json`.
   - Translate the UI strings, spoken messages, per-screen `help` entries, and the `commands` voice trigger lists.
   - `src/i18n/index.ts` automatically discovers every `src/locales/*.json` file at build time via `import.meta.glob`, so no i18n registration code changes are needed.
2. **Add one line to `LANGUAGES`** in `src/config/languages.ts`:

```ts
{ code: 'de', name: 'Deutsch', englishName: 'German', bcp47: 'de-DE', ocrCode: 'deu', brailleTable: 'english', aliases: ['german', 'deutsch'] },
```

   - Set `brailleTable` to `'english'`, `'bharati'`, `'spanish'`, `'french'`, or `'none'` (if `'none'`, Sparsha informs the user by voice and safely uses the English fallback without crashing).
   - To add a dedicated Braille table for a new script, create `src/braille/<script>.ts` implementing `BrailleTable` and register it in `src/braille/brailleEngine.ts`.

## Renaming the App (One File)

All branding lives in **`src/config/app.config.ts`**:

1. Edit `APP_NAME`, `SHORT_NAME`, `TAGLINE`, or `THEME_COLOR` in `src/config/app.config.ts`.
2. **Keep `MANIFEST_ID` and `START_URL` unchanged** so installed phones update the app name in place instead of creating a second icon.
3. Run `npm run build`. Vite updates `index.html`, `manifest.webmanifest`, the welcome speech, and the About screen automatically.

## Optional Supabase History Setup

Sparsha works fully offline without Supabase. To sync the last 20 texts across devices:

1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Create the `history` table in Supabase SQL Editor:

```sql
create table if not exists public.history (
  id text primary key,
  content text not null,
  language text not null default 'en',
  source text not null default 'type',
  created_at timestamptz not null default now()
);
```

## Deploying to Netlify

`netlify.toml` is pre-configured with `npm run build`, `publish = "dist"`, SPA redirect rules, and Service Worker / manifest cache headers:

1. Push this repository to GitHub and import it in Netlify (or run `netlify deploy --prod`).
2. Optionally add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify Site Environment Variables.

## Auto-Update Flow (No Reinstall Needed)

Sparsha uses `vite-plugin-pwa` with `registerType: "autoUpdate"`, `skipWaiting: true`, and `clientsClaim: true`:

1. Bump `APP_VERSION` in `src/config/app.config.ts` and deploy.
2. Installed PWAs download the new version automatically in the background.
3. On next launch, Sparsha activates the update and announces by voice: **"App updated to the latest version."**
4. Users can also check immediately via **Settings → Check for updates**.

## Single-Cell ESP32 BLE Protocol (`src/config/protocol.ts`)

- **Service UUID**: `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` (Nordic UART)
- **Write Characteristic**: `6E400002-B5A3-F393-E0A9-E50E24DCCA9E` (max 20 bytes/write)
- **Notify Characteristic**: `6E400003-B5A3-F393-E0A9-E50E24DCCA9E`
- **Scan Filters**: Service UUID + Name prefix `"Sparsha"`

### Cell Byte Format (`0–63`)

Capital sign (`0x20`, dot 6) and Number sign (`0x3C`, dots 3-4-5-6) are emitted as separate cells; spaces are emitted as blank cells (`0x00`).

| Bit | Mask | Braille Dot |
| --- | ---- | ----------- |
| Bit 0 | `0x01` | Dot 1 (top-left) |
| Bit 1 | `0x02` | Dot 2 (mid-left) |
| Bit 2 | `0x04` | Dot 3 (bottom-left) |
| Bit 3 | `0x08` | Dot 4 (top-right) |
| Bit 4 | `0x10` | Dot 5 (mid-right) |
| Bit 5 | `0x20` | Dot 6 (bottom-right) |

### Commands (App → ESP32)

| Opcode | Command | Payload |
| ------ | ------- | ------- |
| `0x10` | `CLEAR_BUFFER` | none |
| `0x11` | `APPEND_CELLS` | up to 18 cell bytes |
| `0x20` | `PLAY` | none |
| `0x21` | `PAUSE` | none |
| `0x22` | `NEXT` | none |
| `0x23` | `PREV` | none |
| `0x24` | `REPEAT_CURRENT` | none |
| `0x25` | `STOP_AND_RESET` | none (all pins down) |
| `0x30` | `SET_SPEED` | 2 bytes big-endian (`300–3000 ms`) |
| `0x31` | `SET_MODE` | 1 byte (`0 = auto`, `1 = manual`) |
| `0x40` | `TEST_DOT` | 1 byte dot number (`1–6`) |
| `0x41` | `SHOW_CELL` | 1 cell byte (`0–63`) |
| `0x42` | `SET_ANGLES` | 3 bytes: `dot (1–6)`, `upAngle`, `downAngle` |

### Notifications (ESP32 → App)

| Opcode | Event | Payload |
| ------ | ----- | ------- |
| `0x80` | `STATUS` | `state (0 idle, 1 playing, 2 paused)` + `currentIndex (2B BE)` + `total (2B BE)` |
| `0x81` | `BUTTON` | `button (1 NEXT, 2 PAUSE, 3 SPEED)` |
