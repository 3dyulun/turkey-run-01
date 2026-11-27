// The farmer: the chaser. A small state machine — patrol, chase, search, and the
// haystack search that catches a turkey hiding too long in the wrong haystack.
// He throws a carving knife when the turkey is ahead of him at range, telegraphed
// by a wind-up so the throw can be dodged. No drawing and no browser in here.

import { FARMER, FIELD } from './config.js';

export const FARMER_PATROL = 0;
export const FARMER_CHASE = 1;
export const FARMER_SEARCH = 2;
export const FARMER_HAY = 3;

export const FARMER_SPOTTED = 1;
export const FARMER_THROW = 2;
export const FARMER_CAUGHT = 4;

export function createFarmer(random) {
  const state = {
    x: 0,
    y: FIELD.groundY,
    width: FARMER.width,
    height: FARMER.height,
    dir: 1,
    mode: FARMER_PATROL,
    modeTimer: 0,
    lastSeenX: 0,
    throwTimer: FARMER.throwCooldown,
    windup: 0,
    alert: 0,
    patrolMin: 0,
    patrolMax: 0,
    hayTarget: null,
    walkPhase: 0,
    // Seconds after a stage starts during which the farmer has not noticed
    // the turkey yet: the turkey's head start.
    grace: 1.2,
  };

  function reset(spawnX, patrolMin, patrolMax) {
    state.x = spawnX;
    state.dir = 1;
    state.mode = FARMER_PATROL;
    state.modeTimer = 0;
    state.lastSeenX = spawnX;
    state.throwTimer = FARMER.throwCooldown;
    state.windup = 0;
    state.alert = 0;
    state.patrolMin = patrolMin;
    state.patrolMax = patrolMax;
    state.hayTarget = null;
    state.grace = 1.2;
  }

  function move(dt, speed) {
    state.x += state.dir * speed * dt;
    state.walkPhase += dt * (speed / 40);
  }

  /**
   * One fixed step. `view` carries what the farmer can know: the turkey's
   * position, whether it is hidden in a haystack, the haystack it hides in,
   * and the stage's bounds. Returns FARMER_* event flags.
   */
  function update(dt, view) {
    let events = 0;
    if (state.alert > 0) state.alert = Math.max(0, state.alert - dt);
    if (state.throwTimer > 0) state.throwTimer -= dt;
    if (state.grace > 0) state.grace -= dt;

    const dx = view.playerX - state.x;
    const distance = Math.abs(dx);
    // On the title screen's backdrop the farmer patrols and never notices the turkey.
    const sees = state.grace <= 0 && !view.harmless && !view.playerHidden && distance < FARMER.sight;

    if (state.mode === FARMER_PATROL) {
      // The patrol zone tracks the turkey: he paces just behind it, hurrying
      // back up to his beat when the turkey pulls away.
      state.patrolMin = Math.max(0, view.playerX - 480);
      state.patrolMax = Math.max(state.patrolMin + 40, view.playerX - 140);
      if (state.x < state.patrolMin) {
        state.dir = 1;
        move(dt, FARMER.chaseSpeed);
      } else {
        move(dt, FARMER.patrolSpeed);
        if (state.x <= state.patrolMin) {
          state.x = state.patrolMin;
          state.dir = 1;
        } else if (state.x >= state.patrolMax) {
          state.x = state.patrolMax;
          state.dir = -1;
        }
      }
      if (sees) {
        state.mode = FARMER_CHASE;
        state.lastSeenX = view.playerX;
        state.alert = 1.1;
        events |= FARMER_SPOTTED;
      }
    } else if (state.mode === FARMER_CHASE) {
      if (sees) state.lastSeenX = view.playerX;
      state.dir = dx >= 0 ? 1 : -1;
      if (state.windup > 0) {
        // Telegraphing the throw: planted feet, arm raised.
        state.windup -= dt;
        if (state.windup <= 0) {
          state.throwTimer = FARMER.throwCooldown;
          events |= FARMER_THROW;
        }
      } else {
        move(dt, FARMER.chaseSpeed);
        if (!sees && distance > FARMER.loseSight) {
          state.mode = FARMER_SEARCH;
          state.modeTimer = FARMER.searchTime;
        } else if (sees && distance > 180 && distance < FARMER.throwRange && state.throwTimer <= 0) {
          state.windup = 0.45;
        }
      }
      // Caught: close enough to grab, and the turkey is low enough to grab —
      // a turkey sailing over his head on a jump is out of reach.
      if (
        distance < (state.width + view.playerWidth) / 2 - 6 &&
        view.playerBottom > FIELD.groundY - 40 &&
        !view.playerInvulnerable
      ) {
        events |= FARMER_CAUGHT;
      }
    } else if (state.mode === FARMER_SEARCH) {
      // Walk to the last place the turkey was seen, then look around.
      const target = state.lastSeenX;
      const gap = target - state.x;
      if (Math.abs(gap) > 12) {
        state.dir = gap >= 0 ? 1 : -1;
        move(dt, FARMER.searchSpeed);
      } else {
        state.modeTimer -= dt;
        // The turkey is hiding in the haystack right here: dig it out.
        if (view.hayAt !== null && Math.abs(view.hayAt.x + view.hayAt.width / 2 - state.x) < 90) {
          state.mode = FARMER_HAY;
          state.modeTimer = FARMER.haySearchTime;
          state.hayTarget = view.hayAt;
        } else if (state.modeTimer <= 0) {
          state.mode = FARMER_PATROL;
          state.patrolMin = Math.max(0, state.x - 200);
          state.patrolMax = Math.min(view.stageEnd, state.x + 200);
        }
      }
      if (sees) {
        state.mode = FARMER_CHASE;
        state.alert = 1.1;
        events |= FARMER_SPOTTED;
      }
    } else if (state.mode === FARMER_HAY) {
      // Digging through the haystack: the hidden turkey is found at the end.
      state.modeTimer -= dt;
      if (view.playerHidden && state.hayTarget !== null && state.modeTimer <= 0) {
        events |= FARMER_CAUGHT;
        state.mode = FARMER_CHASE;
      } else if (!view.playerHidden) {
        state.mode = FARMER_SEARCH;
        state.modeTimer = FARMER.searchTime;
      }
    }

    state.x = Math.max(0, Math.min(view.stageEnd, state.x));
    return events;
  }

  return { state, reset, update };
}
