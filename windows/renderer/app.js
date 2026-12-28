"use strict";

const canvas = document.getElementById("compass");
const ctx = canvas.getContext("2d");

function drawCompass(bearing, heading, visible) {
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = 96;
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#0d131b";
  ctx.fill();
  ctx.strokeStyle = "#2b5d7a";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#8aa0b5";
  ctx.font = "12px Segoe UI";
  ctx.textAlign = "center";
  ctx.fillText("N", cx, cy - r + 16);
  ctx.fillText("S", cx, cy + r - 8);
  ctx.fillText("E", cx + r - 12, cy + 4);
  ctx.fillText("W", cx - r + 12, cy + 4);

  if (!visible || bearing == null) {
    ctx.fillStyle = "#8aa0b5";
    ctx.fillText("hidden", cx, cy + 4);
    return;
  }

  const rel = ((bearing - (heading || 0)) * Math.PI) / 180;
  const ang = rel - Math.PI / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(70, 0);
  ctx.lineTo(-18, 12);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-18, -12);
  ctx.closePath();
  ctx.fillStyle = "#3ec6ff";
  ctx.fill();
  ctx.restore();
}

function ageText(atMs) {
  if (!atMs) return "none";
  const s = Math.max(0, Math.round((Date.now() - atMs) / 1000));
  return `${s}s ago`;
}

function render(state) {
  const pill = document.getElementById("livePill");
  const status = (state.spectrumStatus || "CONNECTING").toUpperCase();
  pill.textContent = status;
  pill.className = "pill " + status.toLowerCase();

  const g = state.guidance || {};
  document.getElementById("distance").textContent = g.visible ? g.distanceText : "—";
  document.getElementById("bearing").textContent = g.visible ? g.bearingText : "—";
  document.getElementById("prompt").textContent = g.prompt || "";
  const quality = document.getElementById("quality");
  if (!g.visible) {
    quality.textContent = "HIDDEN";
    quality.className = "quality none";
  } else if (g.quality === "exact") {
    quality.textContent = "EXACT";
    quality.className = "quality exact";
  } else {
    quality.textContent = "ESTIMATED";
    quality.className = "quality estimated";
  }

  document.getElementById("place").textContent = (state.telemetry && state.telemetry.place) || "—";
  document.getElementById("fixAge").textContent = state.lastFix ? ageText(state.lastFix.atMs) : "none";
  document.getElementById("markAge").textContent = state.shipMark ? ageText(state.shipMark.atMs) : "none";
  document.getElementById("telStatus").textContent =
    state.telemetry && state.telemetry.connected ? "live" : "offline";

  drawCompass(
    g.bearingDeg,
    state.telemetry && state.telemetry.heading,
    g.visible
  );
}

if (window.commLink) {
  window.commLink.onState(render);
  document.getElementById("markBtn").onclick = () => window.commLink.markShip();
  document.getElementById("clearBtn").onclick = () => window.commLink.clearMark();
  document.getElementById("reloadBtn").onclick = () => window.commLink.reloadSpectrum();
  document.getElementById("passBtn").onclick = () => {
    window.commLink.setPassphrase(document.getElementById("passInput").value);
  };
} else {
  // Browser preview / screenshot demo. Sample numbers only.
  render({
    spectrumStatus: "LIVE",
    lastFix: { atMs: Date.now() - 2000 },
    shipMark: { atMs: Date.now() - 4000 },
    telemetry: { connected: true, heading: 40, place: "Stanton › Crusader › Cellin" },
    guidance: {
      visible: true,
      quality: "exact",
      distanceText: "2.41 km",
      bearingText: "128°",
      bearingDeg: 128,
      prompt: "Exact reading from /showlocation.",
    },
  });
}
