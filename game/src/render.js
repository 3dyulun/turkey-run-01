// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred; the camera scrolls
// across the stage while the sky and hills drift at a slower parallax. Autumn
// colours, a code-drawn turkey with a fanning tail, a farmer with a pitchfork,
// and comic timing: squash and stretch, dust puffs, a "!" when the farmer spots
// the turkey, and a shake when the turkey is caught.

import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { FARMER_HAY } from './farmer.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawSky(state) {
    const stage = state.stage;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(1, stage.skyBot);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low autumn sun, drifting clouds.
    circle(1050, 130, 46, stage.sun);
    circle(1050, 130, 62, 'rgba(255, 217, 122, 0.25)');
    context.fillStyle = 'rgba(255, 243, 224, 0.75)';
    for (let index = 0; index < 3; index += 1) {
      const cx = ((index * 430 + state.time * 12) % (FIELD.width + 360)) - 180;
      const cy = 70 + index * 52;
      context.beginPath();
      context.ellipse(cx, cy, 74, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 6, 52, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHill(color, baseY, amplitude, wavelength, parallax, cameraX) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 16) {
      const y = baseY + Math.sin((x + cameraX * parallax) * (Math.PI * 2 / wavelength)) * amplitude;
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.height);
    context.closePath();
    context.fill();
  }

  function drawStageBackdrop(state) {
    const stage = state.stage;
    if (state.stageIndex === 2) {
      // The kitchen: a tiled wall, a night window and a shelf of jars.
      context.fillStyle = '#241f33';
      context.fillRect(0, 0, FIELD.width, 330);
      context.fillStyle = 'rgba(255, 243, 224, 0.08)';
      for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 16; col += 1) {
          context.fillRect(col * 84 + (row % 2) * 42, row * 66, 78, 60);
        }
      }
      context.fillStyle = '#3e3a5c';
      context.fillRect(180, 60, 260, 200);
      context.fillStyle = '#1b1830';
      context.fillRect(196, 76, 228, 168);
      circle(340, 130, 26, '#f7d774');
      circle(260, 110, 3, '#fff3e0');
      circle(300, 170, 3, '#fff3e0');
      circle(380, 200, 3, '#fff3e0');
      context.fillStyle = '#5a3d2b';
      context.fillRect(0, 330, FIELD.width, 14);
      for (let index = 0; index < 5; index += 1) {
        context.fillStyle = ['#e5534b', '#e9c46a', '#7fb069', '#f4845f', '#e8a33c'][index];
        context.fillRect(520 + index * 110, 268, 52, 62);
      }
    } else {
      // Farmyard and barn: rolling hills and a barn silhouette.
      drawHill(stage.hillFar, 560, 34, 620, 0.25, state.cameraX);
      drawHill(stage.hillNear, 610, 26, 420, 0.5, state.cameraX);
      if (state.stageIndex === 1) {
        // Drawn twice, 1600 px apart, so the slow parallax never pops.
        for (const offset of [0, 1600]) {
          const bx = 900 - ((state.cameraX * 0.5) % 1600) + offset;
          context.fillStyle = '#3a211a';
          context.fillRect(bx, 430, 220, 180);
          context.beginPath();
          context.moveTo(bx - 16, 430);
          context.lineTo(bx + 110, 350);
          context.lineTo(bx + 236, 430);
          context.closePath();
          context.fill();
          context.fillStyle = '#f2c14e';
          context.fillRect(bx + 90, 500, 40, 60);
        }
      }
    }
  }

  function drawGround(state) {
    const stage = state.stage;
    context.fillStyle = stage.ground;
    context.fillRect(state.cameraX - 40, FIELD.groundY, FIELD.width + 80, FIELD.height - FIELD.groundY);
    context.fillStyle = stage.groundTop;
    context.fillRect(state.cameraX - 40, FIELD.groundY, FIELD.width + 80, 10);
    // Grass tufts and pebbles, seeded by world position so they scroll with the ground.
    context.fillStyle = stage.accent;
    for (let x = Math.floor((state.cameraX - 40) / 90) * 90; x < state.cameraX + FIELD.width + 40; x += 90) {
      const tuft = ((x * 31) % 17) - 8;
      context.fillRect(x + 20 + tuft, FIELD.groundY + 22, 3, 12);
      context.fillRect(x + 28 + tuft, FIELD.groundY + 22, 3, 16);
      context.fillRect(x + 36 + tuft, FIELD.groundY + 22, 3, 12);
    }
  }

  function drawFence(item) {
    context.fillStyle = '#6b4423';
    context.fillRect(item.x, item.y, 6, item.height);
    context.fillRect(item.x + item.width - 6, item.y, 6, item.height);
    context.fillStyle = '#96683a';
    context.fillRect(item.x - 4, item.y + 10, item.width + 8, 8);
    context.fillRect(item.x - 4, item.y + 34, item.width + 8, 8);
  }

  function drawBale(item) {
    context.fillStyle = PALETTE.hayDark;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hay;
    context.lineWidth = 3;
    for (let index = -2; index <= 2; index += 1) {
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, item.height / 2 - 8 + index * 4, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPumpkin(item) {
    context.fillStyle = '#e86a17';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#c24e0e';
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.ellipse(item.x + item.width / 2 + index * 10, item.y + item.height / 2, item.width / 4, item.height / 2, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = '#7fb069';
    context.fillRect(item.x + item.width / 2 - 3, item.y - 8, 6, 12);
  }

  function drawPitchfork(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height);
    context.rotate(-0.18);
    context.strokeStyle = '#8a6d3b';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -item.height);
    context.stroke();
    context.strokeStyle = '#dfe6ee';
    context.lineWidth = 3;
    for (const offset of [-9, 0, 9]) {
      context.beginPath();
      context.moveTo(offset, -item.height);
      context.lineTo(offset, -item.height - 16);
      context.stroke();
    }
    context.restore();
  }

  function drawCrate(item) {
    context.fillStyle = '#96683a';
    context.fillRect(item.x, item.y, item.width, item.height);
    context.strokeStyle = '#6b4423';
    context.lineWidth = 4;
    context.strokeRect(item.x + 2, item.y + 2, item.width - 4, item.height - 4);
    context.beginPath();
    context.moveTo(item.x, item.y);
    context.lineTo(item.x + item.width, item.y + item.height);
    context.moveTo(item.x + item.width, item.y);
    context.lineTo(item.x, item.y + item.height);
    context.stroke();
  }

  function drawPot(item) {
    context.fillStyle = '#3a3f4a';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height - 10, item.width / 2, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(item.x, item.y + 8, item.width, item.height - 18);
    context.fillStyle = '#c96f4a';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + 10, item.width / 2 - 6, 8, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawPan(item) {
    context.fillStyle = '#2a2d33';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height - 8, item.width / 2, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(item.x + item.width - 6, item.y + 2, 26, 6);
  }

  function drawObstacle(item) {
    if (item.kind === 'fence') drawFence(item);
    else if (item.kind === 'bale') drawBale(item);
    else if (item.kind === 'pumpkin') drawPumpkin(item);
    else if (item.kind === 'pitchfork') drawPitchfork(item);
    else if (item.kind === 'crate') drawCrate(item);
    else if (item.kind === 'pot') drawPot(item);
    else if (item.kind === 'pan') drawPan(item);
  }

  function drawHay(hay, time) {
    context.fillStyle = PALETTE.hayDark;
    context.beginPath();
    context.moveTo(hay.x, hay.y + hay.height);
    context.lineTo(hay.x + hay.width / 2, hay.y);
    context.lineTo(hay.x + hay.width, hay.y + hay.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hay;
    context.lineWidth = 3;
    for (let index = 0; index < 5; index += 1) {
      const sx = hay.x + 14 + index * 20;
      context.beginPath();
      context.moveTo(sx, hay.y + hay.height - 6);
      context.lineTo(sx + 8, hay.y + 26 + Math.sin(time * 2 + index) * 2);
      context.stroke();
    }
  }

  function drawHotZone(zone, time) {
    const glow = 0.5 + Math.sin(time * 6) * 0.2;
    context.fillStyle = `rgba(229, 83, 75, ${0.25 + glow * 0.25})`;
    context.fillRect(zone.x, FIELD.groundY - 96, zone.width, 96);
    if (zone.kind === 'oven') {
      context.fillStyle = '#2a2d33';
      context.fillRect(zone.x + 8, FIELD.groundY - 96, zone.width - 16, 96);
      context.fillStyle = '#e5534b';
      context.fillRect(zone.x + 26, FIELD.groundY - 70, zone.width - 52, 44);
      context.fillStyle = '#ffd97a';
      context.beginPath();
      context.moveTo(zone.x + zone.width / 2 - 14, FIELD.groundY - 62);
      context.lineTo(zone.x + zone.width / 2 + 4, FIELD.groundY - 34);
      context.lineTo(zone.x + zone.width / 2 - 4, FIELD.groundY - 34);
      context.lineTo(zone.x + zone.width / 2 + 14, FIELD.groundY - 62);
      context.closePath();
      context.fill();
      context.fillStyle = '#dfe6ee';
      context.fillRect(zone.x + 30, FIELD.groundY - 92, zone.width - 60, 8);
    } else {
      context.fillStyle = '#3a3f4a';
      context.fillRect(zone.x + 20, FIELD.groundY - 80, zone.width - 40, 80);
      context.fillStyle = '#2a2d33';
      context.fillRect(zone.x + 30, FIELD.groundY - 96, 18, 20);
      context.fillStyle = '#e5534b';
      context.beginPath();
      context.ellipse(zone.x + zone.width / 2, FIELD.groundY - 52, 26, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd97a';
      context.beginPath();
      context.ellipse(zone.x + zone.width / 2, FIELD.groundY - 52, 13, 9, 0, 0, Math.PI * 2);
      context.fill();
    }
    text('HOT!', zone.x + zone.width / 2, FIELD.groundY - 108, 20, PALETTE.danger, 'center');
  }

  function drawGate(state) {
    const x = state.gateX;
    context.fillStyle = '#6b4423';
    context.fillRect(x - 8, FIELD.groundY - 150, 12, 150);
    context.fillRect(x + 96, FIELD.groundY - 150, 12, 150);
    context.fillStyle = state.stageIndex >= 2 ? PALETTE.gate : '#96683a';
    context.fillRect(x - 8, FIELD.groundY - 150, 116, 14);
    context.fillRect(x - 8, FIELD.groundY - 96, 116, 10);
    text(state.stageIndex >= 2 ? 'FREEDOM' : 'NEXT →', x + 50, FIELD.groundY - 168, 22, PALETTE.text, 'center');
    if (state.stageIndex >= 2) {
      context.fillStyle = '#3b5b2a';
      circle(x + 150, FIELD.groundY - 60, 44, '#3b5b2a');
      circle(x + 150, FIELD.groundY - 110, 32, '#4a7c59');
      context.fillStyle = '#6b4423';
      context.fillRect(x + 144, FIELD.groundY - 60, 12, 60);
    }
  }

  function drawCorn(corn, time) {
    const bob = Math.sin(time * 3 + corn.bob) * 4;
    const y = corn.y + bob;
    if (corn.kind === 'feather') {
      context.save();
      context.translate(corn.x + 12, y + 12);
      context.rotate(Math.sin(time * 2 + corn.bob) * 0.3);
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(0, 0, 8, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c9a227';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, -16);
      context.lineTo(0, 16);
      context.stroke();
      context.restore();
      return;
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(corn.x + 2, y + 22);
    context.lineTo(corn.x + 12, y + 2);
    context.lineTo(corn.x + 22, y + 22);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(corn.x + 12, y + 12, 9, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#d8a93c';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(corn.x + 8, y + 4);
    context.lineTo(corn.x + 8, y + 20);
    context.moveTo(corn.x + 16, y + 4);
    context.lineTo(corn.x + 16, y + 20);
    context.stroke();
  }

  function drawKnife(knife) {
    context.save();
    context.translate(knife.x, knife.y);
    context.rotate(knife.angle);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-4, -22, 8, 14);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-6, -8);
    context.lineTo(6, -8);
    context.lineTo(0, 22);
    context.closePath();
    context.fill();
    context.restore();
  }

  /** The turkey: a fanning tail, a round body, a head with a wattle, and legs that run. */
  function drawTurkey(player, time) {
    if (player.hidden) {
      // Only the tail feathers poke out of the haystack: the turkey is hiding.
      const cx = player.x + player.width / 2;
      for (let index = 0; index < 3; index += 1) {
        context.fillStyle = PALETTE.turkeyTail[index];
        context.beginPath();
        context.ellipse(cx - 16 + index * 16, FIELD.groundY - 84, 7, 18, (index - 1) * 0.25, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const squashY = 1 + player.squash;
    const squashX = 1 - player.squash * 0.6;
    const running = player.onGround && Math.abs(player.vx) > 40;
    const legSwing = running ? Math.sin(player.runPhase * 6) * 10 : 0;
    context.save();
    context.translate(cx, base);
    context.scale(squashX, squashY);
    // Tail fan, swaying as the turkey runs.
    for (let index = 0; index < 5; index += 1) {
      const angle = (index - 2) * 0.5 + Math.sin(time * 3 + index) * 0.05;
      context.fillStyle = PALETTE.turkeyTail[index];
      context.save();
      context.rotate(angle);
      context.beginPath();
      context.ellipse(0, -34, 10, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body and wing.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -26, 26, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-6, -24, 14, 12, -0.4, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = '#f2a541';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-8, -6);
    context.lineTo(-8 + legSwing, 0);
    context.moveTo(8, -6);
    context.lineTo(8 - legSwing, 0);
    context.stroke();
    // Head, beak and wattle.
    const duck = player.ducking ? 10 : 0;
    context.fillStyle = PALETTE.turkeyHead;
    circle(14, -52 + duck, 11, PALETTE.turkeyHead);
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(22, -54 + duck);
    context.lineTo(34, -50 + duck);
    context.lineTo(22, -46 + duck);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(20, -42 + duck, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#241a12';
    circle(17, -55 + duck, 2, '#241a12');
    context.restore();
  }

  /** The farmer: straw hat, beard, overalls and a pitchfork, mid-stride. */
  function drawFarmer(farmer, time) {
    const cx = farmer.x;
    const base = FIELD.groundY;
    const moving = farmer.mode !== FARMER_HAY;
    const legSwing = moving ? Math.sin(farmer.walkPhase * 6) * 9 : 0;
    const flip = farmer.dir < 0 ? -1 : 1;
    context.save();
    context.translate(cx, base);
    context.scale(flip, 1);
    // Legs and overalls.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(-6, -44);
    context.lineTo(-6 + legSwing, 0);
    context.moveTo(6, -44);
    context.lineTo(6 - legSwing, 0);
    context.stroke();
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-16, -62, 32, 24);
    // Shirt and arms; one arm raises a pitchfork, both rise in the throw wind-up.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-17, -88, 34, 28);
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    const armRaise = farmer.windup > 0 ? -1 : 0.4;
    context.beginPath();
    context.moveTo(14, -82);
    context.lineTo(26, -82 + armRaise * 22);
    context.moveTo(-14, -82);
    context.lineTo(-24, -60);
    context.stroke();
    // Pitchfork in the raised hand.
    context.strokeStyle = '#8a6d3b';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(26, -82 + armRaise * 22);
    context.lineTo(34, -110 + armRaise * 22);
    context.stroke();
    context.strokeStyle = '#dfe6ee';
    context.lineWidth = 2;
    for (const offset of [-5, 0, 5]) {
      context.beginPath();
      context.moveTo(34 + offset, -110 + armRaise * 22);
      context.lineTo(34 + offset, -122 + armRaise * 22);
      context.stroke();
    }
    // Head, beard and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    circle(0, -98, 13, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.ellipse(2, -88, 10, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(0, -108, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-11, -122, 22, 14);
    context.fillStyle = '#241a12';
    circle(5, -100, 2, '#241a12');
    context.restore();
    // The "!" when he spots the turkey.
    if (farmer.alert > 0) {
      const bob = Math.sin(time * 8) * 3;
      context.fillStyle = '#fff3e0';
      circle(cx, base - 148 + bob, 16, '#fff3e0');
      context.beginPath();
      context.moveTo(cx - 6, base - 136 + bob);
      context.lineTo(cx + 6, base - 136 + bob);
      context.lineTo(cx, base - 124 + bob);
      context.closePath();
      context.fill();
      text('!', cx, base - 138 + bob, 24, PALETTE.danger, 'center');
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      if (particle.kind === 'dust') {
        context.fillStyle = `rgba(216, 180, 143, ${alpha * 0.8})`;
        circle(particle.x, particle.y, 5 + (1 - alpha) * 6, `rgba(216, 180, 143, ${alpha * 0.8})`);
      } else {
        context.textBaseline = 'alphabetic';
        text(particle.text, particle.x, particle.y, 22, `rgba(255, 243, 224, ${alpha})`, 'center');
      }
    }
  }

  function drawLeaves(state) {
    for (const leaf of state.leaves) {
      const x = leaf.x - state.cameraX;
      if (x < -20 || x > FIELD.width + 20) continue;
      context.save();
      context.translate(x, leaf.y);
      context.rotate(Math.sin(leaf.phase) * 0.8);
      context.fillStyle = ['#e8a33c', '#d2691e', '#c96f4a', '#e9c46a'][Math.floor(leaf.size) % 4];
      context.beginPath();
      context.ellipse(0, 0, leaf.size, leaf.size * 0.55, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawHud(state) {
    // A dark strip keeps the HUD readable over every stage's sky.
    context.fillStyle = 'rgba(36, 26, 18, 0.45)';
    context.fillRect(0, 0, FIELD.width, 84);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    text(`STAGE ${state.stageIndex + 1} · ${state.stage.name.toUpperCase()}`, FIELD.width / 2, 18, 22, PALETTE.muted, 'center');
    // Progress bar to the gate.
    const barWidth = 220;
    const barX = FIELD.width / 2 - barWidth / 2;
    context.fillStyle = 'rgba(255, 243, 224, 0.25)';
    context.fillRect(barX, 48, barWidth, 8);
    context.fillStyle = PALETTE.accent;
    const progress = Math.max(0, Math.min(1, state.player.x / state.gateX));
    context.fillRect(barX, 48, barWidth * progress, 8);
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 12, 18, 22, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      if (life < state.lives) {
        context.fillStyle = PALETTE.turkeyWattle;
        circle(firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2, 30, 9, PALETTE.turkeyWattle);
        context.fillStyle = PALETTE.turkeyBody;
        circle(firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2, 34, 6, PALETTE.turkeyBody);
      } else {
        context.fillStyle = 'rgba(255, 243, 224, 0.25)';
        circle(firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2, 30, 9, 'rgba(255, 243, 224, 0.25)');
      }
    }
    text(distanceLabel(state.distanceFeet) + ' FT', FIELD.width - 24, 56, 22, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x + 4, y + 4, PANEL.width - 8, height - 8);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.accent, 'center');
  }

  function drawBanner(banner) {
    if (banner === null) return;
    context.fillStyle = 'rgba(42, 28, 18, 0.85)';
    const width = 520;
    context.fillRect((FIELD.width - width) / 2, 96, width, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect((FIELD.width - width) / 2 + 3, 99, width - 6, 58);
    context.textBaseline = 'alphabetic';
    text(banner, FIELD.width / 2, 140, 32, PALETTE.text, 'center');
  }

  const TITLE_LINES = [
    'A turkey is on the run from becoming Thanksgiving dinner.',
    'Outrun the farmer. Dodge his carving knives. Mind the oven.',
    'Hide in the haystacks — but not for too long.',
    '← → or A D to run · Space to jump',
    '↓ to duck and hide · P to pause',
    '',
  ];
  const PAUSED_LINES = ['The farmer will wait for you. Probably.'];
  const CAUGHT_LINES = ['', 'The farmer caught the turkey for dinner.', ''];
  const WIN_LINES = ['', 'Past the farm, past the kitchen — free at last.', ''];

  /** Paint one frame: the backdrop, the world, then the HUD or a panel. */
  function draw(state, screen, best, banner = null) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 24 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 24 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX, view.y + shakeY);
    drawSky(state);
    drawStageBackdrop(state);
    // World layer, scrolled by the camera.
    context.save();
    context.translate(-state.cameraX, 0);
    drawGround(state);
    for (const zone of state.hotZones) drawHotZone(zone, state.time);
    drawGate(state);
    for (const hay of state.hays) drawHay(hay, state.time);
    for (const obstacle of state.obstacles) drawObstacle(obstacle);
    for (const corn of state.corns) {
      if (corn.active) drawCorn(corn, state.time);
    }
    for (const knife of state.knives) {
      if (knife.active) drawKnife(knife);
    }
    drawFarmer(state.farmer, state.time);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.time);
    }
    drawParticles(state);
    context.restore();
    drawLeaves(state);
    drawHud(state);
    drawBanner(banner);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('GOBBLE ESCAPE', TITLE_LINES, 'Press Space or click to run');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      CAUGHT_LINES[0] = finalLabel(state.score);
      CAUGHT_LINES[2] = bestLabel(best);
      drawPanel('CAUGHT FOR DINNER', CAUGHT_LINES, 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = finalLabel(state.score);
      WIN_LINES[2] = bestLabel(best);
      drawPanel('ESCAPED!', WIN_LINES, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
