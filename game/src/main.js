// Komodo Card Clash — Duel Rimba. Browser shell: canvas rendering,
// mouse + keyboard input, animation, and screenshot staging (?shot=).
import { byId, KEYWORD_LABEL } from './cards.js';
import {
  newGame, startTurn, endTurn, canPlay, playCard, attack,
  legalTargets, aiTakeTurn, other, BOARD_MAX,
} from './engine.js';
import { rr, drawBackdrop, drawTable, drawEmblem, gem, wrapText } from './art.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

let state = newGame(seed);
let hover = null;          // {zone, index|uid}
let selected = null;       // attacker uid
let pending = null;        // hand index awaiting a bolt/bless target
let busyUntil = 0;         // rival turn animation lock
let floaters = [];         // {x,y,text,color,born}
let particles = [];        // {x,y,vx,vy,life,hue,size}
let shakes = new Map();    // uid|'you'|'foe' -> start time
let lunges = new Map();    // uid -> {t0, dx, dy}
let hits = [];             // clickable regions rebuilt every frame
let lastEventSound = 0;

const now = () => performance.now();

// ---------- layout ----------
const foeHero = { x: 640, y: 66, r: 44 };
const youHero = { x: 92, y: 612, r: 46 };
const endBtn = { x: 1112, y: 612, w: 142, h: 56 };
const boardY = { foe: 196, you: 372 };
const MIN_W = 106, MIN_H = 142;
const CARD_W = 122, CARD_H = 170;

function boardSlot(side, index, count) {
  const total = count * MIN_W + (count - 1) * 16;
  return { x: 640 - total / 2 + index * (MIN_W + 16), y: boardY[side], w: MIN_W, h: MIN_H };
}
function handSlot(index, count) {
  const spread = Math.min(112, 760 / Math.max(1, count));
  const total = spread * (count - 1);
  const lift = hover?.zone === 'hand' && hover.index === index ? 34 : 0;
  const tilt = count > 1 ? (index / (count - 1) - 0.5) * 0.07 : 0;
  return { x: 640 - total / 2 + index * spread - CARD_W / 2, y: 546 - lift, w: CARD_W, h: CARD_H, tilt };
}
function minionCenter(side, uid) {
  const board = state[side].board;
  const i = board.findIndex((m) => m.uid === uid);
  if (i < 0) return null;
  const s = boardSlot(side, i, board.length);
  return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
}

// ---------- effects ----------
function burst(x, y, hue, n = 16, power = 2.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random()) * power;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8, life: 1, hue, size: 2 + Math.random() * 3.4 });
  }
}
function floater(x, y, text, color) {
  floaters.push({ x, y, text, color, born: now() });
}

function drainEvents() {
  const t = now();
  for (const ev of state.events.splice(0)) {
    if (ev.kind === 'attack') {
      const from = minionCenter(ev.side, ev.uid);
      const to = ev.targetUid ? minionCenter(other(ev.side), ev.targetUid)
        : (ev.side === 'you' ? foeHero : youHero);
      if (from && to) lunges.set(ev.uid, { t0: t, dx: (to.x - from.x) * 0.55, dy: (to.y - from.y) * 0.55 });
      if (t - lastEventSound > 90) { sfx.attack(); lastEventSound = t; }
    } else if (ev.kind === 'minionHit') {
      const c = minionCenter(ev.side, ev.uid);
      if (c) { floater(c.x, c.y - 52, `-${ev.amount}`, '#ff8a7a'); burst(c.x, c.y, 14, 10, 2); }
      shakes.set(ev.uid, t);
    } else if (ev.kind === 'heroHit') {
      const c = ev.side === 'you' ? youHero : foeHero;
      floater(c.x, c.y - 58, `-${ev.amount}`, '#ff7a6b');
      burst(c.x, c.y, 8, 18, 3);
      shakes.set(ev.side, t);
      sfx.hit();
    } else if (ev.kind === 'heal') {
      const c = ev.side === 'you' ? youHero : foeHero;
      floater(c.x, c.y - 58, `+${ev.amount}`, '#8fe388');
      burst(c.x, c.y, 120, 14, 1.8);
      sfx.heal();
    } else if (ev.kind === 'death') {
      sfx.death();
    } else if (ev.kind === 'play') {
      sfx.play();
    } else if (ev.kind === 'bolt') sfx.bolt();
    else if (ev.kind === 'sweep') sfx.sweep();
    else if (ev.kind === 'bless') sfx.bless();
  }
  if (state.phase === 'over' && !drainEvents.celebrated) {
    drainEvents.celebrated = true;
    if (state.winner === 'you') { sfx.win(); for (let i = 0; i < 5; i++) burst(300 + i * 170, 240 + (i % 2) * 120, 45 + i * 40, 26, 3.6); }
    else sfx.lose();
  }
}

// ---------- game flow ----------
function begin() {
  state = newGame(seed + Math.floor(Math.random() * 100000));
  drainEvents.celebrated = false;
  selected = pending = null;
  state.phase = 'play';
  startTurn(state, 'you');
  state.log.unshift('The duel begins. Play a card, then attack!');
  sfx.turn();
}

function playerEndTurn() {
  if (state.phase !== 'play' || state.active !== 'you' || now() < busyUntil) return;
  selected = pending = null;
  endTurn(state); // rival turn starts
  busyUntil = now() + 1250;
  sfx.turn();
  setTimeout(() => {
    if (state.phase !== 'play') return;
    aiTakeTurn(state, 'foe');
    drainEvents();
    if (state.phase === 'play') {
      endTurn(state); // back to you
      sfx.turn();
    }
  }, 650);
}

function tryPlayHand(index) {
  const card = byId[state.you.hand[index]];
  if (!card || !canPlay(state, 'you', index)) return;
  const cry = card.cry?.[0];
  if (cry === 'bolt' || cry === 'bless') {
    pending = pending === index ? null : index;
    selected = null;
    sfx.click();
    return;
  }
  pending = null;
  if (playCard(state, 'you', index)) drainEvents();
}

function clickMinion(side, uid) {
  if (pending !== null) {
    const card = byId[state.you.hand[pending]];
    const cry = card?.cry?.[0];
    if (cry === 'bolt' || (cry === 'bless' && side === 'you')) {
      const idx = pending;
      pending = null;
      if (playCard(state, 'you', idx, { side, uid })) drainEvents();
    }
    return;
  }
  if (side === 'you') {
    const m = state.you.board.find((x) => x.uid === uid);
    if (m?.ready && m.atk > 0) { selected = selected === uid ? null : uid; sfx.click(); }
    return;
  }
  if (selected !== null) {
    if (attack(state, 'you', selected, { uid })) { selected = null; drainEvents(); }
    else floater(640, 150, 'Guard must be attacked first!', '#ffd98a');
  }
}

function clickHero(side) {
  if (pending !== null) {
    const card = byId[state.you.hand[pending]];
    if (card?.cry?.[0] === 'bolt') {
      const idx = pending;
      pending = null;
      if (playCard(state, 'you', idx, { side, uid: null })) drainEvents();
    }
    return;
  }
  if (side === 'foe' && selected !== null) {
    if (attack(state, 'you', selected, { uid: null })) { selected = null; drainEvents(); }
    else floater(640, 150, 'Guard must be attacked first!', '#ffd98a');
  }
}

// ---------- drawing pieces ----------
function drawCardFace(card, x, y, w, h, opts = {}) {
  ctx.save();
  if (opts.tilt) { ctx.translate(x + w / 2, y + h); ctx.rotate(opts.tilt); ctx.translate(-w / 2, -h); x = 0; y = 0; }
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = opts.glow ? 22 : 10;
  ctx.shadowOffsetY = 5;
  if (opts.glow) ctx.shadowColor = 'rgba(255,209,102,0.85)';
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, `hsl(${card.hue} 42% 30%)`);
  body.addColorStop(0.5, `hsl(${card.hue} 38% 22%)`);
  body.addColorStop(1, '#1d150d');
  rr(ctx, x, y, w, h, 13);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = opts.glow ? '#ffd166' : `hsl(${card.hue} 55% 58%)`;
  ctx.lineWidth = opts.glow ? 3.4 : 2.2;
  ctx.stroke();

  // Art window.
  const ax = x + 8, ay = y + 30, aw = w - 16, ah = h * 0.36;
  const art = ctx.createRadialGradient(ax + aw / 2, ay + ah / 2, 6, ax + aw / 2, ay + ah / 2, aw * 0.75);
  art.addColorStop(0, `hsl(${card.hue} 62% 46%)`);
  art.addColorStop(1, `hsl(${card.hue} 55% 20%)`);
  rr(ctx, ax, ay, aw, ah, 9);
  ctx.fillStyle = art;
  ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 9);
  ctx.clip();
  ctx.fillStyle = 'rgba(10,30,20,0.35)';
  ctx.beginPath(); ctx.ellipse(ax + aw / 2, ay + ah + 8, aw * 0.62, ah * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  drawEmblem(ctx, card.kind, ax + aw / 2, ay + ah / 2 + 2, Math.min(aw, ah) * 0.34, card.hue);
  ctx.restore();
  rr(ctx, ax, ay, aw, ah, 9);
  ctx.strokeStyle = 'rgba(255,240,210,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Name banner.
  ctx.fillStyle = '#fff3d6';
  ctx.font = `700 ${card.name.length > 14 ? 11.5 : w > 112 ? 14.5 : 12.5}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.name, x + w / 2 + 11, y + 16, w - 40);

  // Rules text.
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  ctx.font = `${w > 112 ? 11.5 : 10.5}px Georgia, serif`;
  wrapText(ctx, card.text, x + w / 2, ay + ah + 16, w - 18, 13.5, h > 150 ? 3 : 2);

  // Keyword chips.
  let chipX = x + (card.kind === 'spell' ? 10 : 34);
  ctx.font = '800 8.5px Verdana, sans-serif';
  for (const kw of card.kw) {
    const label = KEYWORD_LABEL[kw];
    const cw = ctx.measureText(label).width + 12;
    rr(ctx, chipX, y + h - 24, cw, 15, 7);
    ctx.fillStyle = kw === 'guard' ? '#31597f' : kw === 'rush' ? '#8a4b12' : '#3f6b2f';
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(label, chipX + cw / 2, y + h - 16);
    chipX += cw + 5;
  }

  gem(ctx, x + 15, y + 15, 14, 205, card.cost);
  if (card.kind !== 'spell') {
    gem(ctx, x + 15, y + h - 15, 14, 36, opts.atk ?? card.atk);
    const hurt = opts.hp !== undefined && opts.hp < (opts.maxHp ?? card.hp);
    gem(ctx, x + w - 15, y + h - 15, 14, hurt ? 4 : 128, opts.hp ?? card.hp);
  } else {
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.font = '800 9px Verdana, sans-serif';
    ctx.fillText('SPELL', x + w - 26, y + h - 15);
  }
  if (opts.dim) {
    rr(ctx, x, y, w, h, 13);
    ctx.fillStyle = 'rgba(8,10,8,0.52)';
    ctx.fill();
  }
  ctx.restore();
}

function drawCardBack(x, y, w, h, tilt = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#7c2d24');
  g.addColorStop(1, '#4a1a14');
  rr(ctx, -w / 2, -h / 2, w, h, 10);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#e8b45a';
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 7);
  ctx.strokeStyle = 'rgba(232,180,90,0.55)';
  ctx.stroke();
  drawEmblem(ctx, 'dragon', 0, 0, w * 0.3, 40);
  ctx.restore();
}

function drawHero(side, c, t) {
  const s = state[side];
  const shakeT = shakes.get(side);
  const dx = shakeT && t - shakeT < 320 ? Math.sin((t - shakeT) * 0.09) * 5 : 0;
  ctx.save();
  ctx.translate(dx, 0);
  const targetable = side === 'foe' && state.phase === 'play' &&
    (selected !== null || pending !== null) && legalTargets(state, 'you').hero;
  ctx.shadowColor = targetable ? 'rgba(255,90,70,0.95)' : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = targetable ? 26 : 14;
  const g = ctx.createRadialGradient(c.x - 14, c.y - 16, 8, c.x, c.y, c.r + 8);
  g.addColorStop(0, `hsl(${s.hue} 58% 44%)`);
  g.addColorStop(1, `hsl(${s.hue} 55% 20%)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = targetable ? '#ff7a5c' : '#e8b45a';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  drawEmblem(ctx, side === 'you' ? 'dragon' : 'bird', c.x, c.y + 2, c.r * 0.62, s.hue);
  gem(ctx, c.x + c.r - 4, c.y + c.r - 6, 17, 4, s.hp);

  ctx.textAlign = side === 'you' ? 'left' : 'center';
  const tx = side === 'you' ? c.x + c.r + 14 : c.x;
  const ty = side === 'you' ? c.y - 16 : c.y + c.r + 20;
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 19px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.fillText(s.name, tx, ty);
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,240,210,0.85)';
  ctx.fillText(s.title, tx, ty + 19);
  ctx.shadowBlur = 0;
  ctx.restore();
  hits.push({ zone: 'hero', side, x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 });
}

function drawMana(side, x, y) {
  const s = state[side];
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '700 14px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(`Mana ${s.mana}/${s.manaCap}`, x, y);
  ctx.shadowBlur = 0;
  for (let i = 0; i < 10; i++) {
    const cx = x + 8 + i * 19, cy = y + 18;
    const full = i < s.mana;
    const cap = i < s.manaCap;
    ctx.beginPath(); ctx.arc(cx, cy, 7.4, 0, Math.PI * 2);
    ctx.fillStyle = full ? '#57b6ff' : cap ? 'rgba(87,182,255,0.25)' : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = full ? '#dff2ff' : 'rgba(200,230,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,210,0.85)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`Deck ${s.deck.length} · Hand ${s.hand.length}`, x, y + 46);
  ctx.restore();
}

function drawBoard(side, t) {
  const s = state[side];
  const legal = side === 'foe' && state.phase === 'play' && selected !== null
    ? legalTargets(state, 'you').minions : [];
  s.board.forEach((m, i) => {
    const slot = boardSlot(side, i, s.board.length);
    let { x, y } = slot;
    const lunge = lunges.get(m.uid);
    if (lunge && t - lunge.t0 < 460) {
      const p = Math.sin(((t - lunge.t0) / 460) * Math.PI);
      x += lunge.dx * p;
      y += lunge.dy * p;
    }
    const shakeT = shakes.get(m.uid);
    if (shakeT && t - shakeT < 320) x += Math.sin((t - shakeT) * 0.1) * 4;
    const readyGlow = side === 'you' && state.active === 'you' && m.ready && m.atk > 0;
    const targetGlow = legal.includes(m.uid) || (pending !== null && (side === 'foe' || byId[state.you.hand[pending]]?.cry?.[0] === 'bless'));
    drawCardFace(byId[m.cardId], x, y, slot.w, slot.h, {
      atk: m.atk, hp: m.hp, maxHp: m.maxHp,
      glow: readyGlow || targetGlow || selected === m.uid,
      dim: side === 'you' && state.active === 'you' && !m.ready,
    });
    if (selected === m.uid) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      rr(ctx, x - 6, y - 6, slot.w + 12, slot.h + 12, 16);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    hits.push({ zone: 'minion', side, uid: m.uid, x: slot.x, y: slot.y, w: slot.w, h: slot.h });
  });
  if (s.board.length === 0) {
    ctx.fillStyle = 'rgba(255,240,210,0.4)';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(side === 'foe' ? 'The rival board is empty — strike the hero!' : 'Your board is empty — play a creature card.',
      640, boardY[side] + MIN_H / 2);
  }
}

function drawHand() {
  const hand = state.you.hand;
  hand.forEach((id, i) => {
    const card = byId[id];
    const slot = handSlot(i, hand.length);
    const playable = state.phase === 'play' && state.active === 'you' && canPlay(state, 'you', i);
    drawCardFace(card, slot.x, slot.y, slot.w, slot.h, {
      tilt: slot.tilt, glow: playable || pending === i, dim: !playable && state.phase === 'play',
    });
    hits.push({ zone: 'hand', index: i, x: slot.x, y: slot.y, w: slot.w, h: slot.h });
  });
}

function drawFoeHand() {
  const n = state.foe.hand.length;
  for (let i = 0; i < n; i++) {
    const spread = Math.min(46, 420 / Math.max(1, n));
    drawCardBack(640 - (spread * (n - 1)) / 2 + i * spread - 31, -34, 62, 88, (i - (n - 1) / 2) * 0.05);
  }
}

function drawLog() {
  ctx.save();
  rr(ctx, 18, 128, 196, 196, 14);
  ctx.fillStyle = 'rgba(10,24,18,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,180,90,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BATTLE LOG', 32, 150);
  ctx.font = '12px Georgia, serif';
  let logY = 172;
  state.log.slice(0, 5).forEach((line, i) => {
    ctx.fillStyle = i === 0 ? '#fff3d6' : 'rgba(255,240,210,0.62)';
    const used = wrapText(ctx, line, 32, logY, 168, 13, 2);
    logY += used * 13 + 7;
  });
  ctx.restore();
}

function drawHud(t) {
  drawMana('foe', 24, 40);
  drawMana('you', 1052, 500);
  drawLog();

  // Turn banner + hints.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 17px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 6;
  const banner = state.phase !== 'play' ? ''
    : state.active === 'you' ? `Turn ${state.turn} — your move, Keeper`
    : 'Cendrawasih Gold is thinking…';
  ctx.fillText(banner, 640, 536);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,240,210,0.85)';
  const hint = pending !== null ? 'Choose a target for your spell (Esc to cancel).'
    : selected !== null ? 'Now click an enemy minion — or the rival hero.'
    : 'Click a glowing card to play it · click a ready minion, then a target · Space ends turn';
  if (state.phase === 'play') ctx.fillText(hint, 640, 176);
  ctx.shadowBlur = 0;
  ctx.restore();

  // End turn button.
  const mine = state.phase === 'play' && state.active === 'you' && t >= busyUntil;
  ctx.save();
  ctx.shadowColor = mine ? 'rgba(255,180,80,0.65)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = mine ? 20 : 8;
  const g = ctx.createLinearGradient(endBtn.x, endBtn.y, endBtn.x, endBtn.y + endBtn.h);
  g.addColorStop(0, mine ? '#c94f2e' : '#5c4a38');
  g.addColorStop(1, mine ? '#8f2f1a' : '#3d2f22');
  rr(ctx, endBtn.x, endBtn.y, endBtn.w, endBtn.h, 16);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = mine ? '#ffd166' : 'rgba(255,240,210,0.35)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 17px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('END TURN', endBtn.x + endBtn.w / 2, endBtn.y + endBtn.h / 2 - 8);
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,246,224,0.8)';
  ctx.fillText('Space', endBtn.x + endBtn.w / 2, endBtn.y + endBtn.h / 2 + 14);
  ctx.restore();
  hits.push({ zone: 'end', ...endBtn });

  ctx.save();
  ctx.fillStyle = 'rgba(255,240,210,0.75)';
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`R restart · M ${isMuted() ? 'unmute' : 'mute'}`, 22, 700);
  ctx.restore();
}

function drawTitle(t) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,14,0.45)';
  ctx.fillRect(0, 0, W, H);
  drawEmblem(ctx, 'dragon', 470, 218, 74, 8);
  drawEmblem(ctx, 'bird', 810, 218, 74, 45);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 74px Georgia, serif';
  ctx.fillText('KOMODO CARD CLASH', 640, 356);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'italic 700 34px Georgia, serif';
  ctx.fillText('— Duel Rimba —', 640, 404);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  wrapText(ctx, 'Komodo Crimson duels Cendrawasih Gold across a jungle table. Spend mana, summon rimba creatures, '
    + 'respect Guard, strike with Rush and Venom, and bring the rival hero from 30 health to zero.',
    640, 448, 780, 24, 3);
  ctx.shadowBlur = 0;

  const pulse = 1 + Math.sin(t * 0.004) * 0.025;
  ctx.save();
  ctx.translate(640, 566);
  ctx.scale(pulse, pulse);
  const g = ctx.createLinearGradient(0, -34, 0, 34);
  g.addColorStop(0, '#d65a33');
  g.addColorStop(1, '#93331c');
  rr(ctx, -150, -34, 300, 68, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 24px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  START DUEL', 0, 1);
  ctx.restore();
  hits.push({ zone: 'start', x: 490, y: 532, w: 300, h: 68 });

  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  ctx.font = '13.5px Verdana, sans-serif';
  ctx.fillText('Mouse + keyboard · Enter to start · Space end turn · R restart · M mute', 640, 648);
  ctx.restore();
}

function drawOver(t) {
  const won = state.winner === 'you';
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20,26,6,0.55)' : 'rgba(10,8,16,0.62)';
  ctx.fillRect(0, 0, W, H);
  drawEmblem(ctx, won ? 'dragon' : 'bird', 640, 208, 82, won ? 8 : 45);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = won ? '#ffd98a' : '#c9d4ff';
  ctx.font = '800 72px Georgia, serif';
  ctx.fillText(won ? 'VICTORY!' : 'DEFEAT', 640, 372);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'italic 700 26px Georgia, serif';
  ctx.fillText(won ? 'The rimba bows to Komodo Crimson.' : 'Cendrawasih Gold keeps the canopy… this time.', 640, 416);
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Duel finished on turn ${state.turn} · Your health ${Math.max(0, state.you.hp)} · Rival health ${Math.max(0, state.foe.hp)}`, 640, 452);
  ctx.shadowBlur = 0;
  const pulse = 1 + Math.sin(t * 0.004) * 0.025;
  ctx.save();
  ctx.translate(640, 540);
  ctx.scale(pulse, pulse);
  const g = ctx.createLinearGradient(0, -32, 0, 32);
  g.addColorStop(0, '#d65a33');
  g.addColorStop(1, '#93331c');
  rr(ctx, -150, -32, 300, 64, 18);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 22px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('↻  DUEL AGAIN', 0, 1);
  ctx.restore();
  hits.push({ zone: 'start', x: 490, y: 508, w: 300, h: 64 });
  ctx.restore();
}

function drawEffects(t) {
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.life -= 0.022;
    ctx.fillStyle = `hsla(${p.hue} 90% 65% / ${Math.max(0, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  floaters = floaters.filter((f) => t - f.born < 1150);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 26px Georgia, serif';
  for (const f of floaters) {
    const age = (t - f.born) / 1150;
    ctx.globalAlpha = 1 - age * age;
    ctx.fillStyle = f.color;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText(f.text, f.x, f.y - age * 46);
  }
  ctx.restore();
}

function frame(t) {
  hits = [];
  drawBackdrop(ctx, W, H, t);
  drawTable(ctx, W, H);
  if (state.phase !== 'title') {
    drawFoeHand();
    drawBoard('foe', t);
    drawBoard('you', t);
    drawHero('foe', foeHero, t);
    drawHero('you', youHero, t);
    drawHand();
    drawHud(t);
  }
  drawEffects(t);
  if (state.phase === 'title') drawTitle(t);
  if (state.phase === 'over') drawOver(t);
  requestAnimationFrame(frame);
}

// ---------- input ----------
function pos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) };
}
function hitAt(p) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return h;
  }
  return null;
}

canvas.addEventListener('pointermove', (ev) => {
  const h = hitAt(pos(ev));
  hover = h && (h.zone === 'hand' || h.zone === 'minion') ? h : null;
  canvas.style.cursor = h ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  const h = hitAt(pos(ev));
  if (!h) { selected = null; pending = null; return; }
  if (h.zone === 'start') { begin(); return; }
  if (state.phase !== 'play' || state.active !== 'you' || now() < busyUntil) return;
  if (h.zone === 'end') playerEndTurn();
  else if (h.zone === 'hand') tryPlayHand(h.index);
  else if (h.zone === 'minion') clickMinion(h.side, h.uid);
  else if (h.zone === 'hero') clickHero(h.side);
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (k === 'r') { begin(); return; }
  if (state.phase !== 'play') {
    if (k === 'enter' || k === ' ') { ev.preventDefault(); begin(); }
    return;
  }
  if (k === ' ') { ev.preventDefault(); playerEndTurn(); }
  else if (k === 'escape') { selected = null; pending = null; }
  else if (/^[1-8]$/.test(k)) tryPlayHand(Number(k) - 1);
});

// ---------- screenshot staging: real states reached through the engine ----------
function stageShot(name) {
  state = newGame(seed);
  drainEvents.celebrated = true; // no confetti burst in stills
  if (name === 'start') { state.phase = 'title'; return; }
  state.phase = 'play';
  // Play several honest turns with the AI on both sides to reach a
  // believable mid-game table, then hand the turn to the player.
  for (let round = 0; round < 5 && state.phase === 'play'; round++) {
    startTurn(state, 'you');
    aiTakeTurn(state, 'you');
    if (state.phase !== 'play') break;
    startTurn(state, 'foe');
    aiTakeTurn(state, 'foe');
  }
  state.events.length = 0;
  if (name === 'end') {
    state.foe.hp = 0;
    state.phase = 'over';
    state.winner = 'you';
    return;
  }
  startTurn(state, 'you');
  state.events.length = 0;
  // Make sure the hand shows a spread of costs for the camera.
  state.you.mana = Math.max(state.you.mana, 6);
  if (name === 'battle') {
    const attacker = state.you.board.find((m) => m.ready && m.atk > 0);
    if (attacker) {
      selected = attacker.uid;
      const target = state.foe.board[0];
      const from = minionCenter('you', attacker.uid);
      if (from) burst(from.x, from.y - 30, 45, 22, 3);
      if (target) {
        const to = minionCenter('foe', target.uid);
        if (to) { floater(to.x, to.y - 56, `-${attacker.atk}`, '#ff8a7a'); burst(to.x, to.y, 14, 20, 3); }
      }
    }
    floater(640, 348, 'Harimau Bayang strikes!', '#ffd98a');
  }
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);

// Exposed for headless checks; harmless in play.
window.__duel = { get state() { return state; }, begin, BOARD_MAX };
