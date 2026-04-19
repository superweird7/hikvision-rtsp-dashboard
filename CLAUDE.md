# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Backend
```bash
cd backend
npm install          # Install dependencies
npm run dev          # Development with auto-reload (node --watch)
npm start            # Production mode
```

### Frontend
```bash
cd frontend
npm install          # Install dependencies
npm run dev          # Development server (Vite, port 3000)
npm run build        # Production build
npm run preview      # Preview production build
```

### Running the Full Stack
Start both servers simultaneously:
1. Backend runs on `http://localhost:3001`
2. Frontend runs on `http://localhost:3000` (proxies API/streams to backend)

## Architecture

### Overview
RTSP CCTV Dashboard that converts RTSP camera streams to HLS for browser playback. The backend spawns FFmpeg processes to transcode RTSP streams, while the frontend displays them in a configurable grid layout.

### Backend (`backend/`)
- **server.js**: Express server (port 3001) with REST API for cameras and groups. Serves HLS segments from `backend/streams/`. Configuration persisted in `backend/config.json`.
- **ffmpeg-manager.js**: Manages FFmpeg child processes. Converts RTSP to HLS with auto-restart on failure (max 5 attempts). Each camera gets its own directory under `streams/{camera-id}/`.

**RTSP URL Format** (Hikvision compatible):
```
rtsp://{user}:{pass}@{ip}:{port}/Streaming/Channels/{channel}{01|02}
```
- `01` = main stream (HD), `02` = substream (SD)

### Frontend (`frontend/`)
React + Vite + Tailwind CSS application.

- **App.jsx**: Root component managing cameras, groups, stream status, layout selection, and selected cameras state. Polls `/api/streams/status` every 3 seconds.
- **CameraView.jsx**: Individual camera display using hls.js for HLS playback. Handles HD/SD switching with auto-fallback to SD if HD fails.
- **CameraGrid.jsx**: Renders cameras in configurable grid layouts (1x1, 2x2, 3x3, 4x4).
- **Sidebar.jsx**: Camera list, groups, and layout controls.

### Data Flow
1. User adds camera via modal → POST `/api/cameras` → saved to config.json
2. Backend starts FFmpeg process → writes HLS to `streams/{id}/index.m3u8`
3. Frontend fetches camera list → creates CameraView for selected cameras
4. CameraView uses hls.js to load `http://localhost:3000/streams/{id}/index.m3u8` (proxied to backend)

### API Endpoints
- `GET/POST /api/cameras` - List/add cameras
- `PUT/DELETE /api/cameras/:id` - Update/delete camera
- `GET/POST /api/groups` - List/add groups
- `PUT/DELETE /api/groups/:id` - Update/delete group
- `GET /api/streams/status` - FFmpeg process status
- `POST /api/streams/:id/start|stop|restart` - Control individual streams
- `POST /api/streams/start-all|stop-all` - Bulk stream control

## Requirements
- FFmpeg must be installed and available in PATH
- Cameras must be RTSP-compatible (configured for Hikvision URL format)
