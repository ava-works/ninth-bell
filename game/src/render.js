// Canvas rendering of one chamber in a single frame: perspective walls, a
// window with its own weather, the three-lock door, and furniture props
// drawn per kind. All art is procedural — no image files.

export const ROOM_W = 960;
export const ROOM_H = 640;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, stroke, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Deterministic pseudo-random from an integer, for wallpaper and stars.
function prand(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >> 13; x = Math.imul(x, 1274126177); x ^= x >> 16;
  return (x >>> 0) / 4294967296;
}

function drawShell(ctx, pal, time) {
  // Ceiling, side walls, back wall, floor — one-point perspective.
  poly(ctx, [[0, 0], [960, 0], [800, 66], [170, 66]], shade(pal.wallDark, -14));
  poly(ctx, [[0, 0], [170, 66], [170, 486], [0, 640]], shade(pal.wall, -22));
  poly(ctx, [[960, 0], [800, 66], [800, 486], [960, 640]], shade(pal.wall, -30));
  rect(ctx, 170, 66, 630, 420, pal.wall);
  poly(ctx, [[170, 486], [800, 486], [960, 640], [0, 640]], pal.floor);

  // Wallpaper: vertical stripes and a damask dot grid on the back wall.
  ctx.save();
  ctx.beginPath(); ctx.rect(170, 66, 630, 420); ctx.clip();
  for (let x = 170; x < 800; x += 42) rect(ctx, x, 66, 20, 420, "rgba(255,255,255,0.035)");
  ctx.fillStyle = "rgba(255,240,200,0.07)";
  for (let gx = 196; gx < 800; gx += 42) {
    for (let gy = 96; gy < 470; gy += 46) {
      ctx.beginPath();
      ctx.moveTo(gx, gy - 6); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx, gy + 6); ctx.lineTo(gx - 5, gy);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  // Wainscot and skirting.
  rect(ctx, 170, 404, 630, 82, shade(pal.wallDark, 6));
  rect(ctx, 170, 400, 630, 6, pal.trim);
  for (let x = 196; x < 770; x += 84) {
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 2;
    ctx.strokeRect(x, 420, 62, 52);
  }
  poly(ctx, [[0, 560], [170, 486], [170, 512], [0, 640]], shade(pal.wallDark, -6));
  poly(ctx, [[960, 560], [800, 486], [800, 512], [960, 640]], shade(pal.wallDark, -12));

  // Floorboards converging to the back wall.
  ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    line(ctx, 170 + i * 63, 486, i * 96, 640, "rgba(0,0,0,0.28)", 2);
  }
  for (let i = 1; i < 5; i++) {
    const y = 486 + i * i * 9;
    line(ctx, 170 - i * 34, y, 800 + i * 32, y, "rgba(0,0,0,0.22)", 2);
  }

  // Rug with a border pattern.
  poly(ctx, [[330, 512], [650, 512], [720, 612], [262, 612]], shade(pal.accent, -78));
  poly(ctx, [[352, 524], [630, 524], [686, 600], [298, 600]], shade(pal.wallDark, 10));
  ctx.save();
  ctx.strokeStyle = pal.trim; ctx.lineWidth = 2; ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(368, 534); ctx.lineTo(616, 534); ctx.lineTo(662, 592); ctx.lineTo(322, 592);
  ctx.closePath(); ctx.stroke();
  ctx.restore();

  // Hanging lamp glow from the ceiling centre.
  line(ctx, 485, 0, 485, 54, "rgba(0,0,0,0.6)", 3);
  const flicker = 0.92 + 0.08 * Math.sin(time / 170) * Math.sin(time / 61);
  const glow = ctx.createRadialGradient(485, 78, 8, 485, 78, 430);
  glow.addColorStop(0, `rgba(255,232,180,${0.34 * flicker})`);
  glow.addColorStop(1, "rgba(255,232,180,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(40, 0, 880, 560);
  poly(ctx, [[452, 84], [518, 84], [500, 52], [470, 52]], shade(pal.trim, -30));
  circle(ctx, 485, 88, 11, pal.glow);
}

function drawWindow(ctx, kind, pal, time) {
  const x = 238, y = 104, w = 148, h = 216;
  // Arch frame.
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + 60);
  ctx.quadraticCurveTo(x + w / 2, y - 44, x + w, y + 60);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  if (kind === "dusk") { sky.addColorStop(0, "#4a2c4d"); sky.addColorStop(1, "#c96f3b"); }
  else if (kind === "garden") { sky.addColorStop(0, "#7fb069"); sky.addColorStop(1, "#2e4632"); }
  else if (kind === "sea") { sky.addColorStop(0, "#1d3550"); sky.addColorStop(0.62, "#2e5d7a"); sky.addColorStop(1, "#17384d"); }
  else { sky.addColorStop(0, "#10182e"); sky.addColorStop(1, "#26355c"); }
  ctx.fillStyle = sky;
  ctx.fill();
  ctx.save();
  ctx.clip();

  if (kind === "stars" || kind === "moon" || kind === "snow" || kind === "rain") {
    for (let i = 0; i < 70; i++) {
      const sx = x + prand(i * 3 + 1) * w;
      const sy = y + prand(i * 3 + 2) * h * 0.85;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time / 900 + i));
      ctx.fillStyle = `rgba(255,246,214,${tw})`;
      ctx.fillRect(sx, sy, prand(i) > 0.85 ? 2.4 : 1.4, prand(i) > 0.85 ? 2.4 : 1.4);
    }
    circle(ctx, x + w - 38, y + 52, 19, "#f5ecd2");
    circle(ctx, x + w - 47, y + 46, 16, kind === "dusk" ? "#4a2c4d" : "#141e36");
  }
  if (kind === "sea") {
    circle(ctx, x + 40, y + 44, 15, "#f5ecd2");
    for (let i = 0; i < 9; i++) {
      const wy = y + 138 + i * 9;
      ctx.strokeStyle = `rgba(190,225,245,${0.5 - i * 0.04})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let px = x; px <= x + w; px += 8) {
        const py = wy + Math.sin(px / 22 + time / 700 + i) * 2.4;
        if (px === x) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  if (kind === "rain") {
    ctx.strokeStyle = "rgba(190,215,240,0.5)"; ctx.lineWidth = 1.4;
    for (let i = 0; i < 46; i++) {
      const rx = x + ((prand(i * 7) * w + time / 14) % (w + 30)) - 15;
      const ry = y + ((prand(i * 11) * h + time / 6) % h);
      line(ctx, rx, ry, rx - 5, ry + 15, "rgba(190,215,240,0.45)", 1.4);
    }
  }
  if (kind === "snow") {
    for (let i = 0; i < 52; i++) {
      const sx = x + ((prand(i * 5) * w + Math.sin(time / 800 + i) * 9 + w) % w);
      const sy = y + ((prand(i * 9) * h + time / 26) % h);
      circle(ctx, sx, sy, 1.6 + prand(i) * 1.8, "rgba(255,255,255,0.85)");
    }
    poly(ctx, [[x, y + h], [x + 44, y + h - 34], [x + 96, y + h - 18], [x + w, y + h - 40], [x + w, y + h]], "#dfeaf2");
  }
  if (kind === "dusk") {
    circle(ctx, x + w / 2, y + 150, 27, "#f2a65a");
    poly(ctx, [[x, y + h], [x + 52, y + h - 52], [x + 104, y + h - 26], [x + w, y + h - 60], [x + w, y + h]], "#2c1e33");
  }
  if (kind === "garden") {
    circle(ctx, x + 42, y + 46, 17, "#ffeeb0");
    for (let i = 0; i < 26; i++) {
      const lx = x + prand(i * 13) * w;
      const ly = y + 90 + prand(i * 17) * (h - 90);
      circle(ctx, lx, ly, 9 + prand(i) * 13, i % 3 ? "rgba(46,90,52,0.85)" : "rgba(94,148,74,0.85)");
    }
  }
  ctx.restore();

  // Mullions and sill.
  ctx.strokeStyle = shade(pal.trim, -36); ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + 60);
  ctx.quadraticCurveTo(x + w / 2, y - 44, x + w, y + 60);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  line(ctx, x + w / 2, y + 8, x + w / 2, y + h, shade(pal.trim, -36), 5);
  line(ctx, x, y + 128, x + w, y + 128, shade(pal.trim, -36), 5);
  rect(ctx, x - 12, y + h, w + 24, 12, shade(pal.trim, -24));

  // Light shaft spilling onto the floor.
  const shaft = ctx.createLinearGradient(x, y + h, x + 190, 600);
  shaft.addColorStop(0, "rgba(255,240,200,0.13)");
  shaft.addColorStop(1, "rgba(255,240,200,0)");
  poly(ctx, [[x + 8, y + h], [x + w - 8, y + h], [x + w + 150, 606], [x + 60, 606]], shaft);
}

function drawDoor(ctx, pal, locksOpen, doorOpen01, time) {
  const x = 668, y = 138, w = 118, h = 348;
  // Frame and the dark beyond, widening as the door opens.
  rect(ctx, x - 12, y - 14, w + 24, h + 14, shade(pal.trim, -42));
  rect(ctx, x, y, w, h, "#07050c");
  if (doorOpen01 > 0) {
    const spill = ctx.createLinearGradient(x, y, x + w, y);
    spill.addColorStop(0, `rgba(255,233,176,${0.75 * doorOpen01})`);
    spill.addColorStop(1, "rgba(255,233,176,0.05)");
    rect(ctx, x, y, w * doorOpen01, h, spill);
  }
  const swing = doorOpen01 * 0.82;
  const dw = w * (1 - swing);
  const dx = x + w - dw;
  // Door leaf with panels.
  rect(ctx, dx, y, dw, h, shade(pal.wallDark, 16));
  ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2;
  if (dw > 44) {
    ctx.strokeRect(dx + 13, y + 22, dw - 26, 118);
    ctx.strokeRect(dx + 13, y + 162, dw - 26, 92);
    ctx.strokeRect(dx + 13, y + 274, dw - 26, 52);
  }
  for (let i = 0; i < 5; i++) {
    line(ctx, dx + 8 + i * (dw - 16) / 4, y + 6, dx + 8 + i * (dw - 16) / 4, y + h - 6, "rgba(0,0,0,0.2)", 2);
  }
  // Three lock plates down the door's heart.
  const names = ["I", "II", "III"];
  locksOpen.forEach((open, i) => {
    const cy = y + 74 + i * 104;
    const cx = dx + dw / 2;
    if (dw < 40) return;
    circle(ctx, cx, cy, 27, open ? "#5d9448" : shade(pal.trim, -18));
    circle(ctx, cx, cy, 21, open ? "#7fc96b" : shade(pal.wallDark, 26));
    ctx.fillStyle = open ? "#14240e" : pal.glow;
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(open ? "✓" : names[i], cx, cy - 1);
    if (!open) {
      const pulse = 0.35 + 0.3 * Math.sin(time / 480 + i * 1.7);
      ctx.strokeStyle = `rgba(240,198,109,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2); ctx.stroke();
    }
  });
  // Handle.
  if (dw > 44) {
    circle(ctx, dx + 16, y + 252, 8, pal.trim);
    line(ctx, dx + 16, y + 252, dx + 38, y + 260, pal.trim, 6);
  }
  ctx.fillStyle = pal.glow;
  ctx.font = "small-caps bold 15px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("the door", x + w / 2, y - 24);
}

function shadow(ctx, p) {
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, p.y + p.h + 6, p.w * 0.52, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.fill();
}

function wood(ctx, x, y, w, h, pal, tone = 0) {
  rect(ctx, x, y, w, h, shade("#5a4030", tone));
  ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = "rgba(255,220,170,0.09)";
  for (let i = 1; i < 4; i++) line(ctx, x + 4, y + (h / 4) * i, x + w - 4, y + (h / 4) * i, "rgba(255,220,170,0.07)", 1.4);
}

const PROP_DRAW = {
  shelf(ctx, p, pal) {
    wood(ctx, p.x, p.y, p.w, p.h, pal, -8);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const sy = p.y + 14 + r * ((p.h - 24) / rows);
      const sh = (p.h - 24) / rows - 12;
      let bx = p.x + 10;
      let i = 0;
      while (bx < p.x + p.w - 20) {
        const bw = 9 + prand(p.x + r * 31 + i * 7) * 9;
        const bh = sh * (0.72 + prand(p.y + r * 17 + i * 5) * 0.28);
        const hues = ["#7a3b34", "#2e5d50", "#31456e", "#6e5626", "#4d3358", "#71563a"];
        rect(ctx, bx, sy + sh - bh, bw, bh, hues[Math.floor(prand(i * 3 + r) * hues.length)]);
        rect(ctx, bx, sy + sh - bh + 5, bw, 2.4, "rgba(240,220,170,0.55)");
        bx += bw + 2.5; i += 1;
      }
      rect(ctx, p.x + 5, sy + sh + 2, p.w - 10, 5, shade("#5a4030", 18));
    }
  },
  desk(ctx, p, pal) {
    wood(ctx, p.x, p.y + 18, p.w, 16, pal, 22);
    wood(ctx, p.x + 8, p.y + 34, p.w * 0.4, p.h - 40, pal, 0);
    wood(ctx, p.x + p.w * 0.58, p.y + 34, p.w * 0.34, p.h - 40, pal, -6);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2;
      ctx.strokeRect(p.x + p.w * 0.62, p.y + 44 + i * ((p.h - 56) / 3), p.w * 0.26, (p.h - 62) / 3);
      circle(ctx, p.x + p.w * 0.75, p.y + 44 + i * ((p.h - 56) / 3) + (p.h - 62) / 6, 3.4, pal.trim);
    }
    // Papers and a candle stub on top.
    ctx.save();
    ctx.translate(p.x + p.w * 0.3, p.y + 12); ctx.rotate(-0.07);
    rect(ctx, -34, -8, 68, 17, "#e8dcc0");
    ctx.strokeStyle = "rgba(90,70,50,0.6)";
    for (let i = 0; i < 3; i++) line(ctx, -28, -3 + i * 5, 24, -3 + i * 5, "rgba(90,70,50,0.55)", 1.3);
    ctx.restore();
    rect(ctx, p.x + p.w * 0.72, p.y - 6, 9, 24, "#efe3c2");
    circle(ctx, p.x + p.w * 0.72 + 4.5, p.y - 11, 4.5, pal.glow);
  },
  table(ctx, p, pal) { PROP_DRAW.desk(ctx, p, pal); },
  workbench(ctx, p, pal) {
    wood(ctx, p.x, p.y + 22, p.w, 15, pal, 14);
    rect(ctx, p.x + 10, p.y + 37, 13, p.h - 40, shade("#5a4030", -16));
    rect(ctx, p.x + p.w - 23, p.y + 37, 13, p.h - 40, shade("#5a4030", -16));
    rect(ctx, p.x + 10, p.y + p.h - 26, p.w - 20, 9, shade("#5a4030", -6));
    // Bottles and tools on the bench.
    for (let i = 0; i < 5; i++) {
      const bx = p.x + 22 + i * (p.w - 60) / 4;
      const bh = 26 + prand(i * 9 + p.x) * 22;
      const cols = ["#3fa7a0", "#8a5fb5", "#c0453e", "#5d9448", "#e0a458"];
      roundRect(ctx, bx, p.y + 22 - bh, 17, bh, 5, cols[i % cols.length]);
      rect(ctx, bx + 5, p.y + 14 - bh, 7, 10, shade(cols[i % cols.length], -30));
      circle(ctx, bx + 8, p.y + 22 - bh * 0.45, 3.4, "rgba(255,255,255,0.5)");
    }
  },
  chest(ctx, p, pal) {
    wood(ctx, p.x, p.y + 16, p.w, p.h - 16, pal, 4);
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + 18, p.w / 2, 20, 0, Math.PI, 0);
    ctx.fillStyle = shade("#5a4030", 16); ctx.fill();
    for (const fx of [0.16, 0.5, 0.84]) rect(ctx, p.x + p.w * fx - 5, p.y + 2, 10, p.h - 4, shade(pal.trim, -26));
    roundRect(ctx, p.x + p.w / 2 - 13, p.y + 26, 26, 30, 5, pal.trim);
    circle(ctx, p.x + p.w / 2, p.y + 38, 5, "#241a10");
    rect(ctx, p.x + p.w / 2 - 2.4, p.y + 38, 4.8, 10, "#241a10");
  },
  cabinet(ctx, p, pal) {
    wood(ctx, p.x, p.y, p.w, p.h, pal, -4);
    ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 9, p.y + 12, p.w / 2 - 14, p.h - 30);
    ctx.strokeRect(p.x + p.w / 2 + 5, p.y + 12, p.w / 2 - 14, p.h - 30);
    circle(ctx, p.x + p.w / 2 - 10, p.y + p.h / 2, 4.4, pal.trim);
    circle(ctx, p.x + p.w / 2 + 10, p.y + p.h / 2, 4.4, pal.trim);
    rect(ctx, p.x - 4, p.y - 7, p.w + 8, 10, shade("#5a4030", 20));
  },
  wardrobe(ctx, p, pal) { PROP_DRAW.cabinet(ctx, p, pal); },
  painting(ctx, p, pal, time, seed) {
    rect(ctx, p.x - 6, p.y - 6, p.w + 12, p.h + 12, shade(pal.trim, -14));
    rect(ctx, p.x, p.y, p.w, p.h, shade(pal.wallDark, 22));
    const cx = p.x + p.w / 2;
    poly(ctx, [[cx - p.w * 0.34, p.y + p.h], [cx - p.w * 0.2, p.y + p.h * 0.5],
               [cx + p.w * 0.2, p.y + p.h * 0.5], [cx + p.w * 0.34, p.y + p.h]], shade(pal.accent, -52));
    poly(ctx, [[cx - p.w * 0.1, p.y + p.h * 0.5], [cx, p.y + p.h * 0.66], [cx + p.w * 0.1, p.y + p.h * 0.5]], "#e8dcc0");
    circle(ctx, cx, p.y + p.h * 0.34, p.w * 0.17, "#d9b48f");
    ctx.beginPath();
    ctx.arc(cx, p.y + p.h * 0.32, p.w * 0.175, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(cx + p.w * 0.17, p.y + p.h * 0.44);
    ctx.lineTo(cx - p.w * 0.17, p.y + p.h * 0.44);
    ctx.closePath();
    ctx.fillStyle = "#3a2a1e";
    ctx.fill();
    circle(ctx, cx - p.w * 0.06, p.y + p.h * 0.33, 2.6, "#241a10");
    circle(ctx, cx + p.w * 0.06, p.y + p.h * 0.33, 2.6, "#241a10");
    // A small bell in the sitter's hand — the tower's signature.
    circle(ctx, cx + p.w * 0.24, p.y + p.h * 0.66, 8, pal.trim);
    rect(ctx, cx + p.w * 0.24 - 9, p.y + p.h * 0.66 + 6, 18, 4, pal.trim);
    ctx.fillStyle = "rgba(255,240,200,0.05)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + p.h); ctx.lineTo(p.x + p.w * 0.55, p.y); ctx.lineTo(p.x + p.w * 0.8, p.y); ctx.lineTo(p.x + p.w * 0.3, p.y + p.h);
    ctx.closePath(); ctx.fill();
  },
  mirror(ctx, p, pal, time) {
    roundRect(ctx, p.x, p.y, p.w, p.h, 16, shade(pal.trim, -20));
    roundRect(ctx, p.x + 12, p.y + 12, p.w - 24, p.h - 24, 12, "#9db8c4");
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
    grad.addColorStop(0, "rgba(255,255,255,0.5)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.05)");
    grad.addColorStop(1, "rgba(40,50,70,0.35)");
    roundRect(ctx, p.x + 12, p.y + 12, p.w - 24, p.h - 24, 12, grad);
    // A dim reflection: a bell, and nobody holding it.
    circle(ctx, p.x + p.w / 2, p.y + p.h * 0.44, 17, "rgba(60,50,40,0.55)");
    rect(ctx, p.x + p.w / 2 - 20, p.y + p.h * 0.44 + 13, 40, 7, "rgba(60,50,40,0.55)");
    // Bulbs: a lit/dark pattern around the frame.
    const bulb = (bx, by, i) => {
      const lit = prand(i * 7 + 3) > 0.42;
      circle(ctx, bx, by, lit ? 7 : 5.4, lit ? pal.glow : "#4a4038");
      if (lit) circle(ctx, bx, by, 13, "rgba(255,233,176,0.18)");
    };
    let i = 0;
    for (let bx = p.x + 8; bx <= p.x + p.w - 6; bx += 26) { bulb(bx, p.y + 2, i++); bulb(bx, p.y + p.h - 2, i++); }
    for (let by = p.y + 30; by < p.y + p.h - 16; by += 30) { bulb(p.x + 2, by, i++); bulb(p.x + p.w - 2, by, i++); }
  },
  clock(ctx, p, pal, time) {
    wood(ctx, p.x, p.y, p.w, p.h, pal, -2);
    const cx = p.x + p.w / 2, cy = p.y + p.w * 0.52, r = p.w * 0.4;
    circle(ctx, cx, cy, r + 6, shade(pal.trim, -16));
    circle(ctx, cx, cy, r, "#efe3c2");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      line(ctx, cx + Math.sin(a) * (r - 9), cy - Math.cos(a) * (r - 9),
           cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3), "#4a3826", i % 3 ? 1.6 : 3);
    }
    const ha = ((p.x % 12) / 12) * Math.PI * 2;
    const ma = ((p.y % 60) / 60) * Math.PI * 2;
    line(ctx, cx, cy, cx + Math.sin(ha) * r * 0.52, cy - Math.cos(ha) * r * 0.52, "#2c2015", 5);
    line(ctx, cx, cy, cx + Math.sin(ma) * r * 0.78, cy - Math.cos(ma) * r * 0.78, "#2c2015", 3.4);
    circle(ctx, cx, cy, 5, pal.trim);
    if (p.h > 200) {
      const swing = Math.sin(time / 620) * 0.32;
      const px = cx + Math.sin(swing) * (p.h - p.w - 40);
      const py = cy + r + 26 + Math.cos(swing) * (p.h - p.w - 66);
      line(ctx, cx, cy + r + 8, px, py, pal.trim, 3);
      circle(ctx, px, py, 14, pal.trim);
      ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 14, cy + r + 16, p.w - 28, p.h - p.w - 34);
    }
  },
  telescope(ctx, p, pal) {
    const cx = p.x + p.w * 0.42, cy = p.y + p.h * 0.34;
    line(ctx, cx, cy, p.x + 16, p.y + p.h, "#3a2c1e", 7);
    line(ctx, cx, cy, p.x + p.w * 0.5, p.y + p.h, "#3a2c1e", 7);
    line(ctx, cx, cy, p.x + p.w - 14, p.y + p.h, "#3a2c1e", 7);
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-0.62);
    roundRect(ctx, -58, -15, 128, 30, 13, shade(pal.trim, 6));
    roundRect(ctx, 40, -19, 34, 38, 8, shade(pal.trim, -22));
    rect(ctx, -72, -8, 18, 16, shade(pal.trim, -34));
    circle(ctx, 74, 0, 13, "#bfe3f5");
    circle(ctx, 74, 0, 7, "#5d8fb5");
    ctx.restore();
    // Engraved plate at the base.
    roundRect(ctx, p.x + p.w * 0.3, p.y + p.h - 34, 58, 24, 4, shade(pal.trim, -8));
    ctx.fillStyle = "#241a10"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("✦ · ☾ · ★", p.x + p.w * 0.3 + 29, p.y + p.h - 17);
  },
  globe(ctx, p, pal, time) {
    const cx = p.x + p.w / 2, cy = p.y + p.h * 0.38, r = p.w * 0.44;
    line(ctx, cx, cy + r, cx, p.y + p.h - 12, "#3a2c1e", 8);
    poly(ctx, [[cx - 30, p.y + p.h], [cx + 30, p.y + p.h], [cx + 12, p.y + p.h - 16], [cx - 12, p.y + p.h - 16]], "#3a2c1e");
    circle(ctx, cx, cy, r, "#2e4d6e");
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const gx = cx + (prand(i * 3 + p.x) - 0.5) * r * 1.6;
      const gy = cy + (prand(i * 5 + p.y) - 0.5) * r * 1.5;
      circle(ctx, gx, gy, 9 + prand(i * 7) * 15, "#7fae6b");
    }
    ctx.strokeStyle = "rgba(240,220,170,0.5)"; ctx.lineWidth = 1.6;
    for (const f of [-0.6, -0.3, 0, 0.3, 0.6]) {
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(f) * r + 4, r, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, r, Math.abs(f) * r + 4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = pal.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + 3, Math.PI * 0.15, Math.PI * 1.05); ctx.stroke();
  },
  plant(ctx, p, pal, time) {
    poly(ctx, [[p.x + p.w * 0.24, p.y + p.h], [p.x + p.w * 0.76, p.y + p.h],
               [p.x + p.w * 0.66, p.y + p.h * 0.66], [p.x + p.w * 0.34, p.y + p.h * 0.66]], "#8a4f36");
    rect(ctx, p.x + p.w * 0.3, p.y + p.h * 0.6, p.w * 0.4, 13, "#a05f40");
    const cx = p.x + p.w / 2;
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.3 + Math.sin(time / 1400 + i) * 0.02;
      const len = p.h * (0.34 + prand(i * 3 + p.x) * 0.3);
      const ex = cx + Math.cos(a) * len, ey = p.y + p.h * 0.62 + Math.sin(a) * len;
      line(ctx, cx, p.y + p.h * 0.62, ex, ey, "#3f6e3a", 3.4);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(a + 0.7);
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 ? "#4d8a44" : "#67a854"; ctx.fill();
      ctx.restore();
      if (i % 3 === 0) circle(ctx, ex, ey - 6, 6.5, pal.glow);
    }
  },
  lamp(ctx, p, pal, time) {
    const cx = p.x + p.w / 2;
    line(ctx, cx, p.y + 34, cx, p.y + p.h - 8, "#2c2118", 6);
    poly(ctx, [[cx - 24, p.y + p.h], [cx + 24, p.y + p.h], [cx + 12, p.y + p.h - 14], [cx - 12, p.y + p.h - 14]], "#2c2118");
    const flicker = 0.9 + 0.1 * Math.sin(time / 150 + p.x);
    const glow = ctx.createRadialGradient(cx, p.y + 26, 4, cx, p.y + 26, 118);
    glow.addColorStop(0, `rgba(255,233,176,${0.5 * flicker})`);
    glow.addColorStop(1, "rgba(255,233,176,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 118, p.y - 92, 236, 236);
    poly(ctx, [[cx - 30, p.y + 40], [cx + 30, p.y + 40], [cx + 17, p.y], [cx - 17, p.y]], shade(pal.accent, -34));
    circle(ctx, cx, p.y + 34, 9, pal.glow);
    if (p.h > 200) {
      // A lighthouse lens array: concentric glass rings around the flame.
      for (const r of [52, 40, 28]) {
        ctx.strokeStyle = "rgba(255,233,176,0.55)";
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, p.y + 34, r, 0, Math.PI * 2); ctx.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time / 2400;
        line(ctx, cx + Math.cos(a) * 28, p.y + 34 + Math.sin(a) * 28,
             cx + Math.cos(a) * 52, p.y + 34 + Math.sin(a) * 52, "rgba(120,90,40,0.8)", 4);
      }
      circle(ctx, cx, p.y + 34, 15, pal.glow);
    }
  },
  aquarium(ctx, p, pal, time) {
    wood(ctx, p.x + 6, p.y + p.h - 26, p.w - 12, 26, pal, -10);
    roundRect(ctx, p.x, p.y, p.w, p.h - 22, 8, "rgba(70,140,160,0.5)");
    ctx.strokeStyle = shade(pal.trim, -20); ctx.lineWidth = 5;
    ctx.strokeRect(p.x + 2, p.y + 2, p.w - 4, p.h - 26);
    for (let i = 0; i < 6; i++) {
      const bx = p.x + 16 + prand(i * 7 + p.x) * (p.w - 32);
      const by = p.y + p.h - 40 - ((time / 34 + i * 47) % (p.h - 70));
      circle(ctx, bx, by, 2.6 + prand(i) * 2.6, "rgba(230,250,255,0.65)");
    }
    // A pale page drifting, or a fish that might be a page.
    const fx = p.x + p.w / 2 + Math.sin(time / 1100 + p.x) * p.w * 0.24;
    const fy = p.y + p.h * 0.42 + Math.sin(time / 700) * 9;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(time / 900) * 0.24);
    rect(ctx, -17, -12, 34, 24, "rgba(240,232,208,0.92)");
    ctx.strokeStyle = "rgba(90,70,50,0.6)";
    for (let i = 0; i < 3; i++) line(ctx, -12, -6 + i * 6, 12, -6 + i * 6, "rgba(90,70,50,0.55)", 1.4);
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const gx = p.x + 14 + i * (p.w - 28) / 4;
      line(ctx, gx, p.y + p.h - 24, gx + Math.sin(time / 600 + i) * 7, p.y + p.h - 58 - prand(i) * 26, "#3f7a52", 4);
    }
  },
  stove(ctx, p, pal, time) {
    roundRect(ctx, p.x + 8, p.y + 26, p.w - 16, p.h - 26, 12, "#3d3436");
    rect(ctx, p.x + p.w * 0.36, p.y - 26, p.w * 0.28, 56, "#2e282a");
    circle(ctx, p.x + p.w / 2, p.y + p.h * 0.52, p.w * 0.27, "#1d1719");
    const flicker = 0.75 + 0.25 * Math.sin(time / 130 + p.x) * Math.sin(time / 47);
    circle(ctx, p.x + p.w / 2, p.y + p.h * 0.52, p.w * 0.19, `rgba(232,110,52,${flicker})`);
    circle(ctx, p.x + p.w / 2, p.y + p.h * 0.55, p.w * 0.1, `rgba(255,190,90,${flicker})`);
    ctx.strokeStyle = pal.trim; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h * 0.52, p.w * 0.27, 0, Math.PI * 2); ctx.stroke();
    rect(ctx, p.x + 4, p.y + 18, p.w - 8, 12, shade(pal.trim, -30));
  },
  bed(ctx, p, pal) {
    wood(ctx, p.x, p.y + p.h * 0.34, p.w, p.h * 0.4, pal, -6);
    rect(ctx, p.x, p.y, 14, p.h, "#2e2a33");
    rect(ctx, p.x + p.w - 14, p.y + p.h * 0.2, 14, p.h * 0.8, "#2e2a33");
    circle(ctx, p.x + 7, p.y - 4, 9, pal.trim);
    circle(ctx, p.x + p.w - 7, p.y + p.h * 0.2 - 4, 9, pal.trim);
    roundRect(ctx, p.x + 16, p.y + p.h * 0.26, p.w - 32, p.h * 0.34, 8, "#e8dcc0");
    roundRect(ctx, p.x + 16, p.y + p.h * 0.44, p.w - 32, p.h * 0.3, 8, shade(pal.accent, -46));
    roundRect(ctx, p.x + 24, p.y + p.h * 0.3, 52, 24, 9, "#f4ecd8");
  },
  organ(ctx, p, pal) {
    wood(ctx, p.x, p.y + p.h * 0.52, p.w, p.h * 0.48, pal, -4);
    const pipes = 9;
    for (let i = 0; i < pipes; i++) {
      const pw = (p.w - 24) / pipes;
      const ph = p.h * (0.34 + 0.2 * Math.sin((i / (pipes - 1)) * Math.PI));
      const px = p.x + 12 + i * pw;
      roundRect(ctx, px + 2, p.y + p.h * 0.54 - ph, pw - 4, ph, 6, i % 2 ? "#b9c2cc" : "#98a4b0");
      rect(ctx, px + 2, p.y + p.h * 0.54 - ph * 0.24, pw - 4, 5, "rgba(40,40,50,0.55)");
    }
    rect(ctx, p.x + 16, p.y + p.h * 0.62, p.w - 32, 22, "#efe3c2");
    for (let i = 0; i < 18; i++) {
      const kx = p.x + 20 + i * (p.w - 40) / 18;
      if (i % 7 !== 3 && i % 7 !== 0) rect(ctx, kx, p.y + p.h * 0.62, 5.5, 13, "#241a10");
    }
    for (let i = 0; i < 5; i++) circle(ctx, p.x + 26 + i * (p.w - 52) / 4, p.y + p.h * 0.78, 6, pal.trim);
  },
  statue(ctx, p, pal) {
    rect(ctx, p.x + p.w * 0.18, p.y + p.h - 34, p.w * 0.64, 34, shade(pal.wallDark, 26));
    rect(ctx, p.x + p.w * 0.26, p.y + p.h - 48, p.w * 0.48, 16, shade(pal.wallDark, 36));
    const cx = p.x + p.w / 2;
    const stone = "#6e7682";
    circle(ctx, cx, p.y + 26, 19, stone);
    poly(ctx, [[cx - 30, p.y + p.h - 48], [cx - 15, p.y + 48], [cx + 15, p.y + 48], [cx + 30, p.y + p.h - 48]], shade(stone, -12));
    line(ctx, cx + 12, p.y + 66, cx + 40, p.y + 104, stone, 11);
    line(ctx, cx - 12, p.y + 66, cx - 34, p.y + 118, stone, 11);
    circle(ctx, cx + 42, p.y + 108, 8, stone);
    // The small bell in the pointing hand.
    circle(ctx, cx + 42, p.y + 126, 10, pal.trim);
    rect(ctx, cx + 30, p.y + 134, 24, 5, pal.trim);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.ellipse(cx - 8, p.y + 110, 9, 62, 0.12, 0, Math.PI * 2); ctx.fill();
  },
  fountain(ctx, p, pal, time) {
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h * 0.62, p.w / 2, p.h * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(pal.wallDark, 30); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h * 0.56, p.w * 0.42, p.h * 0.26, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#3d6e7a"; ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(200,235,245,${0.55 - i * 0.1})`; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x + p.w / 2, p.y + p.h * 0.56,
        (p.w * 0.1 + ((time / 26 + i * 23) % (p.w * 0.3))),
        (p.h * 0.06 + ((time / 26 + i * 23) % (p.w * 0.3)) * 0.42), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rect(ctx, p.x + p.w / 2 - 6, p.y, 12, p.h * 0.56, shade(pal.wallDark, 40));
    circle(ctx, p.x + p.w / 2, p.y - 4, 11, pal.trim);
    for (const s of [-1, 1]) {
      ctx.strokeStyle = "rgba(200,235,245,0.7)"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.x + p.w / 2, p.y + 4);
      ctx.quadraticCurveTo(p.x + p.w / 2 + s * p.w * 0.3, p.y + p.h * 0.2, p.x + p.w / 2 + s * p.w * 0.34, p.y + p.h * 0.54);
      ctx.stroke();
    }
  },
  easel(ctx, p, pal) {
    line(ctx, p.x + p.w / 2, p.y, p.x + 14, p.y + p.h, "#4a3826", 7);
    line(ctx, p.x + p.w / 2, p.y, p.x + p.w - 14, p.y + p.h, "#4a3826", 7);
    line(ctx, p.x + p.w / 2, p.y + 20, p.x + p.w / 2, p.y + p.h, "#4a3826", 6);
    rect(ctx, p.x + 12, p.y + 16, p.w - 24, p.h * 0.62, "#e8dcc0");
    ctx.strokeStyle = "#8a6420"; ctx.lineWidth = 3;
    ctx.strokeRect(p.x + 12, p.y + 16, p.w - 24, p.h * 0.62);
    const pts = [[0.24, 0.68], [0.52, 0.3], [0.78, 0.6]];
    ctx.strokeStyle = "#b5443c"; ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach(([fx, fy], i) => {
      const px = p.x + 12 + fx * (p.w - 24), py = p.y + 16 + fy * p.h * 0.62;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath(); ctx.stroke();
    for (const [fx, fy] of pts) {
      const px = p.x + 12 + fx * (p.w - 24), py = p.y + 16 + fy * p.h * 0.62;
      poly(ctx, [[px - 8, py + 12], [px, py - 14], [px + 8, py + 12]], "#4a3826");
      circle(ctx, px, py - 16, 4, pal.trim);
    }
  },
  barrel(ctx, p, pal) {
    for (let i = 0; i < 3; i++) {
      const bw = p.w * 0.36, bh = p.h * (i === 1 ? 0.92 : 0.78);
      const bx = p.x + i * p.w * 0.32, by = p.y + p.h - bh;
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade("#5a4030", i * 8 - 6); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2); ctx.clip();
      for (const f of [0.16, 0.5, 0.84]) rect(ctx, bx, by + bh * f - 4, bw, 8, "#33302e");
      for (let s = 1; s < 5; s++) line(ctx, bx + bw * s / 5, by, bx + bw * s / 5, by + bh, "rgba(0,0,0,0.3)", 2);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, by + 7, bw / 2 - 3, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade("#7a5a40", i * 6); ctx.fill();
    }
  },
  harp(ctx, p, pal) {
    ctx.strokeStyle = pal.trim; ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(p.x + 22, p.y + p.h);
    ctx.lineTo(p.x + 22, p.y + 10);
    ctx.quadraticCurveTo(p.x + p.w * 0.95, p.y + 16, p.x + p.w - 16, p.y + p.h * 0.72);
    ctx.stroke();
    line(ctx, p.x + 22, p.y + p.h, p.x + p.w - 16, p.y + p.h * 0.72, shade(pal.trim, -24), 11);
    for (let i = 0; i < 8; i++) {
      const fx = 30 + i * (p.w - 52) / 7;
      const topY = p.y + 14 + Math.pow(i / 7, 1.6) * p.h * 0.5;
      const botY = p.y + p.h - (i / 7) * p.h * 0.26;
      line(ctx, p.x + fx, topY, p.x + fx, botY, "rgba(240,220,170,0.75)", 1.6);
    }
  },
  bell(ctx, p, pal, time) {
    const cx = p.x + p.w / 2;
    rect(ctx, p.x - 26, p.y - 22, p.w + 52, 20, "#3a2c1e");
    line(ctx, cx, p.y - 4, cx, p.y + 26, "#2c2118", 9);
    const sway = Math.sin(time / 1600) * 0.016;
    ctx.save();
    ctx.translate(cx, p.y + 22); ctx.rotate(sway);
    const bw = p.w * 0.78, bh = p.h * 0.72;
    const grad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    grad.addColorStop(0, "#7a5a20"); grad.addColorStop(0.32, "#e8bc62");
    grad.addColorStop(0.55, "#c99634"); grad.addColorStop(1, "#6d4e16");
    ctx.beginPath();
    ctx.moveTo(-bw * 0.2, 0);
    ctx.quadraticCurveTo(-bw * 0.34, bh * 0.3, -bw * 0.42, bh * 0.78);
    ctx.quadraticCurveTo(-bw * 0.52, bh * 0.94, -bw * 0.5, bh);
    ctx.lineTo(bw * 0.5, bh);
    ctx.quadraticCurveTo(bw * 0.52, bh * 0.94, bw * 0.42, bh * 0.78);
    ctx.quadraticCurveTo(bw * 0.34, bh * 0.3, bw * 0.2, 0);
    ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = "rgba(60,40,10,0.55)"; ctx.lineWidth = 2.4;
    for (const f of [0.3, 0.62, 0.88]) {
      ctx.beginPath();
      ctx.ellipse(0, bh * f, bw * (0.34 + f * 0.16), bh * 0.045, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(60,40,10,0.8)";
    ctx.font = "17px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("☾ ★ ♞ ⚓ ✦ ♜ ☀ ♟", 0, bh * 0.52);
    circle(ctx, 0, bh + 12, 13, "#4a340e");
    ctx.restore();
    // Rope falling from the beam.
    ctx.strokeStyle = "#a88a5c"; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.w + 12, p.y - 12);
    ctx.quadraticCurveTo(p.x + p.w + 30, p.y + p.h * 0.5, p.x + p.w + 8, p.y + p.h * 0.94);
    ctx.stroke();
  },
};

export function propAt(chamberDef, x, y) {
  // Topmost (last drawn) prop wins.
  for (let i = chamberDef.props.length - 1; i >= 0; i--) {
    const p = chamberDef.props[i];
    if (x >= p.x - 6 && x <= p.x + p.w + 6 && y >= p.y - 8 && y <= p.y + p.h + 8) return p;
  }
  return null;
}

function drawClueMarks(ctx, p, pal, time) {
  // Chalk marks hidden in plain sight on the clue prop: three glyphs that
  // catch the light until the clue is found.
  const pulse = 0.55 + 0.45 * Math.sin(time / 420);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = pal.glow;
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "center";
  const marks = ["✦", "☾", "★"];
  marks.forEach((m, i) => {
    ctx.fillText(m, p.x + p.w / 2 + (i - 1) * 27, p.y - 14 + Math.sin(time / 500 + i) * 3);
  });
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = `rgba(240,198,109,${0.35 + 0.3 * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.roundRect(p.x - 7, p.y - 7, p.w + 14, p.h + 14, 12);
  ctx.stroke();
  ctx.restore();
}

function drawPropLabel(ctx, p, pal) {
  ctx.font = "small-caps bold 16px Georgia, serif";
  const w = ctx.measureText(p.label).width + 26;
  const x = Math.max(8, Math.min(960 - w - 8, p.x + p.w / 2 - w / 2));
  const y = Math.max(8, p.y - 42);
  roundRect(ctx, x, y, w, 27, 13, "rgba(14,10,22,0.92)");
  ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, 27, 13); ctx.stroke();
  ctx.fillStyle = "#f3e9d2";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(p.label, x + w / 2, y + 14);
  ctx.textBaseline = "alphabetic";
}

export function drawRoom(ctx, view) {
  const { chamber: ch, locksOpen, hoverId, focusId, examined, cluePropId, time, doorOpen01 } = view;
  const pal = ch.palette;
  ctx.clearRect(0, 0, ROOM_W, ROOM_H);
  drawShell(ctx, pal, time);
  drawWindow(ctx, ch.window, pal, time);
  drawDoor(ctx, pal, locksOpen, doorOpen01, time);

  const sorted = ch.props.slice().sort((a, b) => (a.y + a.h) - (b.y + b.h));
  for (const p of sorted) {
    shadow(ctx, p);
    const draw = PROP_DRAW[p.kind] || PROP_DRAW.cabinet;
    draw(ctx, p, pal, time);
    if (examined.has(p.id)) {
      circle(ctx, p.x + p.w - 4, p.y + 2, 9, "rgba(20,16,28,0.85)");
      ctx.fillStyle = "#7fc96b";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("✓", p.x + p.w - 4, p.y + 6);
    }
    if (p.id === cluePropId) drawClueMarks(ctx, p, pal, time);
    if (p.id === hoverId || p.id === focusId) {
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10, 12);
      ctx.stroke();
    }
  }
  const labelled = ch.props.find((p) => p.id === (hoverId || focusId));
  if (labelled) drawPropLabel(ctx, labelled, pal);

  // Dust motes in the lamplight.
  for (let i = 0; i < 34; i++) {
    const dx = (prand(i * 3) * 900 + time / 90 * (0.4 + prand(i))) % 960;
    const dy = 60 + ((prand(i * 7) * 520 + Math.sin(time / 1300 + i) * 16 + 520) % 520);
    circle(ctx, dx, dy, 1.3 + prand(i * 11) * 1.6, "rgba(255,240,200,0.16)");
  }

  // Vignette: unease at the edges.
  const vig = ctx.createRadialGradient(480, 310, 330, 480, 310, 720);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
}
