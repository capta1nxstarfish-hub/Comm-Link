"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("commLink", {
  markShip: () => ipcRenderer.invoke("mark-ship"),
  clearMark: () => ipcRenderer.invoke("clear-mark"),
  setPassphrase: (value) => ipcRenderer.invoke("set-passphrase", value),
  reloadSpectrum: () => ipcRenderer.invoke("reload-spectrum"),
  onState: (cb) => {
    ipcRenderer.on("state", (_evt, state) => cb(state));
  },
});
