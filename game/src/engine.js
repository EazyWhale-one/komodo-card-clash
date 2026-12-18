// Duel engine: pure rules, no rendering. The browser shell and the
// headless simulation both drive this same state machine, so a game
// that finishes in simulation finishes on the table too.
import { byId, buildDeck } from './cards.js';

export const BOARD_MAX = 5;
export const HAND_MAX = 8;
export const HERO_HP = 30;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let uidSeq = 1;

function shuffled(ids, rng) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function freshSide(name, title, hue) {
  return {
    name, title, hue,
    hp: HERO_HP, maxHp: HERO_HP,
    mana: 0, manaCap: 0,
    deck: [], hand: [], board: [],
    fatigue: 0,
  };
}

export function newGame(seed = 7) {
  const rng = makeRng(seed);
  const state = {
    rng,
    turn: 0,
    active: 'you',
    phase: 'title', // title | play | over
    winner: null,
    log: [],
    events: [], // {kind, side, uid, amount, text} for animation + sound
    you: freshSide('Komodo Crimson', 'You · Keeper of the Rimba', 8),
    foe: freshSide('Cendrawasih Gold', 'Rival · Voice of the Canopy', 45),
  };
  state.you.deck = shuffled(buildDeck(), rng);
  state.foe.deck = shuffled(buildDeck(), rng);
  for (let i = 0; i < 4; i++) drawCard(state, 'you', true);
  for (let i = 0; i < 4; i++) drawCard(state, 'foe', true);
  return state;
}

export const other = (side) => (side === 'you' ? 'foe' : 'you');

function note(state, text) {
  state.log.unshift(text);
  if (state.log.length > 7) state.log.pop();
}

export function drawCard(state, side, silent = false) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    hurtHero(state, side, s.fatigue, 'fatigue');
    if (!silent) note(state, `${s.name} is out of cards — fatigue ${s.fatigue}.`);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) {
    if (!silent) note(state, `${s.name}'s hand is full; a card burns away.`);
    return null;
  }
  s.hand.push(id);
  return id;
}

function hurtHero(state, side, amount, why = 'hit') {
  const s = state[side];
  s.hp -= amount;
  state.events.push({ kind: 'heroHit', side, amount, why });
  if (s.hp <= 0 && state.phase !== 'over') {
    state.phase = 'over';
    state.winner = other(side);
    note(state, `${state[state.winner].name} wins the duel!`);
  }
}

function healHero(state, side, amount) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed;
  if (healed > 0) state.events.push({ kind: 'heal', side, amount: healed });
  return healed;
}

export function startTurn(state, side) {
  const s = state[side];
  state.active = side;
  if (side === 'you') state.turn += 1;
  s.manaCap = Math.min(10, s.manaCap + 1);
  s.mana = s.manaCap;
  for (const m of s.board) m.ready = true;
  drawCard(state, side);
}

export function canPlay(state, side, handIndex) {
  if (state.phase !== 'play' || state.active !== side) return false;
  const s = state[side];
  const card = byId[s.hand[handIndex]];
  if (!card || card.cost > s.mana) return false;
  if (card.kind !== 'spell' && s.board.length >= BOARD_MAX) return false;
  if (card.cry?.[0] === 'bless' && s.board.length === 0) return false;
  return true;
}

// target: {side, uid|null} for bolt/bless; null otherwise.
export function playCard(state, side, handIndex, target = null) {
  if (!canPlay(state, side, handIndex)) return false;
  const s = state[side];
  const card = byId[s.hand[handIndex]];
  s.hand.splice(handIndex, 1);
  s.mana -= card.cost;
  note(state, `${s.name} plays ${card.name}.`);
  state.events.push({ kind: 'play', side, cardId: card.id });

  if (card.kind !== 'spell') {
    const minion = {
      uid: uidSeq++, cardId: card.id, name: card.name,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      kw: [...card.kw], hue: card.hue, kind: card.kind,
      ready: card.kw.includes('rush'), born: state.turn,
    };
    s.board.push(minion);
    if (card.cry) resolveCry(state, side, card, target);
    sweepDead(state);
    return true;
  }
  resolveCry(state, side, card, target);
  sweepDead(state);
  return true;
}

function resolveCry(state, side, card, target) {
  const [kind, amount] = card.cry;
  const foe = other(side);
  if (kind === 'heal') healHero(state, side, amount);
  else if (kind === 'draw') for (let i = 0; i < amount; i++) drawCard(state, side);
  else if (kind === 'spring') { healHero(state, side, amount); drawCard(state, side); }
  else if (kind === 'sweep') {
    for (const m of [...state[foe].board]) damageMinion(state, foe, m, amount);
    state.events.push({ kind: 'sweep', side });
  } else if (kind === 'bolt') {
    if (target?.uid) {
      const m = state[target.side].board.find((x) => x.uid === target.uid);
      if (m) damageMinion(state, target.side, m, amount);
    } else {
      hurtHero(state, target?.side ?? foe, amount, 'bolt');
    }
    state.events.push({ kind: 'bolt', side });
  } else if (kind === 'bless') {
    const m = state[side].board.find((x) => x.uid === target?.uid) ?? state[side].board[0];
    if (m) { m.atk += amount; m.hp += amount; m.maxHp += amount; state.events.push({ kind: 'bless', side, uid: m.uid }); }
  }
}

function damageMinion(state, side, minion, amount, venom = false) {
  minion.hp -= amount;
  if (venom && amount > 0) minion.hp = Math.min(minion.hp, 0);
  state.events.push({ kind: 'minionHit', side, uid: minion.uid, amount });
}

function sweepDead(state) {
  for (const side of ['you', 'foe']) {
    const dead = state[side].board.filter((m) => m.hp <= 0);
    for (const m of dead) {
      note(state, `${m.name} falls.`);
      state.events.push({ kind: 'death', side, uid: m.uid, name: m.name });
    }
    state[side].board = state[side].board.filter((m) => m.hp > 0);
  }
}

export function legalTargets(state, side) {
  // What an attacker of `side` may hit: guards first, else anything.
  const foe = other(side);
  const guards = state[foe].board.filter((m) => m.kw.includes('guard'));
  const pool = guards.length ? guards : state[foe].board;
  return { minions: pool.map((m) => m.uid), hero: guards.length === 0 };
}

export function attack(state, side, attackerUid, target) {
  if (state.phase !== 'play' || state.active !== side) return false;
  const foe = other(side);
  const atk = state[side].board.find((m) => m.uid === attackerUid);
  if (!atk || !atk.ready || atk.atk <= 0) return false;
  const legal = legalTargets(state, side);
  if (target.uid) {
    if (!legal.minions.includes(target.uid)) return false;
    const def = state[foe].board.find((m) => m.uid === target.uid);
    if (!def) return false;
    atk.ready = false;
    state.events.push({ kind: 'attack', side, uid: atk.uid, targetUid: def.uid });
    note(state, `${atk.name} strikes ${def.name}.`);
    damageMinion(state, foe, def, atk.atk, atk.kw.includes('venom'));
    damageMinion(state, side, atk, def.atk, def.kw.includes('venom'));
  } else {
    if (!legal.hero) return false;
    atk.ready = false;
    state.events.push({ kind: 'attack', side, uid: atk.uid, targetUid: null });
    note(state, `${atk.name} hits ${state[foe].name} for ${atk.atk}.`);
    hurtHero(state, foe, atk.atk);
  }
  sweepDead(state);
  return true;
}

// ---- Rival AI: greedy but honest. Plays on curve, removes threats,
// trades up when it can, and goes face when it smells lethal. ----
export function aiTakeTurn(state, side = 'foe') {
  const foe = other(side);
  const s = state[side];
  let guard = 0;
  while (state.phase === 'play' && guard++ < 40) {
    const playable = s.hand
      .map((id, i) => ({ card: byId[id], i }))
      .filter(({ i }) => canPlay(state, side, i))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!playable.length) break;
    const pick = playable[0];
    let target = null;
    if (pick.card.cry?.[0] === 'bolt') {
      const threat = [...state[foe].board].sort((a, b) => b.atk - a.atk)[0];
      target = threat && threat.atk >= 3 ? { side: foe, uid: threat.uid } : { side: foe, uid: null };
    }
    if (pick.card.cry?.[0] === 'bless') {
      const best = [...s.board].sort((a, b) => b.atk - a.atk)[0];
      target = { side, uid: best?.uid };
    }
    if (!playCard(state, side, pick.i, target)) break;
  }

  for (const m of [...s.board]) {
    if (state.phase !== 'play') break;
    if (!m.ready || m.atk <= 0) continue;
    const legal = legalTargets(state, side);
    const faceDamage = s.board.filter((x) => x.ready).reduce((n, x) => n + x.atk, 0);
    const lethal = legal.hero && faceDamage >= state[foe].hp;
    // Trade into a guard or a bigger threat when the trade is favourable.
    const trade = state[foe].board
      .filter((d) => legal.minions.includes(d.uid))
      .filter((d) => d.atk >= 4 || d.kw.includes('guard') || d.atk > m.atk)
      .sort((a, b) => b.atk - a.atk)[0];
    if (!lethal && trade && (trade.kw.includes('guard') || m.hp > trade.atk || m.kw.includes('venom'))) {
      attack(state, side, m.uid, { uid: trade.uid });
    } else if (legal.hero) {
      attack(state, side, m.uid, { uid: null });
    } else if (legal.minions.length) {
      attack(state, side, m.uid, { uid: legal.minions[0] });
    }
  }
}

export function endTurn(state) {
  if (state.phase !== 'play') return;
  startTurn(state, other(state.active));
}
