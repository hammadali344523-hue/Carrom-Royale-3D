# Carrom Royale 3D

A playable 3D mobile & desktop Carrom game built with React, TypeScript, Tailwind CSS, Three.js, Express, and WebSockets.

## Features

- **Game Modes**: Vs AI Robot (`Easy`, `Medium`, `Hard`), Local Pass & Play (`1v1` & `2v2`), Online Multiplayer Rooms via 6-character code or `?room=CODE` invite link (`1v1` & `2v2`), Interactive Tutorial, and Free Practice.
- **Authentic Carrom Physics & Rules**: 19-piece hexagonal break rack, Queen pocket & cover rules, striker pocket fouls with center penalty return, baseline overlap validation, swept-circle aiming guide, and 1-board / Best-of-3 / 25-point scoring.
- **54 Skins with Live 3D Preview**: 24 Carrom board skins, 20 player/striker skins, and 10 background room themes.
- **Audio, Haptics & Multi-Language**: Procedural Web Audio synthesizer, `navigator.vibrate` haptics, Graphics Quality settings, and translations for English, Hindi, Spanish, French, and Arabic.
- **Compliant Rewarded Ad Config**: Editable in `src/config/ads.ts`. Only doubles coins when the ad provider confirms completion; otherwise awards the normal match reward.

## Setup & Scripts

```bash
npm install
npm run dev       # Starts Express + WebSocket + Vite server on port 3000
npm run lint      # Runs TypeScript type-checking
npm run build     # Builds production frontend bundle into dist/
npm run start     # Runs server.ts directly with Node
npx --yes tsx --test src/game/carrom.test.ts
```

## Configuration Notes

- **Rewarded Ad Links**: Update `AD_CONFIG.links` or `AD_CONFIG.enabled` in `src/config/ads.ts`.
- **Optional Genie 4 Live World Explorer**: Requires a paid `GEMINI_API_KEY` set in the server environment (for `/api/genie/session`).
