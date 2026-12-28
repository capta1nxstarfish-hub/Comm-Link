"use strict";

const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const STALE_FRAME_MS = 2500;
const RECONNECT_MS = 2000;

function loadClient() {
  const protoRoot = path.join(__dirname, "..", "..", "proto");
  const def = protoLoader.loadSync(path.join(protoRoot, "sc/game/telemetry/v1/api.proto"), {
    includeDirs: [protoRoot],
    keepCase: false,
    longs: Number,
    enums: Number,
    defaults: true,
    oneofs: true,
  });
  const pkg = grpc.loadPackageDefinition(def);
  return pkg.sc.game.telemetry.v1.GameTelemetryService;
}

function hierarchyFromFrame(frame) {
  const loc = frame.actor && frame.actor.state && frame.actor.state.location;
  if (!loc || !Array.isArray(loc.hierarchy)) return [];
  return loc.hierarchy.map((h) => ({
    id: h.id || "",
    display_name: h.displayName || h.display_name || "",
  }));
}

function snapshotFromFrame(frame) {
  const instruments =
    frame.vehicle &&
    frame.vehicle.state &&
    frame.vehicle.state.flight &&
    frame.vehicle.state.flight.instruments;
  const qt =
    frame.vehicle && frame.vehicle.state && frame.vehicle.state.quantumTravel;
  return {
    connected: true,
    atMs: Date.now(),
    sequence: frame.header ? Number(frame.header.sequence) : null,
    heading: instruments && Number.isFinite(instruments.heading) ? instruments.heading : null,
    speed: instruments && Number.isFinite(instruments.speed) ? instruments.speed : null,
    vsi:
      instruments && Number.isFinite(instruments.verticalSpeedIndicator)
        ? instruments.verticalSpeedIndicator
        : null,
    altitude:
      instruments && instruments.altitude != null && Number.isFinite(instruments.altitude)
        ? instruments.altitude
        : null,
    quantumState: qt ? qt.state : null,
    hierarchy: hierarchyFromFrame(frame),
    gameState: frame.game ? frame.game.state : null,
  };
}

function createTelemetryClient({ onUpdate, onStatus }) {
  let Service = null;
  let client = null;
  let stream = null;
  let passphrase = "";
  let lastFrameAt = 0;
  let lastSequence = null;
  let reconnectTimer = null;
  let watchdog = null;
  let stopped = true;
  let latest = { connected: false };

  function status(text, extra = {}) {
    if (onStatus) onStatus({ text, ...extra });
  }

  function emit( partial ) {
    latest = { ...latest, ...partial };
    if (onUpdate) onUpdate(latest);
  }

  function closeStream() {
    if (stream) {
      try {
        stream.cancel();
      } catch {
        /* ignore */
      }
      stream = null;
    }
    if (client) {
      try {
        client.close();
      } catch {
        /* ignore */
      }
      client = null;
    }
  }

  function scheduleReconnect(reason) {
    emit({ connected: false, reason });
    status(reason || "Telemetry disconnected");
    if (stopped) return;
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, RECONNECT_MS);
  }

  function connect() {
    if (stopped) return;
    closeStream();
    if (!passphrase) {
      status("Paste the Game Telemetry passphrase from Star Citizen options.");
      emit({ connected: false });
      return;
    }
    try {
      if (!Service) Service = loadClient();
      client = new Service("127.0.0.1:2942", grpc.credentials.createInsecure());
    } catch (err) {
      scheduleReconnect("Telemetry client failed to start");
      return;
    }
    const meta = new grpc.Metadata();
    meta.set("authorization", `Bearer ${passphrase}`);
    status("Connecting to game telemetry…");
    stream = client.TelemetryStream({}, meta);
    stream.on("data", (frame) => {
      const snap = snapshotFromFrame(frame);
      if (lastSequence != null && snap.sequence != null && snap.sequence === lastSequence) {
        // Repeated sequence: stream is frozen.
        scheduleReconnect("Telemetry froze; reconnecting");
        return;
      }
      lastSequence = snap.sequence;
      lastFrameAt = Date.now();
      emit(snap);
      status("Telemetry live");
    });
    stream.on("error", (err) => {
      const msg = err && err.code === grpc.status.UNAUTHENTICATED
        ? "Telemetry passphrase rejected. Copy it again from the game."
        : "Telemetry connection dropped; reconnecting";
      scheduleReconnect(msg);
    });
    stream.on("end", () => {
      scheduleReconnect("Telemetry stream ended; reconnecting");
    });
  }

  function startWatchdog() {
    if (watchdog) return;
    watchdog = setInterval(() => {
      if (stopped || !passphrase) return;
      if (lastFrameAt && Date.now() - lastFrameAt > STALE_FRAME_MS) {
        lastFrameAt = 0;
        scheduleReconnect("Telemetry data stale; reconnecting");
      }
    }, 1000);
  }

  return {
    start(nextPassphrase) {
      stopped = false;
      if (typeof nextPassphrase === "string") passphrase = nextPassphrase;
      startWatchdog();
      connect();
    },
    setPassphrase(next) {
      passphrase = next || "";
      lastSequence = null;
      if (!stopped) connect();
    },
    stop() {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (watchdog) clearInterval(watchdog);
      reconnectTimer = null;
      watchdog = null;
      closeStream();
    },
    getLatest() {
      return latest;
    },
  };
}

module.exports = { createTelemetryClient, snapshotFromFrame };
