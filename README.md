# Jacobi Music TV — Virtual TV Studio

Full-stack virtual TV studio built with **React + TypeScript + Tailwind CSS** on the frontend and **Node.js / Express + SQLite (`better-sqlite3`) + Server-Sent Events (SSE) + Gemini API** on the backend.

## Features

- **Live TV Studio (`/`)**
  - Full-bleed studio backdrop with hosts placed on left, center, and right stage positions with idle animations (breathing, subtle sway, and blinking).
  - `START SHOW` plays through the broadcast rundown, spotlighting the active speaker while dimming other hosts.
  - Live subtitles and English text-to-speech via Web Speech API with unique voice pitch and rate per host.
  - Animated lower-third nameplate, dynamic wall screen (Logo, Now Playing, Visualizer, Host Close-up), and camera switcher (Wide / Close-up / Two-shot).
  - Audio player with real-time Web Audio visualizer and beat-reactive studio lights.
  - Viewer interaction: live chat, floating emoji reactions, and **"Next Track"** voting that automatically reorders the upcoming rundown.

- **Admin Control Room (`/admin`, Google Sign-In)**
  - **Live Control**: Start/pause, skip/previous, switch camera and wall screen, trigger lower-thirds, push banner messages to the studio screen, and moderate chat.
  - **Posts & News (Post System)**: Create, edit, duplicate, archive, and schedule posts (automatic background publishing every 30s), upload cover images, pick distribution channels (`Web`, `Instagram`, `TikTok`, `YouTube`, `Newsletter`, `Discord`), and **"Generate with AI"** in the selected host's voice.
  - **n8n Automation**: Outbound signed webhooks (Studio → n8n with HMAC-SHA256 and test ping), inbound scoped API keys (n8n → Studio: list/create/update posts, fetch shows, control live banner/camera), delivery logs, and one-click retry.
  - **Shows & AI**: Drag-and-drop segments, autosave, assign host/track/duration, **"Generate Script with AI"** (server-side Gemini), preview, and publish.
  - **Hosts**: CRUD, photo upload, voice settings with test button, personality prompt, and drag-and-drop stage placement.
  - **Tracks & Upload**: Upload audio files (MP3/WAV/OGG/M4A) and cover images, preview playback, and reset votes.

## Local Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Create `.env`
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Key environment variables:
- `GEMINI_API_KEY`: Your Gemini API key (used server-side only by script and post generators).
- `ADMIN_EMAIL`: Optional override for the authorized administrator Google email (defaults to `jacobimusicdk@gmail.com`).
- `PORT`: Defaults to `3000`.
- `DATABASE_PATH`: Defaults to `./data/jacobi-studio.db`.

### 3. Start the dev server
```bash
npm run dev
```
Open `http://localhost:3000` for the TV studio and `http://localhost:3000/admin` for the control room.

## Production & Docker

### Build and run locally
```bash
npm run build
npm start
```

### Build and run with Docker
```bash
docker build -t jacobi-music-tv .
docker run -p 3000:3000 \
  -e GEMINI_API_KEY=your_key \
  -e ADMIN_EMAIL=jacobimusicdk@gmail.com \
  -v jacobi_data:/app/data \
  -v jacobi_uploads:/app/uploads \
  jacobi-music-tv
```
