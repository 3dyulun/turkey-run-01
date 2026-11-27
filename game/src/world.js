// The game's rules and state, with no drawing and no browser in it: the turkey,
// the farmer, the stages, obstacles, pickups, thrown knives, hot zones, score,
// lives and distance. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns, except the stage
// layout, which is rebuilt on reset and on each stage change.

import {
  CORN_POINTS,
  FEATHER_POINTS,
  FIELD,
  FARMER,
  LEAF,
  LIVES,
  PLAYER,
  PX_PER_FOOT,
  STAGES,
  STAGE_BONUS,
  STEP,
} from './config.js';
import { createFarmer, FARMER_CAUGHT, FARMER_SPOTTED, FARMER_THROW } from './farmer.js';

export const EVENT_CORN = 1;
export const EVENT_FEATHER = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_STAGE = 32;
export const EVENT_SPOTTED = 64;
export const EVENT_THROW = 128;
export const EVENT_JUMP = 256;

const OBSTACLE_SIZE = {
  fence: { width: 26, height: 64 },
  bale: { width: 64, height: 62 },
  pumpkin: { width: 46, height: 40 },
  pitchfork: { width: 22, height: 72 },
  crate: { width: 56, height: 56 },
  pot: { width: 54, height: 48 },
  pan: { width: 62, height: 30 },
};

const KNIFE_GRAVITY = 1400;
const MAX_PARTICLES = 48;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(seed, random) {
  const farmer = createFarmer(random);
  const player = {
    x: 80,
    y: FIELD.groundY - PLAYER.height,
    vx: 0,
    vy: 0,
    width: PLAYER.width,
    height: PLAYER.height,
    onGround: true,
    coyote: 0,
    jumpBuffer: 0,
    invulnerable: 0,
    ducking: false,
    hidden: false,
    runPhase: 0,
    squash: 0,
  };
  const particles = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    particles.push({ active: false, kind: 'dust', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, text: '' });
  }
  const leaves = [];
  for (let index = 0; index < LEAF.count; index += 1) {
    leaves.push({ x: 0, y: 0, phase: 0, speed: 0, size: 0 });
  }
  const state = {
    seed,
    stageIndex: 0,
    stage: STAGES[0],
    player,
    farmer: farmer.state,
    obstacles: [],
    hays: [],
    corns: [],
    knives: [],
    hotZones: [],
    gateX: 0,
    cameraX: 0,
    score: 0,
    lives: LIVES,
    maxX: 80,
    distanceFeet: 0,
    elapsed: 0,
    burnTimer: 0,
    shake: 0,
    particles,
    leaves,
    time: 0,
  };

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function puff(x, y, count) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      particle.active = true;
      particle.kind = 'dust';
      particle.x = x + (random() - 0.5) * 30;
      particle.y = y - random() * 6;
      particle.vx = (random() - 0.5) * 90;
      particle.vy = -30 - random() * 60;
      particle.life = 0.4 + random() * 0.25;
      particle.maxLife = particle.life;
      particle.text = '';
    }
  }

  function popup(x, y, text) {
    const particle = freeParticle();
    if (particle === null) return;
    particle.active = true;
    particle.kind = 'pop';
    particle.x = x;
    particle.y = y;
    particle.vx = 0;
    particle.vy = -46;
    particle.life = 0.9;
    particle.maxLife = 0.9;
    particle.text = text;
  }

  function placeCorn(x, y, kind) {
    state.corns.push({ x, y, active: true, kind, bob: random() * Math.PI * 2 });
  }

  function generateStage(index) {
    const def = STAGES[index];
    state.stage = def;
    state.stageIndex = index;
    state.obstacles.length = 0;
    state.hays.length = 0;
    state.corns.length = 0;
    state.knives.length = 0;
    state.hotZones.length = 0;
    const length = def.length;

    let x = 520;
    while (x < length - 420) {
      const kind = def.obstacles[Math.floor(random() * def.obstacles.length)];
      const size = OBSTACLE_SIZE[kind];
      state.obstacles.push({ kind, x, y: FIELD.groundY - size.height, width: size.width, height: size.height });
      // An arc of corn over most obstacles, to teach the jump.
      if (random() < 0.65) {
        placeCorn(x - 20, FIELD.groundY - 150, 'corn');
        placeCorn(x + size.width / 2 - 10, FIELD.groundY - 185, 'corn');
        placeCorn(x + size.width + 4, FIELD.groundY - 150, 'corn');
      }
      x += 260 + random() * 170;
    }

    let hayX = 620;
    while (hayX < length - 500) {
      state.hays.push({ x: hayX, y: FIELD.groundY - 78, width: 112, height: 78 });
      hayX += 720 + random() * 220;
    }

    // A golden feather over the tallest obstacle of the stage, worth a detour.
    let tallest = null;
    for (const obstacle of state.obstacles) {
      if (tallest === null || obstacle.height > tallest.height) tallest = obstacle;
    }
    if (tallest !== null) {
      placeCorn(tallest.x + tallest.width / 2 - 12, FIELD.groundY - tallest.height - 120, 'feather');
    }

    // A few loose cobs on the ground between obstacles.
    for (let index = 0; index < 6; index += 1) {
      placeCorn(300 + random() * (length - 700), FIELD.groundY - 34, 'corn');
    }

    if (def.hot !== 'none') {
      const zoneCount = def.hot === 'oven' ? 3 : 2;
      for (let index = 0; index < zoneCount; index += 1) {
        const zoneX = length * (0.42 + index * 0.24) + random() * 60;
        state.hotZones.push({ x: zoneX, width: 130, kind: def.hot });
      }
    }

    state.gateX = length - 120;
    for (const leaf of state.leaves) {
      leaf.x = random() * length;
      leaf.y = random() * FIELD.height;
      leaf.phase = random() * Math.PI * 2;
      leaf.speed = LEAF.speed * (0.7 + random() * 0.6);
      leaf.size = 5 + random() * 7;
    }
  }

  function resetStagePositions() {
    player.x = 80;
    player.y = FIELD.groundY - player.height;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.coyote = 0;
    player.jumpBuffer = 0;
    player.invulnerable = 0;
    player.ducking = false;
    player.hidden = false;
    player.runPhase = 0;
    player.squash = 0;
    state.maxX = 80;
    state.cameraX = 0;
    state.burnTimer = 0;
    farmer.reset(10, 0, 280);
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.elapsed = 0;
    state.time = 0;
    state.shake = 0;
    for (const particle of particles) particle.active = false;
    generateStage(0);
    resetStagePositions();
  }

  /** Jump straight to a stage (used by the screenshot scenes): same layout rules, fresh positions. */
  function jumpToStage(index) {
    generateStage(index);
    resetStagePositions();
  }

  function hit(sourceX) {
    if (player.invulnerable > 0) return 0;
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    player.vy = -340;
    player.vx = player.x + player.width / 2 < sourceX ? -280 : 280;
    player.onGround = false;
    state.shake = 0.35;
    puff(player.x + player.width / 2, player.y + player.height, 8);
    popup(player.x + player.width / 2, player.y - 20, 'OUCH!');
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function throwKnife() {
    const originX = state.farmer.x;
    const originY = FIELD.groundY - 78;
    const targetX = player.x + player.width / 2;
    const dx = targetX - originX;
    let knife = null;
    for (const candidate of state.knives) {
      if (!candidate.active) {
        knife = candidate;
        break;
      }
    }
    if (knife === null) {
      knife = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, active: false, stuck: false, timer: 0 };
      state.knives.push(knife);
    }
    knife.x = originX - 12;
    knife.y = originY;
    knife.vx = dx * 1.5;
    knife.vy = -360;
    knife.angle = 0;
    knife.active = true;
    knife.stuck = false;
    knife.timer = 0;
    return EVENT_THROW;
  }

  function stepPlayer(dt, direction, jump, ducking) {
    const wasGround = player.onGround;
    player.ducking = ducking && player.onGround;
    player.height = player.ducking ? PLAYER.duckHeight : PLAYER.height;
    if (player.ducking) player.y = FIELD.groundY - player.height;

    if (jump) player.jumpBuffer = PLAYER.buffer;
    else if (player.jumpBuffer > 0) player.jumpBuffer -= dt;
    if (player.onGround) player.coyote = PLAYER.coyote;
    else if (player.coyote > 0) player.coyote -= dt;

    let jumped = false;
    if (player.jumpBuffer > 0 && (player.onGround || player.coyote > 0) && !player.ducking) {
      player.vy = -PLAYER.jumpSpeed;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      player.squash = -0.25;
      jumped = true;
    }

    const target = player.ducking ? 0 : direction * PLAYER.maxSpeed;
    if (direction !== 0 && !player.ducking) {
      player.vx += Math.sign(target - player.vx) * PLAYER.accel * dt;
      if (Math.sign(target - player.vx) !== Math.sign(target)) player.vx = target;
    } else {
      const drag = PLAYER.friction * dt;
      player.vx = Math.abs(player.vx) <= drag ? 0 : player.vx - Math.sign(player.vx) * drag;
    }

    player.vy += PLAYER.gravity * dt;
    if (player.vy > 1200) player.vy = 1200;

    // Horizontal move, blocked by obstacles.
    player.x += player.vx * dt;
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    }
    if (player.x + player.width > state.stage.length) {
      player.x = state.stage.length - player.width;
      player.vx = 0;
    }
    const box = { x: player.x, y: player.y, width: player.width, height: player.height };
    for (const obstacle of state.obstacles) {
      if (!overlaps(box, obstacle)) continue;
      if (player.vx > 0) player.x = obstacle.x - player.width;
      else if (player.vx < 0) player.x = obstacle.x + obstacle.width;
      else player.x += player.x + player.width / 2 < obstacle.x + obstacle.width / 2 ? -4 : 4;
      player.vx = 0;
      box.x = player.x;
    }

    // Vertical move: land on the ground or on an obstacle top.
    const previousBottom = player.y + player.height;
    player.y += player.vy * dt;
    player.onGround = false;
    box.y = player.y;
    if (player.y + player.height >= FIELD.groundY) {
      player.y = FIELD.groundY - player.height;
      if (!wasGround && player.vy > 500) {
        player.squash = 0.3;
        puff(player.x + player.width / 2, FIELD.groundY, 4);
      }
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy >= 0) {
      for (const obstacle of state.obstacles) {
        if (!overlaps(box, obstacle)) continue;
        if (previousBottom <= obstacle.y + 14) {
          player.y = obstacle.y - player.height;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    }

    if (player.onGround && Math.abs(player.vx) > 40) {
      player.runPhase += dt * Math.abs(player.vx) / 24;
      if (Math.floor(player.runPhase) % 2 === 0 && random() < 0.06) {
        puff(player.x + (player.vx > 0 ? 4 : player.width - 4), FIELD.groundY, 1);
      }
    }
    if (player.squash !== 0) player.squash += (0 - player.squash) * Math.min(1, dt * 10);

    player.hidden = false;
    if (player.ducking) {
      const centre = player.x + player.width / 2;
      for (const hay of state.hays) {
        if (centre > hay.x + 8 && centre < hay.x + hay.width - 8) {
          player.hidden = true;
          break;
        }
      }
    }
    if (player.x > state.maxX) state.maxX = player.x;
    state.distanceFeet = Math.floor(state.maxX / PX_PER_FOOT);
    return jumped;
  }

  function stepKnives(dt) {
    let events = 0;
    for (const knife of state.knives) {
      if (!knife.active) continue;
      if (knife.stuck) {
        knife.timer -= dt;
        if (knife.timer <= 0) knife.active = false;
        continue;
      }
      knife.vy += KNIFE_GRAVITY * dt;
      knife.x += knife.vx * dt;
      knife.y += knife.vy * dt;
      knife.angle = Math.atan2(knife.vy, knife.vx) + Math.PI / 2;
      if (knife.y > FIELD.groundY - 8) {
        knife.y = FIELD.groundY - 8;
        knife.stuck = true;
        knife.timer = 1.5;
        continue;
      }
      const box = { x: knife.x - 10, y: knife.y - 18, width: 20, height: 36 };
      if (overlaps(box, player)) {
        knife.active = false;
        events |= hit(knife.x);
      }
    }
    return events;
  }

  /**
   * One fixed step. `move` is -1, 0 or 1; `jump` is a one-shot press; `ducking`
   * is held. With `harmless` set (the title screen's backdrop) the farmer
   * patrols and things move, but nothing touches the player and nothing scores.
   */
  function step(dt, move, jump, ducking, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    const jumped = stepPlayer(dt, harmless ? 0 : move, harmless ? false : jump, harmless ? false : ducking);
    if (jumped) events |= EVENT_JUMP;

    // The farmer's view of the turkey.
    let hayAt = null;
    if (player.hidden) {
      const centre = player.x + player.width / 2;
      for (const hay of state.hays) {
        if (centre > hay.x && centre < hay.x + hay.width) {
          hayAt = hay;
          break;
        }
      }
    }
    const farmerEvents = farmer.update(dt, {
      playerX: player.x + player.width / 2,
      playerBottom: player.y + player.height,
      playerWidth: player.width,
      playerHidden: player.hidden,
      playerInvulnerable: player.invulnerable > 0,
      hayAt,
      stageEnd: state.stage.length,
      harmless,
    });
    if (farmerEvents & FARMER_SPOTTED) events |= EVENT_SPOTTED;
    if (farmerEvents & FARMER_THROW) events |= throwKnife();
    if (farmerEvents & FARMER_CAUGHT) events |= hit(state.farmer.x);

    if (!harmless) events |= stepKnives(dt);

    // Pickups: corn is points, the golden feather is worth a detour.
    for (const corn of state.corns) {
      if (!corn.active || harmless) continue;
      const box = { x: corn.x - 4, y: corn.y - 4, width: 28, height: 28 };
      if (overlaps(box, player)) {
        corn.active = false;
        if (corn.kind === 'feather') {
          state.score += FEATHER_POINTS;
          popup(corn.x, corn.y - 10, `+${FEATHER_POINTS}`);
          events |= EVENT_FEATHER;
        } else {
          state.score += CORN_POINTS;
          popup(corn.x, corn.y - 10, `+${CORN_POINTS}`);
          events |= EVENT_CORN;
        }
      }
    }

    // Hot zones: the oven and the stove burn a turkey that lingers in them.
    let inHot = false;
    for (const zone of state.hotZones) {
      const centre = player.x + player.width / 2;
      if (centre > zone.x && centre < zone.x + zone.width && player.onGround) {
        inHot = true;
        break;
      }
    }
    if (inHot && !harmless) {
      state.burnTimer += dt;
      if (state.burnTimer > 0.35) {
        state.burnTimer = 0;
        const zone = state.hotZones.find((candidate) => {
          const centre = player.x + player.width / 2;
          return centre > candidate.x && centre < candidate.x + candidate.width;
        });
        events |= hit(zone !== undefined ? zone.x + zone.width / 2 : player.x);
      }
    } else {
      state.burnTimer = 0;
    }

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Particles and leaves drift on.
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.kind === 'dust' ? 60 * dt : 0;
    }
    for (const leaf of state.leaves) {
      leaf.y += leaf.speed * dt;
      leaf.phase += dt;
      leaf.x += Math.sin(leaf.phase) * LEAF.sway * dt;
      if (leaf.y > FIELD.height + 10) {
        leaf.y = -10;
        leaf.x = state.cameraX + random() * FIELD.width;
      }
    }

    // The camera follows the turkey across the stage.
    const targetCam = Math.max(
      0,
      Math.min(state.stage.length - FIELD.width, player.x + player.width / 2 - 460),
    );
    state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * 8);

    // The gate at the end of the stage: through it to the next stage, or home free.
    if (!harmless && player.x + player.width >= state.gateX) {
      if (state.stageIndex >= STAGES.length - 1) {
        state.score += STAGE_BONUS;
        return events | EVENT_WIN;
      }
      state.score += STAGE_BONUS;
      generateStage(state.stageIndex + 1);
      resetStagePositions();
      return events | EVENT_STAGE;
    }
    return events;
  }

  reset();
  return { state, reset, step, jumpToStage };
}
