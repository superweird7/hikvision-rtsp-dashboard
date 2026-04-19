const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class FFmpegManager {
  constructor(streamsDir) {
    this.streamsDir = streamsDir;
    this.processes = new Map();
    this.restartAttempts = new Map();
    this.maxRestartAttempts = 5;
    this.restartDelay = 5000;
    this.cameras = new Map(); // Store camera configs for on-demand start
    this.stoppingStreams = new Set(); // Track intentional stops to prevent auto-restart

    if (!fs.existsSync(streamsDir)) {
      fs.mkdirSync(streamsDir, { recursive: true });
    }
  }

  // Register a camera without starting it
  registerCamera(camera) {
    this.cameras.set(camera.id, camera);
  }

  // Update camera config (called when camera settings change)
  updateCamera(camera) {
    this.cameras.set(camera.id, camera);
  }

  // Called when frontend requests a stream - starts if not already running
  requestStream(cameraId) {
    const camera = this.cameras.get(cameraId);
    if (!camera) return false;

    // Start stream if not running (streams run until manually stopped)
    if (!this.processes.has(cameraId)) {
      this.startStream(camera);
    }

    return true;
  }

  buildRtspUrl(camera) {
    const channel = camera.substream ? `${camera.channel}02` : `${camera.channel}01`;
    let url = `rtsp://${camera.username}:${camera.password}@${camera.ip}:${camera.port}/Streaming/Channels/${channel}`;
    if (camera.encryptionKey) {
      url += `?key=${camera.encryptionKey}`;
    }
    return url;
  }

  startStream(camera) {
    if (this.processes.has(camera.id)) {
      console.log(`Stream ${camera.id} already running`);
      return;
    }

    const cameraDir = path.join(this.streamsDir, camera.id);
    if (!fs.existsSync(cameraDir)) {
      fs.mkdirSync(cameraDir, { recursive: true });
    }

    const rtspUrl = this.buildRtspUrl(camera);
    const outputPath = path.join(cameraDir, 'index.m3u8');
    const segmentPath = path.join(cameraDir, 'segment%d.ts');

    const args = [
      '-fflags', '+genpts+discardcorrupt+nobuffer',  // Generate PTS, discard corrupt, reduce buffering
      '-flags', 'low_delay',          // Low latency mode
      '-rtsp_transport', 'tcp',
      '-analyzeduration', '2000000',  // 2 seconds to analyze stream
      '-probesize', '2000000',        // 2MB probe size for better detection
      '-err_detect', 'ignore_err',    // Ignore decoding errors (helps with HEVC)
      '-i', rtspUrl,
      '-c:v', 'copy',                 // No video re-encoding (passthrough)
      '-an',                          // Disable audio to reduce CPU
      '-f', 'hls',
      '-hls_time', '1',               // Shorter segments for lower latency
      '-hls_list_size', '3',
      '-hls_flags', 'delete_segments+append_list+omit_endlist',
      '-hls_segment_filename', segmentPath,
      outputPath
    ];

    console.log(`Starting stream for ${camera.name} (${camera.id})`);

    const process = spawn('ffmpeg', args, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    process.stdout.on('data', (data) => {
      // FFmpeg outputs to stderr, stdout is usually empty
    });

    process.stderr.on('data', (data) => {
      const message = data.toString();
      if (message.includes('error') || message.includes('Error')) {
        console.error(`[${camera.id}] FFmpeg error:`, message);
      }
    });

    process.on('close', (code) => {
      console.log(`Stream ${camera.id} exited with code ${code}`);
      this.processes.delete(camera.id);

      // Only auto-restart if not intentionally stopped
      if (code !== 0 && !this.stoppingStreams.has(camera.id)) {
        this.handleRestart(camera);
      }
      this.stoppingStreams.delete(camera.id);
    });

    process.on('error', (err) => {
      console.error(`Failed to start stream ${camera.id}:`, err.message);
      this.processes.delete(camera.id);
    });

    this.processes.set(camera.id, { process, camera });
    this.restartAttempts.set(camera.id, 0);
  }

  handleRestart(camera) {
    const attempts = this.restartAttempts.get(camera.id) || 0;

    if (attempts < this.maxRestartAttempts) {
      console.log(`Restarting stream ${camera.id} (attempt ${attempts + 1}/${this.maxRestartAttempts})`);
      this.restartAttempts.set(camera.id, attempts + 1);

      setTimeout(() => {
        this.startStream(camera);
      }, this.restartDelay);
    } else {
      console.error(`Stream ${camera.id} failed after ${this.maxRestartAttempts} attempts`);
    }
  }

  stopStream(cameraId) {
    const entry = this.processes.get(cameraId);
    if (entry) {
      this.stoppingStreams.add(cameraId); // Mark as intentional stop
      console.log(`Stopping stream ${cameraId}`);
      entry.process.kill('SIGTERM');
      this.processes.delete(cameraId);
      this.restartAttempts.delete(cameraId);

      const cameraDir = path.join(this.streamsDir, cameraId);
      this.cleanupDirectory(cameraDir);
    }
  }

  cleanupDirectory(dir) {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        fs.unlinkSync(path.join(dir, file));
      });
    }
  }

  stopAll() {
    console.log('Stopping all streams...');
    for (const [cameraId] of this.processes) {
      this.stopStream(cameraId);
    }
  }

  getStatus(cameraId) {
    const entry = this.processes.get(cameraId);
    if (!entry) {
      return { running: false };
    }

    return {
      running: true,
      pid: entry.process.pid,
      camera: entry.camera.name
    };
  }

  getAllStatus() {
    const status = {};
    for (const [cameraId, entry] of this.processes) {
      status[cameraId] = {
        running: true,
        pid: entry.process.pid,
        camera: entry.camera.name
      };
    }
    return status;
  }

  restartStream(camera) {
    this.stopStream(camera.id);
    this.restartAttempts.set(camera.id, 0);
    setTimeout(() => {
      this.startStream(camera);
    }, 1000);
  }
}

module.exports = FFmpegManager;
