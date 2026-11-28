// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Everything
// is drawn with canvas shapes in an autumn palette — no image files — and the
// scenery is placed from the scroll distance, so the farmyard, the orchard
// and the kitchen stream past in three distinct stages. The turkey and the
// farmer are drawn from primitives every frame (running legs, a fanned tail,
// a waving carving knife), and the HUD carries score, distance, feather
// lives, a progress run to Freedom Forest and a farmer-danger meter.

import { ESCAPE_METRES, FARMER, FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import { HAZARD_FENCE, HAZARD_HAY, HAZARD_KNIFE, HAZARD_MUD, HAZARD_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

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

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  // --- scenery -------------------------------------------------------------
  function drawScenery(state) {
    const stage = STAGES[state.stage];
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, stage.sky[0]);
    sky.addColorStop(1, stage.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);

    if (state.stage === 2) drawKitchenBackdrop(state);
    else drawHillsAndSky(state, stage);

    // ground band
    ctx.fillStyle = state.stage === 2 ? '#6e5136' : PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = state.stage === 2 ? '#54391f' : PALETTE.groundDark;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    if (state.stage === 2) {
      // kitchen floorboards / checker edge scrolling past
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      const off = -(state.scroll % 64);
      for (let x = off; x < FIELD.width; x += 64) ctx.fillRect(x, FIELD.groundY + 34, 3, FIELD.height - FIELD.groundY - 34);
    } else {
      ctx.fillStyle = PALETTE.grass;
      const off = -(state.scroll % 46);
      for (let x = off; x < FIELD.width; x += 46) {
        ctx.beginPath();
        ctx.moveTo(x, FIELD.groundY + 4);
        ctx.lineTo(x + 5, FIELD.groundY - 7);
        ctx.lineTo(x + 10, FIELD.groundY + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      const off2 = -(state.scroll % 90);
      for (let x = off2; x < FIELD.width; x += 90) ctx.fillRect(x, FIELD.groundY + 52, 34, 5);
    }
  }

  function drawHillsAndSky(state, stage) {
    // sun and clouds (slow parallax)
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(1090, 108, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,220,0.85)';
    const cloudOff = -(state.scroll * 0.12 % 460);
    for (let i = 0; i < 4; i += 1) {
      const cx = cloudOff + i * 460 + 120;
      ctx.beginPath();
      ctx.ellipse(cx, 84 + (i % 2) * 36, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 38, 74 + (i % 2) * 36, 40, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // far hills / tree line
    ctx.fillStyle = stage.far;
    const hillOff = -(state.scroll * 0.3 % 520);
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = hillOff - 520; x < FIELD.width + 520; x += 520) {
      ctx.quadraticCurveTo(x + 260, FIELD.groundY - 190, x + 520, FIELD.groundY);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // mid layer: barn + silo in stage 1, apple trees in stage 2
    const midOff = -(state.scroll * 0.55 % 640);
    ctx.fillStyle = stage.mid;
    for (let base = midOff - 640; base < FIELD.width + 640; base += 640) {
      if (state.stage === 0) {
        ctx.fillRect(base + 60, FIELD.groundY - 150, 190, 150); // barn
        ctx.beginPath();
        ctx.moveTo(base + 44, FIELD.groundY - 150);
        ctx.lineTo(base + 155, FIELD.groundY - 226);
        ctx.lineTo(base + 266, FIELD.groundY - 150);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(base + 300, FIELD.groundY - 210, 52, 210); // silo
        ctx.beginPath();
        ctx.arc(base + 326, FIELD.groundY - 210, 26, Math.PI, 0);
        ctx.fill();
      } else {
        for (let t = 0; t < 3; t += 1) {
          const tx = base + 90 + t * 210;
          ctx.fillRect(tx - 9, FIELD.groundY - 96, 18, 96); // trunk
          ctx.beginPath();
          ctx.arc(tx, FIELD.groundY - 140, 62, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#d93a2b'; // apples (one path each, so they stay round)
          for (const [ax, ay] of [[-30, -122], [22, -158], [4, -104]]) {
            ctx.beginPath();
            ctx.arc(tx + ax, FIELD.groundY + ay, 7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = stage.mid;
        }
      }
    }
  }

  function drawKitchenBackdrop(state) {
    // wall tiles, a window with night sky, hanging utensils, cabinets
    ctx.fillStyle = 'rgba(255,220,170,0.10)';
    const tileOff = -(state.scroll * 0.2 % 84);
    for (let x = tileOff; x < FIELD.width; x += 84) ctx.fillRect(x, 60, 2, FIELD.groundY - 60);
    for (let y = 120; y < FIELD.groundY; y += 84) ctx.fillRect(0, y, FIELD.width, 2);
    // cabinets and a shelf of jars stream past at mid speed
    const cabOff = -(state.scroll * 0.55 % 560);
    for (let base = cabOff - 560; base < FIELD.width + 560; base += 560) {
      ctx.fillStyle = '#4a2c17';
      ctx.fillRect(base + 40, 300, 300, 26); // shelf
      const jarCols = ['#c96f2e', '#a03d2a', '#7fb069', '#e8a33c'];
      for (let j = 0; j < 4; j += 1) {
        ctx.fillStyle = jarCols[j];
        roundRect(ctx, base + 66 + j * 68, 246, 40, 54, 7);
        ctx.fill();
        ctx.fillStyle = '#2e1a10';
        ctx.fillRect(base + 66 + j * 68, 238, 40, 10);
      }
      // a wall cabinet with two doors and knobs
      ctx.fillStyle = '#7a4a26';
      roundRect(ctx, base + 396, 108, 128, 138, 6);
      ctx.fill();
      ctx.strokeStyle = '#2e1a10';
      ctx.lineWidth = 4;
      ctx.strokeRect(base + 408, 120, 46, 114);
      ctx.strokeRect(base + 470, 120, 46, 114);
      ctx.fillStyle = '#e8a33c';
      ctx.beginPath();
      ctx.arc(base + 462, 178, 4, 0, Math.PI * 2);
      ctx.arc(base + 478, 178, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // the window sits on top of the stream: night sky and a moon outside
    ctx.fillStyle = '#2c1c30';
    roundRect(ctx, 906, 66, 236, 164, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(1076, 112, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#120b06';
    ctx.lineWidth = 8;
    ctx.strokeRect(906, 66, 236, 164);
    ctx.beginPath();
    ctx.moveTo(1024, 66);
    ctx.lineTo(1024, 230);
    ctx.stroke();
    // hanging ladle and knife silhouettes
    ctx.strokeStyle = '#1d1108';
    ctx.lineWidth = 5;
    const hangOff = -(state.scroll * 0.8 % 430);
    for (let base = hangOff - 430; base < FIELD.width + 430; base += 430) {
      ctx.beginPath();
      ctx.moveTo(base + 120, 60);
      ctx.lineTo(base + 120, 118);
      ctx.stroke();
      ctx.fillStyle = '#c9ced6';
      ctx.beginPath();
      ctx.moveTo(base + 108, 118);
      ctx.lineTo(base + 132, 118);
      ctx.lineTo(base + 120, 168);
      ctx.closePath();
      ctx.fill();
    }
  }

  // --- actors ----------------------------------------------------------------
  function drawTurkey(state) {
    const t = state.turkey;
    if (t.invulnerable > 0 && Math.floor(t.invulnerable * 12) % 2 === 1 && !state.over) return; // hit blink
    const cx = t.x + t.width / 2;
    const base = t.y + t.height;
    const bob = t.grounded ? Math.sin(t.runTime * 18) * 3 : 0;
    const legSwing = t.grounded ? Math.sin(t.runTime * 18) * 12 : 6;

    if (t.hidden) {
      // only the tail fan and two eyes peek out of the hiding place
      ctx.fillStyle = PALETTE.tail[1];
      ctx.beginPath();
      ctx.ellipse(cx - 6, base - 30, 26, 20, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      for (const ex of [cx + 16, cx + 28]) {
        ctx.beginPath();
        ctx.arc(ex, base - 26, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1d1108';
      for (const ex of [cx + 17, cx + 29]) {
        ctx.beginPath();
        ctx.arc(ex, base - 26, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // legs
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 8, base - 8);
    ctx.lineTo(cx - 8 + legSwing, base + 2);
    ctx.moveTo(cx + 12, base - 8);
    ctx.lineTo(cx + 12 - legSwing, base + 2);
    ctx.stroke();
    // tail fan: five autumn feathers behind the body
    for (let i = 0; i < 5; i += 1) {
      const angle = -2.35 + i * 0.36 + Math.sin(t.runTime * 6 + i) * 0.03;
      const len = t.ducking ? 30 : 44;
      ctx.fillStyle = PALETTE.tail[i];
      ctx.beginPath();
      ctx.ellipse(cx - 26 + Math.cos(angle) * len * 0.5, base - 26 + bob + Math.sin(angle) * len * 0.5, len * 0.52, 10, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    // body
    ctx.fillStyle = PALETTE.turkeyBody;
    ctx.beginPath();
    ctx.ellipse(cx, base - 24 + bob, t.ducking ? 40 : 36, t.ducking ? 17 : 25, 0, 0, Math.PI * 2);
    ctx.fill();
    // wing (flaps while airborne)
    ctx.fillStyle = PALETTE.turkeyWing;
    ctx.beginPath();
    const flap = t.grounded ? 0 : Math.sin(t.runTime * 26) * 0.5;
    ctx.ellipse(cx - 2, base - 26 + bob, 20, 11, flap - 0.25, 0, Math.PI * 2);
    ctx.fill();
    // neck, head, beak, wattle, eye
    const headX = cx + (t.ducking ? 34 : 28);
    const headY = base - (t.ducking ? 30 : 52) + bob;
    ctx.strokeStyle = PALETTE.turkeyHead;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx + 18, base - 30 + bob);
    ctx.lineTo(headX, headY + 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.turkeyHead;
    ctx.beginPath();
    ctx.arc(headX, headY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(headX + 9, headY - 2);
    ctx.lineTo(headX + 24, headY + 2);
    ctx.lineTo(headX + 9, headY + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.ellipse(headX + 8, headY + 10, 5, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1108';
    ctx.beginPath();
    ctx.arc(headX + 4, headY - 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFarmer(state) {
    const f = state.farmer;
    const fx = state.turkey.x - f.gap;
    if (fx < -110) return;
    const gy = FIELD.groundY;
    const run = Math.sin(state.elapsed * 13);
    const searching = f.state === 'search';
    // legs
    ctx.strokeStyle = PALETTE.farmerPants;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(fx + 26, gy - 62);
    ctx.lineTo(fx + 26 + (searching ? 4 : run * 17), gy - 2);
    ctx.moveTo(fx + 26, gy - 62);
    ctx.lineTo(fx + 26 - (searching ? 4 : run * 17), gy - 2);
    ctx.stroke();
    // boots
    ctx.fillStyle = '#2e1a10';
    ctx.fillRect(fx + 16 + (searching ? 4 : run * 17), gy - 9, 20, 9);
    ctx.fillRect(fx + 16 - (searching ? 4 : run * 17), gy - 9, 20, 9);
    // body: plaid shirt + apron in the kitchen stage
    ctx.fillStyle = PALETTE.farmerShirt;
    roundRect(ctx, fx + 2, gy - 128, 50, 70, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx + 15, gy - 128);
    ctx.lineTo(fx + 15, gy - 58);
    ctx.moveTo(fx + 38, gy - 128);
    ctx.lineTo(fx + 38, gy - 58);
    ctx.stroke();
    if (state.stage === 2) {
      ctx.fillStyle = '#e8e0cc';
      roundRect(ctx, fx + 10, gy - 118, 34, 56, 6);
      ctx.fill();
    }
    // arm pumping, holding the carving knife up
    ctx.strokeStyle = PALETTE.farmerSkin;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(fx + 46, gy - 116);
    ctx.lineTo(fx + 66, gy - 96 + (searching ? 0 : run * 8));
    ctx.stroke();
    ctx.save();
    ctx.translate(fx + 68, gy - 98 + (searching ? 0 : run * 8));
    ctx.rotate(0.7 + Math.sin(state.elapsed * 9) * 0.14);
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-4, -4, 9, 20);
    ctx.fillStyle = PALETTE.knife;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(8, 14);
    ctx.lineTo(1, 44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // head, hat, face
    ctx.fillStyle = PALETTE.farmerSkin;
    ctx.beginPath();
    ctx.arc(fx + 27, gy - 146, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.fillRect(fx + 2, gy - 156, 50, 8);
    roundRect(ctx, fx + 12, gy - 176, 30, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#1d1108';
    ctx.beginPath();
    ctx.arc(fx + 34, gy - 148, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d1108';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (searching) ctx.arc(fx + 36, gy - 136, 4, 0.2, Math.PI - 0.6);
    else {
      ctx.moveTo(fx + 30, gy - 134);
      ctx.lineTo(fx + 40, gy - 136);
    }
    ctx.stroke();
    if (searching) {
      text('?', fx + 52, gy - 176, 34, PALETTE.text, 'left', 900);
    } else if (f.burst > 0) {
      text('!', fx + 52, gy - 176, 34, PALETTE.danger, 'left', 900);
    }
  }

  // --- hazards & pickups -------------------------------------------------------
  function drawHazard(h, state) {
    const gy = FIELD.groundY;
    if (h.hideSpot) {
      // a haystack with a corn-stalk top: the turkey's hiding place
      ctx.fillStyle = PALETTE.hay;
      ctx.beginPath();
      ctx.moveTo(h.x, gy);
      ctx.quadraticCurveTo(h.x + h.width / 2, gy - 150, h.x + h.width, gy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c9932b';
      ctx.lineWidth = 3;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(h.x + (h.width / 4) * i, gy - 8);
        ctx.quadraticCurveTo(h.x + h.width / 2, gy - 70 - i * 8, h.x + (h.width / 4) * i + 8, gy - 96);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.grass;
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(h.x + 16 + i * 22, gy - 108);
        ctx.lineTo(h.x + 10 + i * 24, gy - 138);
        ctx.stroke();
      }
      return;
    }
    switch (h.kind) {
      case HAZARD_FENCE:
        ctx.fillStyle = PALETTE.fence;
        ctx.fillRect(h.x, h.y + 10, h.width, 9);
        ctx.fillRect(h.x, h.y + 32, h.width, 9);
        ctx.fillRect(h.x + 6, h.y, 10, h.height);
        ctx.fillRect(h.x + h.width - 16, h.y, 10, h.height);
        ctx.fillStyle = '#7c4f27';
        ctx.beginPath();
        ctx.moveTo(h.x + 6, h.y);
        ctx.lineTo(h.x + 11, h.y - 7);
        ctx.lineTo(h.x + 16, h.y);
        ctx.closePath();
        ctx.fill();
        break;
      case HAZARD_HAY:
        ctx.fillStyle = PALETTE.hay;
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2, h.y + h.height / 2, h.width / 2, h.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c9932b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2, h.y + h.height / 2, h.width / 4, h.height / 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2, h.y + h.height / 2, h.width / 8, h.height / 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#b3541e';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(h.x + h.width * 0.3, h.y + 3);
        ctx.lineTo(h.x + h.width * 0.3, h.y + h.height - 3);
        ctx.moveTo(h.x + h.width * 0.7, h.y + 3);
        ctx.lineTo(h.x + h.width * 0.7, h.y + h.height - 3);
        ctx.stroke();
        break;
      case 'pumpkin':
        ctx.fillStyle = PALETTE.pumpkin;
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2, h.y + h.height / 2, h.width / 2, h.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b85c14';
        ctx.lineWidth = 3;
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.ellipse(h.x + h.width / 2 + i * 12, h.y + h.height / 2, 7, h.height / 2 - 3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#5a7031';
        ctx.fillRect(h.x + h.width / 2 - 4, h.y - 8, 8, 10);
        break;
      case HAZARD_OVEN: {
        ctx.fillStyle = PALETTE.oven;
        roundRect(ctx, h.x, h.y, h.width, h.height, 8);
        ctx.fill();
        ctx.fillStyle = '#22252d';
        roundRect(ctx, h.x + 12, h.y + 26, h.width - 24, 40, 6);
        ctx.fill();
        const flicker = 0.75 + Math.sin(state.elapsed * 17 + h.x) * 0.25;
        ctx.fillStyle = PALETTE.ovenFire;
        ctx.globalAlpha = flicker;
        ctx.beginPath();
        ctx.moveTo(h.x + 24, h.y + 64);
        ctx.quadraticCurveTo(h.x + h.width / 2, h.y + 18, h.x + h.width - 24, h.y + 64);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#14161c';
        for (let b = 0; b < 3; b += 1) {
          ctx.beginPath();
          ctx.arc(h.x + 20 + b * 26, h.y + 13, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        text('HOT!', h.x + h.width / 2, h.y - 8, 17, PALETTE.ovenFire, 'center', 900);
        break;
      }
      case HAZARD_KNIFE:
        ctx.save();
        ctx.translate(h.x + h.width / 2, h.y + h.height / 2);
        ctx.rotate(Math.sin(state.elapsed * 10 + h.x * 0.05) * 0.22 - 0.5);
        ctx.fillStyle = PALETTE.knifeHandle;
        ctx.fillRect(-h.width / 2, -5, 20, 10);
        ctx.fillStyle = PALETTE.knife;
        ctx.beginPath();
        ctx.moveTo(-h.width / 2 + 18, -8);
        ctx.lineTo(h.width / 2, -3);
        ctx.lineTo(h.width / 2 - 6, 7);
        ctx.lineTo(-h.width / 2 + 18, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      case HAZARD_MUD:
        ctx.fillStyle = PALETTE.mud;
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2, gy + 2, h.width / 2, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.ellipse(h.x + h.width / 2 - 14, gy, 20, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      default:
        break;
    }
  }

  function drawPickup(p) {
    const bobY = p.y + Math.sin(p.bob) * 4;
    ctx.save();
    ctx.translate(p.x, bobY);
    ctx.rotate(0.5);
    ctx.fillStyle = p.golden ? PALETTE.goldenCorn : PALETTE.corn;
    roundRect(ctx, -9, -16, 18, 32, 8);
    ctx.fill();
    ctx.strokeStyle = p.golden ? '#e8a33c' : '#d9a521';
    ctx.lineWidth = 2;
    for (let r = -10; r <= 10; r += 7) {
      ctx.beginPath();
      ctx.moveTo(-8, r);
      ctx.lineTo(8, r);
      ctx.stroke();
    }
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.quadraticCurveTo(-20, 22, -14, 30);
    ctx.quadraticCurveTo(-4, 24, 0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (p.golden) {
      ctx.fillStyle = 'rgba(255,217,77,0.5)';
      ctx.beginPath();
      ctx.arc(p.x, bobY, 24 + Math.sin(p.bob * 2) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- HUD & panels --------------------------------------------------------------
  function drawHud(state, best) {
    ctx.fillStyle = 'rgba(30,16,8,0.55)';
    roundRect(ctx, 14, 12, 486, 56, 12);
    ctx.fill();
    text(`Score ${Math.floor(state.score)}`, 30, 51, 27, PALETTE.text, 'left', 800);
    text(`${Math.floor(state.metres)} m`, 292, 51, 27, PALETTE.text, 'left', 800);
    text(`Best ${Math.floor(best)}`, 402, 51, 19, PALETTE.muted, 'left', 700);
    // feather lives
    for (let i = 0; i < LIVES; i += 1) {
      const fx = 1140 + i * 44;
      ctx.fillStyle = i < state.lives ? PALETTE.tail[2] : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(fx, 40, 9, 19, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    text('Lives', 1112, 51, 20, PALETTE.muted, 'right', 700);
    // progress run to Freedom Forest: one full-width strip under the top bar
    ctx.fillStyle = 'rgba(30,16,8,0.55)';
    roundRect(ctx, 14, 78, 1252, 36, 10);
    ctx.fill();
    text(STAGES[state.stage].name, 28, 102, 17, PALETTE.text, 'left', 800);
    const barX = 356;
    const barW = 596;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, barX, 91, barW, 11, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.safe;
    roundRect(ctx, barX, 91, Math.max(10, barW * Math.min(1, state.metres / ESCAPE_METRES)), 11, 5);
    ctx.fill();
    text('FREEDOM FOREST →', 1252, 102, 16, PALETTE.safe, 'right', 800);
    // farmer danger meter
    const danger = 1 - Math.min(1, Math.max(0, (state.farmer.gap - FARMER.caughtGap) / (FARMER.maxGap - FARMER.caughtGap)));
    ctx.fillStyle = 'rgba(30,16,8,0.55)';
    roundRect(ctx, 14, 124, 252, 34, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, 96, 136, 156, 10, 5);
    ctx.fill();
    ctx.fillStyle = danger > 0.55 ? PALETTE.danger : danger > 0.3 ? PALETTE.panelEdge : PALETTE.safe;
    roundRect(ctx, 96, 136, Math.max(8, 156 * danger), 10, 5);
    ctx.fill();
    text(state.farmer.state === 'search' ? 'Farmer?' : 'Farmer', 24, 147, 16, PALETTE.text, 'left', 800);
    if (state.bannerTime > 0 && state.banner) {
      ctx.globalAlpha = Math.min(1, state.bannerTime);
      text(state.banner, FIELD.width / 2, 208, 40, PALETTE.text, 'center', 900);
      ctx.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 700;
    const h = 150 + lines.length * 36 + 84;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 20;
    ctx.fillStyle = 'rgba(24,12,6,0.78)';
    roundRect(ctx, x, y, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = accent || PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 20);
    ctx.stroke();
    text(title, FIELD.width / 2, y + 76, 52, PALETTE.text, 'center', 900);
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 36, 22, PALETTE.muted, 'center', 600);
    }
    text(prompt, FIELD.width / 2, y + h - 30, 25, PALETTE.corn, 'center', 800);
  }

  function drawParticlesAndPopups(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'feather') ctx.fillStyle = '#e8dcc3';
      else if (p.kind === 'spark') ctx.fillStyle = PALETTE.goldenCorn;
      else if (p.kind === 'mud') ctx.fillStyle = PALETTE.mud;
      else ctx.fillStyle = ['#d2691e', '#e8a33c', '#a03d2a'][Math.floor(p.x) % 3];
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.x * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of state.popups) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.min(1, p.life * 2);
      text(p.text, p.x, p.y, 21, PALETTE.goldenCorn, 'center', 900);
    }
    ctx.globalAlpha = 1;
  }

  /** Paint one frame: scenery, actors, then the HUD or the screen's panel. */
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.textBaseline = 'alphabetic';

    drawScenery(state);
    for (const h of state.hazards) if (h.active && !h.hideSpot) drawHazard(h, state);
    for (const h of state.hazards) if (h.active && h.hideSpot) drawHazard(h, state);
    for (const p of state.pickups) if (p.active) drawPickup(p);
    drawFarmer(state);
    drawTurkey(state);
    drawParticlesAndPopups(state);

    if (state.hitFlash > 0) {
      ctx.fillStyle = `rgba(226,59,46,${(state.hitFlash * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('GOBBLE RUN', [
        'The Great Turkey Escape',
        'Outrun the farmer! Jump fences, hay & ovens (↑ / W / Space),',
        'duck the carving knives (↓ / S), hide in haystacks, gobble corn.',
        'Reach Freedom Forest at 1000 m — do not become dinner.',
        `Best score ${Math.floor(best)}`,
      ], 'Press Space, Enter or click to run!');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The farmer is catching his breath too.'], 'Press P or Space to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        drawPanel('ESCAPED!', [
          'You reached Freedom Forest — no dinner table for you!',
          `Final score ${Math.floor(state.score)} · Best ${Math.floor(Math.max(best, state.score))}`,
          `Distance ${Math.floor(state.metres)} m · Feathers left ${Math.max(0, state.lives)}`,
        ], 'Press Space or click to run again', PALETTE.safe);
      } else {
        drawPanel('CAUGHT!', [
          'The farmer got his Thanksgiving turkey… this time.',
          `Final score ${Math.floor(state.score)} · Best ${Math.floor(Math.max(best, state.score))}`,
          `You made it ${Math.floor(state.metres)} m of 1000 m to Freedom Forest`,
        ], 'Press Space or click to try again', PALETTE.danger);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
