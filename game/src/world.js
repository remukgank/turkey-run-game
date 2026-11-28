// The rules and state of Gobble Run, with no drawing and no browser in it:
// a turkey runs to the right across three stages while the farmyard scrolls
// past, jumping fences, hay bales, pumpkins, mud and ovens, ducking thrown
// carving knives, hiding in haystacks and corn patches, and gobbling corn.
// Behind it the farmer gives chase: he gains when the turkey crashes or
// splashes through mud, loses the trail while the turkey hides, bursts when
// he spots it again, and grabs it if the gap closes. Reach ESCAPE_METRES and
// the turkey is free; lose every feather or get grabbed and it is dinner.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller reacts (sound, announcements) without the world knowing about
// screens. Pools are allocated once in createWorld; step allocates nothing.

import { ESCAPE_METRES, FARMER, FIELD, LIVES, METRE, POOL, RUN, SCORES, SPAWN, STAGES, TURKEY } from './config.js';

export const HAZARD_FENCE = 'fence';
export const HAZARD_HAY = 'hay';
export const HAZARD_PUMPKIN = 'pumpkin';
export const HAZARD_OVEN = 'oven';
export const HAZARD_KNIFE = 'knife';
export const HAZARD_MUD = 'mud';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_GOLDEN = 4;
export const EVENT_CAUGHT = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_STAGE = 32;
export const EVENT_SPOTTED = 64;
export const EVENT_SNEAKY = 128;
export const EVENT_MUD = 256;
export const EVENT_JUMP = 512;

const HAZARD_SIZE = {
  fence: { width: 58, height: 58 },
  hay: { width: 82, height: 66 },
  pumpkin: { width: 50, height: 40 },
  oven: { width: 92, height: 84 },
  knife: { width: 68, height: 22 },
  mud: { width: 104, height: 14 },
};

function stageFor(metres) {
  for (let i = 0; i < STAGES.length; i += 1) if (metres < STAGES[i].until) return i;
  return STAGES.length - 1;
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x, y: FIELD.groundY - TURKEY.standHeight,
    width: TURKEY.width, height: TURKEY.standHeight,
    vy: 0, grounded: true, ducking: false, hidden: false,
    invulnerable: 0, stumble: 0, runTime: 0,
  };
  const farmer = { gap: FARMER.startGap, state: 'chase', burst: 0, sight: 1, searchTime: 0 };
  const hazards = [];
  for (let i = 0; i < POOL.hazards; i += 1) {
    hazards.push({ active: false, kind: HAZARD_FENCE, x: 0, y: 0, width: 0, height: 0, extra: 0, scored: false, hideSpot: false });
  }
  const pickups = [];
  for (let i = 0; i < POOL.pickups; i += 1) pickups.push({ active: false, golden: false, x: 0, y: 0, bob: 0 });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, kind: 'leaf' });
  const popups = [];
  for (let i = 0; i < POOL.popups; i += 1) popups.push({ active: false, x: 0, y: 0, life: 0, text: '' });

  const state = {
    turkey, farmer, hazards, pickups, particles, popups,
    score: 0, lives: LIVES, metres: 0, stage: 0, elapsed: 0,
    scroll: 0, speed: RUN.baseSpeed, over: false, escaped: false,
    banner: '', bannerTime: 0, hitFlash: 0, spawnTimer: SPAWN.firstDelay, lastWholeMetre: 0,
  };

  function reset() {
    turkey.y = FIELD.groundY - TURKEY.standHeight;
    turkey.height = TURKEY.standHeight;
    turkey.vy = 0;
    turkey.grounded = true;
    turkey.ducking = false;
    turkey.hidden = false;
    turkey.invulnerable = 0;
    turkey.stumble = 0;
    turkey.runTime = 0;
    farmer.gap = FARMER.startGap;
    farmer.state = 'chase';
    farmer.burst = 0;
    farmer.sight = 1;
    farmer.searchTime = 0;
    for (const h of hazards) h.active = false;
    for (const p of pickups) p.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.metres = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.scroll = 0;
    state.speed = RUN.baseSpeed;
    state.over = false;
    state.escaped = false;
    state.banner = STAGES[0].name;
    state.bannerTime = 2.2;
    state.hitFlash = 0;
    state.spawnTimer = SPAWN.firstDelay;
    state.lastWholeMetre = 0;
  }

  function burstParticles(x, y, count, kind, spread, up) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      p.active = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = (random() - 0.5) * spread;
      p.vy = -random() * up;
      p.maxLife = 0.5 + random() * 0.6;
      p.life = p.maxLife;
      p.size = 3 + random() * 5;
      made += 1;
    }
  }

  function popup(x, y, text) {
    for (const p of popups) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.life = 0.9;
      p.text = text;
      return;
    }
  }

  function freeHazard() {
    for (const h of hazards) if (!h.active) return h;
    return null;
  }

  function spawnHazard(kind, hideSpot) {
    const h = freeHazard();
    if (h === null) return;
    const size = HAZARD_SIZE[kind];
    h.active = true;
    h.kind = kind;
    h.hideSpot = hideSpot === true;
    h.width = size.width;
    h.height = size.height;
    h.x = FIELD.width + 60 + random() * 120;
    h.scored = false;
    h.extra = 0;
    if (kind === HAZARD_KNIFE) {
      h.y = FIELD.groundY - TURKEY.standHeight - 6; // flies at standing head height
      h.extra = 150 + random() * 90; // and it flies toward the turkey, faster than the scroll
    } else {
      h.y = FIELD.groundY - size.height;
      if (kind === HAZARD_MUD) h.y = FIELD.groundY - 4;
    }
    if (h.hideSpot) h.y = FIELD.groundY - 96; // a haystack / corn patch drawn tall, safe to crouch in
  }

  function spawnPickup() {
    for (const p of pickups) {
      if (p.active) continue;
      p.active = true;
      p.golden = random() < 0.18;
      p.x = FIELD.width + 60 + random() * 160;
      const lane = random();
      p.y = lane < 0.45 ? FIELD.groundY - 44 : lane < 0.8 ? FIELD.groundY - 118 : FIELD.groundY - 168;
      p.bob = random() * Math.PI * 2;
      return;
    }
  }

  function pickKind() {
    const roll = random();
    const stage = state.stage;
    if (roll < 0.2) return HAZARD_FENCE;
    if (roll < 0.38) return HAZARD_HAY;
    if (roll < 0.52) return HAZARD_PUMPKIN;
    if (roll < 0.64) return HAZARD_MUD;
    if (stage + 1 >= SPAWN.knifeMinStage && roll < 0.84) return HAZARD_KNIFE;
    if (stage + 1 >= SPAWN.ovenMinStage) return HAZARD_OVEN;
    return HAZARD_FENCE;
  }

  function overlaps(a, b, shrink) {
    return a.x + shrink < b.x + b.width - shrink
      && a.x + a.width - shrink > b.x + shrink
      && a.y + shrink < b.y + b.height - shrink
      && a.y + a.height - shrink > b.y + shrink;
  }

  function crash(events) {
    state.lives -= 1;
    turkey.invulnerable = TURKEY.invulnerable;
    turkey.stumble = TURKEY.stumbleSeconds;
    farmer.gap = Math.max(FARMER.caughtGap + 4, farmer.gap - FARMER.hitGain);
    state.hitFlash = 0.35;
    burstParticles(turkey.x + turkey.width / 2, turkey.y + 16, 10, 'feather', 260, 190);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = true;
      state.escaped = false;
      events |= EVENT_CAUGHT;
    }
    return events;
  }

  /**
   * One fixed step. `input` is { dir: -1|0|1, jump: boolean (edge), duck: boolean }.
   * With `harmless` set (the title screen's backdrop run) the turkey trots in
   * place, nothing spawns and nothing can hurt it.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    turkey.runTime += dt;
    if (state.bannerTime > 0) state.bannerTime = Math.max(0, state.bannerTime - dt);
    if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    if (turkey.stumble > 0) turkey.stumble = Math.max(0, turkey.stumble - dt);

    // --- the turkey's own body: duck, jump, gravity -------------------------
    const wasDucking = turkey.ducking;
    turkey.ducking = input.duck === true && turkey.grounded;
    if (turkey.ducking && !wasDucking) turkey.height = TURKEY.duckHeight;
    if (!turkey.ducking && wasDucking) turkey.height = TURKEY.standHeight;
    if (input.jump && turkey.grounded && !harmless) {
      turkey.vy = -TURKEY.jumpVelocity;
      turkey.grounded = false;
      turkey.ducking = false;
      turkey.height = TURKEY.standHeight;
      events |= EVENT_JUMP;
    }
    if (!turkey.grounded) {
      const gravity = input.duck ? TURKEY.fastFall : TURKEY.gravity;
      turkey.vy += gravity * dt;
      turkey.y += turkey.vy * dt;
      const floor = FIELD.groundY - turkey.height;
      if (turkey.y >= floor) {
        turkey.y = floor;
        turkey.vy = 0;
        turkey.grounded = true;
      }
    } else {
      turkey.y = FIELD.groundY - turkey.height;
    }

    if (harmless) {
      updateDecor(dt, RUN.baseSpeed * 0.55);
      return events;
    }

    // --- speed, distance, stage ---------------------------------------------
    let speed = RUN.baseSpeed + RUN.speedPerStage * state.stage;
    if (input.dir > 0) speed += RUN.sprintBonus;
    if (input.dir < 0) speed -= RUN.brakeBonus;
    if (turkey.stumble > 0) speed *= 0.5;
    let inMud = false;
    for (const h of hazards) {
      if (h.active && h.kind === HAZARD_MUD && turkey.grounded
        && turkey.x + turkey.width > h.x + 8 && turkey.x < h.x + h.width - 8) inMud = true;
    }
    if (inMud) {
      speed *= RUN.mudDrag;
      if (random() < 0.3) burstParticles(turkey.x + turkey.width / 2, FIELD.groundY - 4, 1, 'mud', 120, 90);
    }
    speed = Math.max(RUN.minSpeed * 0.6, speed);
    state.speed = speed;
    state.scroll += speed * dt;
    state.metres += (speed * dt) / METRE;
    const newStage = stageFor(state.metres);
    if (newStage !== state.stage) {
      state.stage = newStage;
      state.banner = STAGES[newStage].name;
      state.bannerTime = 2.4;
      events |= EVENT_STAGE;
    }
    if (state.metres >= ESCAPE_METRES && !state.over) {
      state.over = true;
      state.escaped = true;
      burstParticles(turkey.x + turkey.width / 2, turkey.y, 22, 'leaf', 340, 260);
      return events | EVENT_ESCAPED;
    }

    // --- hiding: crouch inside a haystack or corn patch ----------------------
    let inHideSpot = false;
    for (const h of hazards) {
      if (h.active && h.hideSpot && turkey.x + turkey.width > h.x + 14 && turkey.x < h.x + h.width - 14) inHideSpot = true;
    }
    const wasHidden = turkey.hidden;
    turkey.hidden = inHideSpot && turkey.ducking && turkey.grounded;
    if (turkey.hidden) {
      farmer.sight = Math.max(0, farmer.sight - dt / FARMER.hideSightDrain);
      if (farmer.sight === 0 && farmer.state !== 'search') {
        farmer.state = 'search';
        farmer.searchTime = 0;
        state.score += SCORES.sneaky;
        popup(turkey.x + 10, turkey.y - 34, 'SNEAKY! +' + SCORES.sneaky);
        burstParticles(turkey.x + turkey.width / 2, turkey.y, 6, 'leaf', 140, 120);
        events |= EVENT_SNEAKY;
      }
    } else {
      if (wasHidden && farmer.state === 'search') {
        farmer.state = 'chase';
        farmer.burst = FARMER.burstSeconds;
        popup(turkey.x + 6, turkey.y - 40, 'SPOTTED!');
        events |= EVENT_SPOTTED;
      }
      farmer.sight = Math.min(1, farmer.sight + dt * 1.6);
      if (farmer.state === 'search') farmer.state = 'chase';
    }
    if (farmer.state === 'search') farmer.searchTime += dt;
    if (farmer.burst > 0) farmer.burst = Math.max(0, farmer.burst - dt);

    // --- the chase ------------------------------------------------------------
    let farmerSpeed = speed * FARMER.baseRatio;
    if (farmer.gap > 270) farmerSpeed += FARMER.farChaseBonus;
    if (farmer.burst > 0) farmerSpeed += FARMER.burstSpeed;
    if (farmer.state === 'search') farmerSpeed = speed * FARMER.searchRatio;
    farmer.gap += (speed - farmerSpeed) * dt;
    if (inMud) farmer.gap = Math.max(FARMER.caughtGap + 4, farmer.gap - FARMER.mudGain * dt);
    farmer.gap = Math.min(FARMER.maxGap, farmer.gap);
    if (farmer.gap <= FARMER.caughtGap && !state.over) {
      state.over = true;
      state.escaped = false;
      burstParticles(turkey.x + 20, turkey.y + 10, 12, 'feather', 300, 220);
      return events | EVENT_CAUGHT;
    }

    // --- spawning ---------------------------------------------------------------
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      // Fairness guard: never deal a new hazard while one is still entering
      // the field — the turkey always gets room to land and react.
      const blocked = hazards.some((h) => h.active && !h.hideSpot && h.x > FIELD.width - 250);
      const roll = random();
      if (roll < SPAWN.hideChance) spawnHazard(HAZARD_HAY, true);
      else if (roll < SPAWN.hideChance + SPAWN.cornChance * 0.4) spawnPickup();
      else if (blocked) state.spawnTimer = 0.18;
      else spawnHazard(pickKind(), false);
      if (random() < SPAWN.cornChance) spawnPickup();
      if (state.spawnTimer <= 0) {
        const base = Math.max(SPAWN.minInterval, SPAWN.interval - SPAWN.intervalPerStage * state.stage);
        state.spawnTimer = base + random() * SPAWN.intervalJitter;
      }
    }

    // --- hazards move and collide ------------------------------------------------
    for (const h of hazards) {
      if (!h.active) continue;
      h.x -= (speed + h.extra) * dt;
      if (h.x + h.width < -80) {
        h.active = false;
        continue;
      }
      if (h.hideSpot || h.kind === HAZARD_MUD) {
        if (h.kind === HAZARD_MUD && !h.scored && h.x + h.width < turkey.x) h.scored = true;
        continue;
      }
      if (!h.scored && h.x + h.width < turkey.x) {
        h.scored = true;
        state.score += SCORES.dodge;
        popup(h.x + h.width / 2, h.y - 18, '+' + SCORES.dodge);
      }
      if (turkey.invulnerable === 0 && overlaps(turkey, h, 9)) {
        h.active = false;
        events = crash(events);
        if (state.over) return events;
      }
    }

    // --- corn ---------------------------------------------------------------------
    for (const p of pickups) {
      if (!p.active) continue;
      p.x -= speed * dt;
      p.bob += dt * 3;
      if (p.x < -40) {
        p.active = false;
        continue;
      }
      const box = { x: p.x - 15, y: p.y - 15 + Math.sin(p.bob) * 4, width: 30, height: 30 };
      if (overlaps(turkey, box, 2)) {
        p.active = false;
        if (p.golden) {
          state.score += SCORES.goldenCorn;
          popup(p.x - 16, p.y - 30, 'GOLD! +' + SCORES.goldenCorn);
          burstParticles(p.x, p.y, 8, 'spark', 180, 140);
          events |= EVENT_GOLDEN;
        } else {
          state.score += SCORES.corn;
          popup(p.x - 8, p.y - 30, '+' + SCORES.corn);
          burstParticles(p.x, p.y, 5, 'spark', 140, 110);
          events |= EVENT_CORN;
        }
      }
    }

    // whole metres pay a point each: keep the score honest without fractions
    const wholeMetres = Math.floor(state.metres);
    if (wholeMetres > state.lastWholeMetre) {
      state.score += (wholeMetres - state.lastWholeMetre) * SCORES.metre;
      state.lastWholeMetre = wholeMetres;
    }

    updateDecor(dt, speed);
    return events;
  }

  function updateDecor(dt, speed) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 620 * dt;
      p.x += p.vx * dt - speed * dt * 0.35;
      p.y += p.vy * dt;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 44 * dt;
      if (p.life <= 0) p.active = false;
    }
    // drifting autumn leaves keep every scene alive
    if (random() < 0.06) burstParticles(FIELD.width + 10, 60 + random() * 260, 1, 'leaf', 60, 10);
  }

  reset();
  return { state, reset, step };
}
