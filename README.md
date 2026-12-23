# OopsMath — Mental Math, Daily Puzzles & Live 1v1 Speed Duels

A zero-ad, zero-paywall, mobile-first Progressive Web App (PWA) built with React (Vite + TypeScript), Tailwind CSS, Framer Motion, Recharts, Zustand, and an optional Express + Socket.io + MongoDB realtime backend (with automatic localStorage/JSON offline fallback).

## Features
- **Deep Obsidian Glassmorphism UI:** `#0A0D14` base, `#111622` elevated glass cards, Electric Cyan (`#38BDF8`), Amber/Gold (`#F59E0B`), Emerald (`#10B981`), and Coral (`#EF4444`) accents. `Inter` + `JetBrains Mono` (`tabular-nums`).
- **5 Deterministic Daily Puzzles (Resets 12:00 AM IST):**
  1. **Math Maze:** 5×5 checkerboard grid evaluated left-to-right (tap or drag path).
  2. **Cross Math:** 3×3 BODMAS/PEMDAS crossword with drag/tap number bank & live emerald row/column checks.
  3. **Mini Sudoku:** Daily alternating 4×4 / 6×6 grid (plus manual toggle) with Notes mode & conflict alerts.
  4. **KenKen:** 4×4 cage math puzzle with thick cage borders, live cage checks, and Notes mode.
  5. **Pattern Flash:** 3 visual tile recall rounds + 2 arithmetic sequence rounds.
- **Competitive Arena:**
  - Live 1v1 Speed Duels (60s Blitz or First to 15) across Addition, Subtraction, Multiplication, Division, Squares/Cubes, Percentages, and Mixed.
  - Friend Rooms with short codes and one-tap **Share on WhatsApp** invites (`?room=XXXXXX`).
  - Elo Rating & Rank Tiers (`Bronze → Silver → Gold → Platinum → Diamond → Grandmaster`) with animated `+Elo` / `-Elo` results.
  - Elo-matched AI Bot, Local Split-Screen Pass & Play, Quick Practice, and Endless Rush.
- **Gamification & Social:** Daily streaks, 7d/30d heatmap, Streak Shield shop, Coins/XP/Levels, 10 Milestone Badges, Leaderboards, Recharts Analytics Dashboard, and Wordle-style WhatsApp Result Cards.
- **PWA Offline Ready:** Includes `manifest.json`, custom `192×192` & `512×512` icons, and `sw.js`.

## Running Locally

### Frontend (works standalone in offline/solo/bot mode)
```bash
npm install
npm run dev
```

### Realtime Backend (optional live 1v1 rooms & MongoDB persistence)
```bash
cd server
npm install
cp .env.example .env
npm start
```
If `MONGODB_URI` is not available, the server automatically falls back to `server-data.json` so live Socket.io duels and REST leaderboards work out of the box.

### Production Build
```bash
npm run build
npm run preview
```
