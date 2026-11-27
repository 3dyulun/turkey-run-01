// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (always run right, jump the obstacle or the knife ahead), so
// the frame is what a short game really looks like and the same seed always gives
// the same frame. The end scene stands still instead, so the farmer catches the
// turkey and the caught screen is what the camera finds.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 5;
const KITCHEN_SECONDS = 12;
const END_LIMIT_SECONDS = 120;

/** Jump when an obstacle, a hot zone or a low knife is this far ahead. */
const JUMP_AHEAD = 140;

function obstacleAhead(state, ahead) {
  const player = state.player;
  const front = player.x + player.width;
  for (const obstacle of state.obstacles) {
    if (obstacle.x >= front && obstacle.x - front < ahead) return true;
  }
  for (const zone of state.hotZones) {
    if (zone.x >= front && zone.x - front < ahead) return true;
  }
  return false;
}

function knifeAhead(state, ahead) {
  const player = state.player;
  for (const knife of state.knives) {
    if (!knife.active || knife.stuck) continue;
    // A knife flying low at the turkey from either side: jump over it.
    if (Math.abs(knife.x - (player.x + player.width / 2)) < ahead && knife.y > player.y + 10) return true;
  }
  return false;
}

/** Is the turkey in (or about to enter) a haystack it can hide in? */
function nearHay(state) {
  const centre = state.player.x + state.player.width / 2;
  for (const hay of state.hays) {
    if (centre > hay.x - 30 && centre < hay.x + hay.width + 30) return true;
  }
  return false;
}

/** Run right; jump the hazard ahead; duck only inside a haystack while the farmer is close behind. */
function autopilot(state) {
  const player = state.player;
  const farmer = state.farmer;
  const duck = farmer.mode === 1 && farmer.x < player.x && player.x - farmer.x < 300 && nearHay(state) && player.onGround;
  const jump = player.onGround && (obstacleAhead(state, JUMP_AHEAD) || knifeAhead(state, 170));
  return { move: 1, jump, duck };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') {
    world.jumpToStage(2);
  }
  if (name === 'end') {
    // Stand still: the farmer spots the turkey, chases it down and catches it.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, 0, false, false, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  const limit = name === 'kitchen' ? KITCHEN_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const pilot = autopilot(world.state);
    const events = world.step(STEP, pilot.move, pilot.jump, pilot.duck, false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const over = world.state.lives === 0;
  const won = world.state.stageIndex >= 2 && world.state.player.x + world.state.player.width >= world.state.gateX;
  return {
    screen: over ? SCREEN_OVER : won ? SCREEN_WIN : SCREEN_PLAY,
    best: world.state.score,
  };
}
