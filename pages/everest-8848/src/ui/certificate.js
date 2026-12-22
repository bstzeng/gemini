/**
 * High-Resolution PNG Summit Certificate Exporter (Q65)
 * - 100% same-origin local Canvas rendering (zero CORS taint, crisp Traditional Chinese).
 * - Displays: Game Commemorative Stamp, Demo Reconstruction disclosure, Climber Name,
 *   Date, South Col Route, 8,848.86 m elevation, Real Play Time, Camp Split Times,
 *   Distance & Elevation Gain, Elevation Profile Curve, and optional Taiwan Flag (🇹🇼).
 */

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h} 小時 ${m} 分 ${rem} 秒`;
  return `${m} 分 ${rem} 秒`;
}

function drawTaiwanFlag(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "#FE0000";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#000095";
  ctx.fillRect(x, y, w * 0.5, h * 0.5);
  // 12-ray White Sun
  const cx = x + w * 0.25;
  const cy = y + h * 0.25;
  const rOuter = h * 0.19;
  const rInner = h * 0.1;
  ctx.translate(cx, cy);
  ctx.fillStyle = "#FFFFFF";
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, -rOuter);
    ctx.lineTo(rInner * 0.38, -rInner * 0.85);
    ctx.lineTo(-rInner * 0.38, -rInner * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#000095";
  ctx.beginPath();
  ctx.arc(0, 0, rInner * 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(0, 0, rInner * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

export function generateCertificateCanvas(report, routeData, includeTaiwanFlag = false, snapshotDataUrl = null) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1100;
  const ctx = canvas.getContext("2d");

  // Deep Himalayan twilight gradient background
  const bg = ctx.createLinearGradient(0, 0, 1600, 1100);
  bg.addColorStop(0, "#09111f");
  bg.addColorStop(0.55, "#102138");
  bg.addColorStop(1, "#0b1526");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1600, 1100);

  // Decorative gold border
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 5;
  ctx.strokeRect(34, 34, 1532, 1032);
  ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 1504, 1004);

  // Header emblem
  ctx.fillStyle = "#facc15";
  ctx.font = "700 22px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PROJECT EVEREST 8848.86 · 數位遠征遊戲紀念證書", 800, 108);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 58px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
  ctx.fillText("聖母峰登頂紀念證書", 800, 184);

  // Full expedition vs Segmented badge
  const isFull = Boolean(report.completion?.fullExpeditionCertified);
  const badgeText = isFull
    ? "★ 完整連續遠征認證（EBC → C1 → C2 → C3 → C4 → 8,848.86 m）"
    : "◎ 分段探索紀念（含地標跳轉或探索紀錄）";
  ctx.fillStyle = isFull ? "rgba(34, 197, 94, 0.18)" : "rgba(56, 189, 248, 0.18)";
  ctx.fillRect(360, 210, 880, 44);
  ctx.fillStyle = isFull ? "#4ade80" : "#38bdf8";
  ctx.font = "700 22px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
  ctx.fillText(badgeText, 800, 240);

  // Optional Taiwan Flag
  if (includeTaiwanFlag) {
    drawTaiwanFlag(ctx, 1345, 86, 144, 96);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 15px 'Noto Sans TC', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TAIWAN · 台灣", 1417, 204);
  }

  // Climber name & summit info
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 21px 'Noto Sans TC', sans-serif";
  ctx.fillText("登山者姓名", 104, 326);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px 'Noto Sans TC', sans-serif";
  ctx.fillText(report.climberName || "台灣遠征隊員", 104, 382);

  // Key stats grid
  const stats = [
    ["峰頂高度", "8,848.86 m"],
    ["攀登路線", "尼泊爾南坡・南坳東南稜"],
    ["登頂日期", report.dateStr || "—"],
    ["實際遊玩時間", formatDuration(report.realPlaySec)],
    ["總步行里程", `${(report.distanceM / 1000).toFixed(2)} km`],
    ["累積垂直爬升", `+${Math.round(report.elevGainM).toLocaleString()} m`],
  ];

  stats.forEach(([k, v], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 104 + col * 475;
    const y = 450 + row * 105;
    ctx.fillStyle = "rgba(148, 163, 184, 0.10)";
    ctx.fillRect(x, y - 34, 445, 84);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 18px 'Noto Sans TC', sans-serif";
    ctx.fillText(k, x + 18, y - 6);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 26px 'Noto Sans TC', sans-serif";
    ctx.fillText(v, x + 18, y + 32);
  });

  // Camp split times table
  ctx.fillStyle = "#facc15";
  ctx.font = "700 21px 'Noto Sans TC', sans-serif";
  ctx.fillText("各營地到達紀錄", 104, 678);

  const campOrder = [
    ["EBC (5,364m)", "EBC"],
    ["C1 (6,065m)", "C1"],
    ["C2 (6,400m)", "C2"],
    ["C3 (7,200m)", "C3"],
    ["C4 南坳 (7,950m)", "C4"],
    ["峰頂 (8,848.86m)", "SUMMIT"],
  ];

  campOrder.forEach(([label, key], idx) => {
    const x = 104 + idx * 234;
    const y = 702;
    ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
    ctx.fillRect(x, y, 220, 74);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 16px 'Noto Sans TC', sans-serif";
    ctx.fillText(label, x + 12, y + 26);
    ctx.fillStyle = report.campArrivalTimes?.[key] ? "#38bdf8" : "#64748b";
    ctx.font = "700 18px 'Noto Sans TC', sans-serif";
    ctx.fillText(report.campArrivalTimes?.[key] || "未紀錄", x + 12, y + 56);
  });

  // Elevation profile chart
  const chartX = 104;
  const chartY = 810;
  const chartW = 1392;
  const chartH = 165;
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillRect(chartX, chartY, chartW, chartH);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.strokeRect(chartX, chartY, chartW, chartH);

  if (routeData && Array.isArray(routeData.points)) {
    const pts = routeData.points;
    const maxS = routeData.totalLengthM || 1;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const px = chartX + (pt.s / maxS) * chartW;
      const py = chartY + chartH - ((pt.y - 5200) / 3800) * (chartH - 22) - 10;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.lineTo(chartX + chartW, chartY + chartH);
    ctx.lineTo(chartX, chartY + chartH);
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    ctx.fill();
  }

  // Footer disclaimer (Honest Demo Reconstruction & Game Commemorative disclosure)
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 17px 'Noto Sans TC', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "※ 本證書為《聖母峰：世界之巔｜Project Everest 8848.86》遊戲紀念成果；地形與路線採固定種子「示意重建」，不供現實登山導航或官方認證。",
    104,
    1022
  );

  return canvas;
}

export function downloadCertificatePng(report, routeData, includeTaiwanFlag = false) {
  const canvas = generateCertificateCanvas(report, routeData, includeTaiwanFlag);
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `Everest-8848-Certificate-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return url;
}
