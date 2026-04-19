const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const FFmpegManager = require('./ffmpeg-manager');

const app = express();
const PORT = 3001;

const CONFIG_PATH = path.join(__dirname, 'config.json');
const STREAMS_DIR = path.join(__dirname, 'streams');

app.use(cors());
app.use(express.json());

app.use('/streams', express.static(STREAMS_DIR, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.m3u8')) {
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-cache');
    } else if (filePath.endsWith('.ts')) {
      res.setHeader('Content-Type', 'video/mp2t');
    }
  }
}));

const ffmpegManager = new FFmpegManager(STREAMS_DIR);

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    const defaultConfig = { cameras: [], groups: [] };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
    return defaultConfig;
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

app.get('/api/cameras', (req, res) => {
  const config = loadConfig();
  const cameras = config.cameras.map(cam => ({
    ...cam,
    password: undefined
  }));
  res.json(cameras);
});

app.get('/api/cameras/full', (req, res) => {
  const config = loadConfig();
  res.json(config.cameras);
});

app.post('/api/cameras', (req, res) => {
  const config = loadConfig();
  const camera = {
    id: `cam${Date.now()}`,
    name: req.body.name,
    ip: req.body.ip,
    port: req.body.port || 554,
    username: req.body.username,
    password: req.body.password,
    channel: req.body.channel || 1,
    substream: req.body.substream !== false
  };

  config.cameras.push(camera);
  saveConfig(config);

  ffmpegManager.startStream(camera);

  res.json({ ...camera, password: undefined });
});

app.put('/api/cameras/:id', (req, res) => {
  const config = loadConfig();
  const index = config.cameras.findIndex(c => c.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Camera not found' });
  }

  const oldCamera = config.cameras[index];
  const updatedCamera = {
    ...oldCamera,
    name: req.body.name || oldCamera.name,
    ip: req.body.ip || oldCamera.ip,
    port: req.body.port || oldCamera.port,
    username: req.body.username || oldCamera.username,
    password: req.body.password || oldCamera.password,
    channel: req.body.channel || oldCamera.channel,
    substream: req.body.substream !== undefined ? req.body.substream : oldCamera.substream
  };

  config.cameras[index] = updatedCamera;
  saveConfig(config);

  ffmpegManager.updateCamera(updatedCamera);
  ffmpegManager.restartStream(updatedCamera);

  res.json({ ...updatedCamera, password: undefined });
});

app.delete('/api/cameras/:id', (req, res) => {
  const config = loadConfig();
  const index = config.cameras.findIndex(c => c.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Camera not found' });
  }

  ffmpegManager.stopStream(req.params.id);

  config.cameras.splice(index, 1);
  config.groups.forEach(group => {
    group.cameras = group.cameras.filter(id => id !== req.params.id);
  });
  saveConfig(config);

  res.json({ success: true });
});

app.get('/api/groups', (req, res) => {
  const config = loadConfig();
  res.json(config.groups);
});

app.post('/api/groups', (req, res) => {
  const config = loadConfig();
  const group = {
    id: `group${Date.now()}`,
    name: req.body.name,
    cameras: req.body.cameras || []
  };

  config.groups.push(group);
  saveConfig(config);

  res.json(group);
});

app.put('/api/groups/:id', (req, res) => {
  const config = loadConfig();
  const index = config.groups.findIndex(g => g.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Group not found' });
  }

  config.groups[index] = {
    ...config.groups[index],
    name: req.body.name || config.groups[index].name,
    cameras: req.body.cameras || config.groups[index].cameras
  };
  saveConfig(config);

  res.json(config.groups[index]);
});

app.delete('/api/groups/:id', (req, res) => {
  const config = loadConfig();
  const index = config.groups.findIndex(g => g.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Group not found' });
  }

  config.groups.splice(index, 1);
  saveConfig(config);

  res.json({ success: true });
});

app.get('/api/streams/status', (req, res) => {
  res.json(ffmpegManager.getAllStatus());
});

// On-demand stream request - called by frontend when viewing a camera
app.post('/api/streams/:id/request', (req, res) => {
  const success = ffmpegManager.requestStream(req.params.id);
  if (success) {
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Camera not found' });
  }
});

app.post('/api/streams/:id/start', (req, res) => {
  const config = loadConfig();
  const camera = config.cameras.find(c => c.id === req.params.id);

  if (!camera) {
    return res.status(404).json({ error: 'Camera not found' });
  }

  ffmpegManager.startStream(camera);
  res.json({ success: true });
});

app.post('/api/streams/:id/stop', (req, res) => {
  ffmpegManager.stopStream(req.params.id);
  res.json({ success: true });
});

app.post('/api/streams/:id/restart', (req, res) => {
  const config = loadConfig();
  const camera = config.cameras.find(c => c.id === req.params.id);

  if (!camera) {
    return res.status(404).json({ error: 'Camera not found' });
  }

  ffmpegManager.restartStream(camera);
  res.json({ success: true });
});

app.post('/api/streams/start-all', (req, res) => {
  const config = loadConfig();
  config.cameras.forEach(camera => {
    ffmpegManager.startStream(camera);
  });
  res.json({ success: true });
});

app.post('/api/streams/stop-all', (req, res) => {
  ffmpegManager.stopAll();
  res.json({ success: true });
});

function registerAllCameras() {
  const config = loadConfig();
  console.log(`Registering ${config.cameras.length} cameras (on-demand streaming enabled)...`);
  config.cameras.forEach(camera => {
    ffmpegManager.registerCamera(camera);
  });
  console.log('Cameras registered. Streams will start when viewed.');
}

process.on('SIGINT', () => {
  console.log('\nShutting down...');
  ffmpegManager.stopAll();
  process.exit(0);
});

process.on('SIGTERM', () => {
  ffmpegManager.stopAll();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`CCTV Dashboard Backend running on http://localhost:${PORT}`);
  console.log(`Streams available at http://localhost:${PORT}/streams/{camera-id}/index.m3u8`);
  registerAllCameras();
});
