"use strict";

const { app, BrowserWindow, BrowserView, clipboard, ipcMain, session } = require("electron");
const path = require("path");
const { createClipboardWatcher } = require("./tracker/clipboardWatch");
const { computeGuidance } = require("./tracker/guidance");
const { createStore } = require("./tracker/store");
const { createTelemetryClient } = require("./telemetry/client");
const { systemFromHierarchy, bodyFromHierarchy } = require("./tracker/bodies");

const SPECTRUM_URL = "https://robertsspaceindustries.com/spectrum";
const PANEL_WIDTH = 340;
const STALE_SPECTRUM_MS = 45000;

let win;
let spectrumView;
let store;
let watcher;
let telemetry;
let lastFix = null;
let shipMark = null;
let spectrumStatus = "CONNECTING";
let lastSpectrumOk = Date.now();
let passphrase = "";

function userStorePath() {
  return path.join(app.getPath("userData"), "ship-tracker.json");
}

function currentState() {
  const tel = telemetry ? telemetry.getLatest() : { connected: false };
  const guidance = computeGuidance({
    nowMs: Date.now(),
    playerFix: lastFix,
    shipMark,
    telemetry: tel,
  });
  return {
    spectrumStatus,
    lastFix,
    shipMark,
    telemetry: {
      connected: !!tel.connected,
      heading: tel.heading,
      speed: tel.speed,
      altitude: tel.altitude,
      place: (tel.hierarchy || []).map((h) => h.display_name || h.id).filter(Boolean).join(" › "),
    },
    guidance,
    overlaysEnabled: false,
    passphraseSet: Boolean(passphrase),
  };
}

function pushState() {
  if (win && !win.isDestroyed()) {
    win.webContents.send("state", currentState());
  }
}

function persist() {
  store.write({
    shipMark,
    lastFix,
    telemetryPassphrase: passphrase,
  });
}

function attachFixMeta(fix) {
  const tel = telemetry ? telemetry.getLatest() : null;
  const hierarchy = tel && tel.hierarchy;
  return {
    ...fix,
    system: systemFromHierarchy(hierarchy) || (lastFix && lastFix.system) || (shipMark && shipMark.system) || null,
    bodyName: (bodyFromHierarchy(hierarchy) || {}).name || null,
    altitude: tel && Number.isFinite(tel.altitude) ? tel.altitude : null,
  };
}

function layoutViews() {
  if (!win || !spectrumView) return;
  const [width, height] = win.getContentSize();
  spectrumView.setBounds({
    x: 0,
    y: 36,
    width: Math.max(200, width - PANEL_WIDTH),
    height: Math.max(200, height - 36),
  });
}

function reloadSpectrum(reason) {
  spectrumStatus = "RECONNECT";
  pushState();
  if (spectrumView) {
    spectrumView.webContents.loadURL(SPECTRUM_URL);
  }
  lastSpectrumOk = Date.now();
  if (reason) {
    // Status text is pulled by the renderer from spectrumStatus.
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: "#0b0e12",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  spectrumView = new BrowserView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setBrowserView(spectrumView);
  layoutViews();
  win.on("resize", layoutViews);

  spectrumView.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  spectrumView.webContents.on("did-finish-load", () => {
    spectrumStatus = "LIVE";
    lastSpectrumOk = Date.now();
    pushState();
  });
  spectrumView.webContents.on("did-fail-load", () => {
    reloadSpectrum("load-failed");
  });
  spectrumView.webContents.on("render-process-gone", () => {
    reloadSpectrum("renderer-gone");
  });
  spectrumView.webContents.on("unresponsive", () => {
    reloadSpectrum("unresponsive");
  });

  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  spectrumView.webContents.loadURL(SPECTRUM_URL);
}

function startServices() {
  store = createStore(userStorePath());
  const saved = store.read();
  shipMark = saved.shipMark || null;
  lastFix = saved.lastFix || null;
  passphrase = saved.telemetryPassphrase || "";

  watcher = createClipboardWatcher({
    readText: () => clipboard.readText(),
    onFix: (fix) => {
      lastFix = attachFixMeta(fix);
      persist();
      pushState();
    },
  });
  watcher.start();

  telemetry = createTelemetryClient({
    onUpdate: () => {
      if (lastFix) lastFix = attachFixMeta(lastFix);
      pushState();
    },
    onStatus: () => pushState(),
  });
  telemetry.start(passphrase);

  setInterval(() => {
    if (spectrumStatus !== "LIVE" && Date.now() - lastSpectrumOk > STALE_SPECTRUM_MS) {
      reloadSpectrum("stale");
    }
    pushState();
  }, 1000);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  createWindow();
  startServices();
});

app.on("window-all-closed", () => {
  if (watcher) watcher.stop();
  if (telemetry) telemetry.stop();
  app.quit();
});

ipcMain.handle("mark-ship", () => {
  if (!lastFix) {
    return { ok: false, error: "No /showlocation reading yet." };
  }
  shipMark = attachFixMeta({ ...lastFix, atMs: Date.now() });
  persist();
  pushState();
  return { ok: true, shipMark };
});

ipcMain.handle("clear-mark", () => {
  shipMark = null;
  persist();
  pushState();
  return { ok: true };
});

ipcMain.handle("set-passphrase", (_evt, value) => {
  passphrase = String(value || "").trim();
  persist();
  if (telemetry) telemetry.setPassphrase(passphrase);
  pushState();
  return { ok: true };
});

ipcMain.handle("reload-spectrum", () => {
  reloadSpectrum("manual");
  return { ok: true };
});
