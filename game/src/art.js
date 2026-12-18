// All art is drawn in code on canvas: layered jungle, carved-wood table,
// and a distinct emblem for every creature kind. No image files at all.

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function leaf(ctx, x, y, len, angle, hue, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = `hsl(${hue} 45% 26%)`;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.22, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.22, 0, 0);
  ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 40% 18%)`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(len * 0.96, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawBackdrop(ctx, W, H, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d2b26');
  sky.addColorStop(0.45, '#123a2c');
  sky.addColorStop(1, '#0a1f1a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Moon glow behind the canopy.
  const moon = ctx.createRadialGradient(W * 0.82, 92, 8, W * 0.82, 92, 190);
  moon.addColorStop(0, 'rgba(255,236,180,0.85)');
  moon.addColorStop(0.25, 'rgba(255,220,150,0.28)');
  moon.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f7e7bb';
  ctx.beginPath(); ctx.arc(W * 0.82, 92, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,190,140,0.5)';
  ctx.beginPath(); ctx.arc(W * 0.82 - 12, 82, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.82 + 10, 104, 5, 0, Math.PI * 2); ctx.fill();

  // Distant canopy silhouettes.
  for (let layer = 0; layer < 3; layer++) {
    const base = 150 + layer * 46;
    ctx.fillStyle = `hsl(152 42% ${13 + layer * 4}%)`;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) {
      const y = base + Math.sin(x * 0.011 + layer * 2.1) * 26 + Math.sin(x * 0.031 + layer) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // Drifting fireflies.
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 173.3 + Math.sin(t * 0.0004 + i) * 26) % W + W) % W;
    const fy = 70 + ((i * 97.7 + Math.cos(t * 0.0005 + i * 1.7) * 20) % (H - 160));
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0016 + i * 2.3));
    ctx.fillStyle = `rgba(255,224,130,${0.5 * glow})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.1, 0, Math.PI * 2); ctx.fill();
  }

  // Foreground leaves framing the table.
  const sway = Math.sin(t * 0.0007) * 0.03;
  for (let i = 0; i < 7; i++) {
    leaf(ctx, -30, 40 + i * 96, 210 - i * 12, 0.5 + i * 0.16 + sway, 140, 0.75);
    leaf(ctx, W + 30, 30 + i * 98, 205 - i * 11, Math.PI - 0.5 - i * 0.15 - sway, 148, 0.75);
  }
  leaf(ctx, 60, -26, 240, 1.15 + sway, 136, 0.8);
  leaf(ctx, W - 70, -26, 250, Math.PI - 1.1 - sway, 144, 0.8);
}

export function drawTable(ctx, W, H) {
  const x = 150, y = 118, w = W - 300, h = H - 236;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  const wood = ctx.createLinearGradient(x, y, x, y + h);
  wood.addColorStop(0, '#5d3d22');
  wood.addColorStop(0.5, '#6f4a28');
  wood.addColorStop(1, '#4e331c');
  rr(ctx, x, y, w, h, 30);
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.restore();

  // Planks + grain.
  ctx.save();
  rr(ctx, x, y, w, h, 30);
  ctx.clip();
  for (let i = 1; i < 6; i++) {
    ctx.strokeStyle = 'rgba(40,24,10,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + (h / 6) * i); ctx.lineTo(x + w, y + (h / 6) * i); ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const gy = y + ((i * 53.7) % h);
    const gx = x + ((i * 211.3) % w);
    ctx.strokeStyle = `rgba(255,214,150,${0.04 + (i % 5) * 0.012})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 60, gy + 3, gx + 130, gy);
    ctx.stroke();
  }
  // Carved centre ring.
  ctx.strokeStyle = 'rgba(255,205,120,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W / 2, H / 2 - 8, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,120,0.18)';
  ctx.beginPath(); ctx.arc(W / 2, H / 2 - 8, 76, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,140,0.4)';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('· D U E L   R I M B A ·', W / 2, H / 2 - 2);
  ctx.restore();

  rr(ctx, x, y, w, h, 30);
  ctx.strokeStyle = '#2e1c0e';
  ctx.lineWidth = 4;
  ctx.stroke();
  rr(ctx, x + 9, y + 9, w - 18, h - 18, 24);
  ctx.strokeStyle = 'rgba(255,205,120,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// A simple, bold emblem per creature kind, centred on (cx, cy), radius r.
export function drawEmblem(ctx, kind, cx, cy, r, hue) {
  ctx.save();
  ctx.translate(cx, cy);
  const main = `hsl(${hue} 68% 52%)`;
  const dark = `hsl(${hue} 62% 34%)`;
  const light = `hsl(${hue} 80% 72%)`;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'bird') {
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.52, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.3, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.4, -r * 0.25);
      ctx.quadraticCurveTo(s * r * 1.15, -r * 0.75, s * r * 1.05, r * 0.25);
      ctx.quadraticCurveTo(s * r * 0.62, r * 0.1, s * r * 0.42, r * 0.35);
      ctx.fill();
      ctx.strokeStyle = light; ctx.lineWidth = r * 0.09;
      ctx.beginPath();
      ctx.moveTo(s * r * 0.12, -r * 0.62);
      ctx.quadraticCurveTo(s * r * 0.55, -r * 1.05, s * r * 0.95, -r * 0.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#f4b942';
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, -r * 0.42); ctx.lineTo(r * 0.16, -r * 0.42); ctx.lineTo(0, -r * 0.14);
    ctx.closePath(); ctx.fill();
    eyes(ctx, r, -r * 0.52, r * 0.22);
  } else if (kind === 'serpent') {
    ctx.strokeStyle = main; ctx.lineWidth = r * 0.34;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.62);
    ctx.bezierCurveTo(-r * 0.1, r * 0.95, r * 0.75, r * 0.35, r * 0.2, -r * 0.05);
    ctx.bezierCurveTo(-r * 0.3, -r * 0.42, -r * 0.55, -r * 0.2, -r * 0.35, -r * 0.62);
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.68, r * 0.34, r * 0.27, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e5484d'; ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.moveTo(-r * 0.58, -r * 0.8); ctx.lineTo(-r * 0.92, -r * 0.98);
    ctx.moveTo(-r * 0.92, -r * 0.98); ctx.lineTo(-r * 1.02, -r * 0.82);
    ctx.moveTo(-r * 0.92, -r * 0.98); ctx.lineTo(-r * 0.8, -r * 1.12);
    ctx.stroke();
    eyes(ctx, r, -r * 0.72, r * 0.15, -r * 0.34);
  } else if (kind === 'dragon') {
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, r * 0.22, r * 0.58, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -r * 0.42, r * 0.44, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.3, r * 0.3, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.3, -r * 0.68);
      ctx.quadraticCurveTo(s * r * 0.85, -r * 1.05, s * r * 0.95, -r * 0.55);
      ctx.quadraticCurveTo(s * r * 0.6, -r * 0.62, s * r * 0.42, -r * 0.45);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * r * 0.5, r * 0.05);
      ctx.quadraticCurveTo(s * r * 1.2, -r * 0.5, s * r * 1.1, r * 0.45);
      ctx.quadraticCurveTo(s * r * 0.72, r * 0.3, s * r * 0.55, r * 0.5);
      ctx.fill();
    }
    ctx.fillStyle = '#fff7e0';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.13 - r * 0.05, -r * 0.2);
      ctx.lineTo(i * r * 0.13 + r * 0.05, -r * 0.2);
      ctx.lineTo(i * r * 0.13, -r * 0.05);
      ctx.closePath(); ctx.fill();
    }
    eyes(ctx, r, -r * 0.52, r * 0.2);
  } else if (kind === 'plant') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = i % 2 ? main : dark;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.46, r * 0.3, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.75)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f4b942';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a12';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = main;
    rr(ctx, -r * 0.55, -r * 0.85, r * 1.1, r * 1.7, r * 0.18); ctx.fill();
    ctx.fillStyle = dark;
    rr(ctx, -r * 0.72, -r * 1.0, r * 1.44, r * 0.34, r * 0.12); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.moveTo(-r * 0.34, r * 0.18); ctx.lineTo(r * 0.34, r * 0.18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.34, r * 0.48); ctx.lineTo(r * 0.34, r * 0.48); ctx.stroke();
    eyes(ctx, r, -r * 0.28, r * 0.09);
  } else if (kind === 'sage') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.quadraticCurveTo(r * 0.72, -r * 0.4, r * 0.58, r * 0.85);
    ctx.lineTo(-r * 0.58, r * 0.85);
    ctx.quadraticCurveTo(-r * 0.72, -r * 0.4, 0, -r * 0.95);
    ctx.fill();
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.34, r * 0.34, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.5, r * 0.24, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = r * 0.11;
    ctx.beginPath(); ctx.moveTo(r * 0.62, r * 0.9); ctx.lineTo(r * 0.8, -r * 0.75); ctx.stroke();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(r * 0.82, -r * 0.85, r * 0.17, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, r, -r * 0.36, r * 0.16);
  } else if (kind === 'spell') {
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 1.0);
    ctx.lineTo(-r * 0.42, r * 0.12);
    ctx.lineTo(-r * 0.02, r * 0.12);
    ctx.lineTo(-r * 0.2, r * 1.0);
    ctx.lineTo(r * 0.48, -r * 0.18);
    ctx.lineTo(r * 0.05, -r * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = light; ctx.lineWidth = r * 0.07; ctx.stroke();
  } else {
    // beast: horned head, ears, muzzle
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.62, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.36, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.42, -r * 0.55);
      ctx.quadraticCurveTo(s * r * 0.95, -r * 1.05, s * r * 1.0, -r * 0.45);
      ctx.quadraticCurveTo(s * r * 0.68, -r * 0.6, s * r * 0.55, -r * 0.3);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s * r * 0.66, -r * 0.28, r * 0.2, r * 0.32, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a2415';
    ctx.beginPath(); ctx.ellipse(0, r * 0.34, r * 0.15, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    eyes(ctx, r, -r * 0.18, r * 0.26);
  }
  ctx.restore();
}

function eyes(ctx, r, y, spread, cx = 0) {
  ctx.fillStyle = '#1c1208';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(cx + s * spread, y, r * 0.085, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.arc(cx + s * spread + r * 0.03, y - r * 0.03, r * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1208';
  }
}

export function gem(ctx, cx, cy, r, hue, label) {
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
  g.addColorStop(0, `hsl(${hue} 90% 78%)`);
  g.addColorStop(0.55, `hsl(${hue} 80% 52%)`);
  g.addColorStop(1, `hsl(${hue} 75% 34%)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,220,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fffaf0';
  ctx.font = `800 ${Math.round(r * 1.15)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 3;
  ctx.fillText(String(label), cx, cy + 1);
  ctx.restore();
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return Math.min(lines.length, maxLines);
}
