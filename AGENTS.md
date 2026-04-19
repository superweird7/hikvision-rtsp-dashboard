# Repository Guidelines

## Project Structure & Module Organization
This repository is split into two Node.js apps:
- `frontend/`: React + Vite + Tailwind UI (`src/App.jsx`, `src/components/*`, `src/index.css`).
- `backend/`: Express API and FFmpeg orchestration (`server.js`, `ffmpeg-manager.js`, `config.json`).
- `backend/streams/`: generated HLS output (`{camera-id}/index.m3u8`, `.ts` segments); treat as runtime data, not source.

Keep UI logic in `frontend/src/components/` and API/stream control logic in `backend/`.

## Build, Test, and Development Commands
Run commands from each package directory.

```bash
cd backend
npm install
npm run dev      # run API with Node watch mode on :3001
npm start        # production-style backend run
```

```bash
cd frontend
npm install
npm run dev      # Vite dev server on :3000 (proxies backend)
npm run build    # production build
npm run preview  # preview built frontend
```

## Coding Style & Naming Conventions
- Use 2-space indentation across JS/JSX.
- Match local module style:
  - `frontend/` uses ES modules, no semicolons, functional React components.
  - `backend/` uses CommonJS with semicolons.
- Component/file naming:
  - React components: `PascalCase` (e.g., `CameraGrid.jsx`).
  - Utility/runtime files: `kebab-case` or lowercase (e.g., `ffmpeg-manager.js`).
- Prefer small, focused functions and keep camera/stream IDs consistent (`cam<number>`, `group<number>`).

## Testing Guidelines
There is currently no automated test suite configured in either package.
- Validate changes with manual smoke checks:
  - start backend and frontend,
  - add/edit/delete a camera,
  - confirm HLS playback and stream restart behavior,
  - verify group and layout selection flows.
- If adding tests, place frontend tests under `frontend/src/__tests__/` and backend tests under `backend/__tests__/`.

## Commit & Pull Request Guidelines
Git history is not available in this workspace snapshot, so follow Conventional Commits:
- `feat: add stream auto-retry toggle`
- `fix: prevent stale stream status in sidebar`

PRs should include:
- clear summary and scope,
- linked issue/task,
- validation steps performed,
- UI screenshots/GIFs for frontend changes,
- notes for config or migration impacts.

## Security & Configuration Tips
- Do not commit real camera credentials or internal IPs in `backend/config.json`.
- Keep FFmpeg installed locally and available on `PATH`.
- Exclude generated stream artifacts (`backend/streams/`) from commits unless explicitly required.
