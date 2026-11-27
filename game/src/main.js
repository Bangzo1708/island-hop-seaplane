// Island Hop — Seaplane Mail Run. Boot, game loop and the state machine:
// menu → flying → landed / crashed → next leg → complete.
import { CONFIG } from './config.js';
import { createPlaneState, stepPlane } from './plane.js';
import { createMission, checkRing, onLanded, onCrash, setMessage, currentMessage } from './rings.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { parseShot } from './shots.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const menuEl = document.getElementById('menu');
const endEl = document.getElementById('end');
const endTitle = document.getElementById('end-title');
const endText = document.getElementById('end-text');

const renderer = new Renderer(glCanvas);
const hud = new Hud(hudCanvas);
const input = new Input();
const sound = new Sound();

const plane = createPlaneState();
const mission = createMission();
const wind = { phase: 0, strength: 0.4 };

let camera = 'chase';
let started = false;
let paused = false;
let time = 0;
let last = performance.now();
let shot = null;

function resetToStart() {
  const s = CONFIG.start;
  plane.x = s.x;
  plane.y = s.y;
  plane.z = s.z;
  plane.heading = s.heading;
  plane.pitch = 0;
  plane.roll = 0;
  plane.speed = 0;
  plane.throttle = 0;
  plane.fuel = CONFIG.fuelCapacity;
  plane.damage = 0;
  plane.onGround = true;
  const fresh = createMission();
  mission.legIndex = fresh.legIndex;
  mission.ringIndex = fresh.ringIndex;
  mission.legTime = 0;
  mission.state = 'flying';
  mission.message = '';
  mission.messageUntil = 0;
}

function startGame() {
  if (started) return;
  started = true;
  sound.start();
  menuEl.classList.add('hidden');
  endEl.classList.add('hidden');
  mission.state = 'flying';
  setMessage(mission, `${CONFIG.legs[0].name} — throttle up (Shift) and take off!`, time, 5);
}

function crashReset() {
  resetToStart();
  setMessage(mission, 'Back on the Turtle Bay strip — try the leg again', time, 4);
}

function showEnd(title, text) {
  endTitle.textContent = title;
  endText.textContent = text;
  endEl.classList.remove('hidden');
}

// Screenshot mode: freeze the game in a chosen pose, no input needed.
shot = parseShot();
if (shot) {
  const preset = shot.apply(plane, mission);
  camera = preset.camera;
  time = preset.time;
  started = true;
  mission.state = 'flying';
  menuEl.classList.add('hidden');
  // A frozen frame: render once at the preset time, then keep painting it.
  const renderState = {
    plane, mission, camera, time,
    legs: CONFIG.legs, started: true, paused: false, wind,
  };
  renderer.render(renderState);
  hud.draw(renderState);
  document.title = `Island Hop — shot ${shot.name}`;
} else {
  menuEl.classList.remove('hidden');
  requestAnimationFrame(frame);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (paused) {
    input.endFrame();
    return;
  }
  time += dt;
  wind.phase += dt * 0.13;
  wind.strength = 0.3 + Math.sin(time * 0.05) * 0.25;

  input.poll();
  if (input.wasPressed('c')) camera = camera === 'chase' ? 'cockpit' : 'chase';
  if (input.wasPressed('m')) sound.toggleMute();
  if (input.wasPressed('p')) {
    paused = true;
    setMessage(mission, 'Paused — press P to resume', time, 3600);
    input.endFrame();
    return;
  }
  if (!started) {
    if (input.wasPressed('enter') || input.wasPressed(' ')) startGame();
  } else if (mission.state === 'crashed') {
    if (input.wasPressed('r')) crashReset();
  } else if (mission.state === 'complete') {
    if (input.wasPressed('r')) {
      endEl.classList.add('hidden');
      resetToStart();
      setMessage(mission, `${CONFIG.legs[0].name} — throttle up (Shift) and take off!`, time, 5);
    }
  } else if (mission.state === 'flying') {
    if (input.wasPressed('r')) resetToStart();
    const event = stepPlane(plane, input, dt, wind);
    mission.legTime += dt;
    mission.totalTime += dt;
    if (checkRing(mission, plane, time) === 'ring') sound.chime();
    if (event === 'crash') {
      onCrash(mission, time);
      sound.thud();
    } else if (event === 'landed-water' || event === 'landed-strip') {
      const done = onLanded(mission, plane, event, time);
      if (done === 'leg-complete') {
        sound.chime();
      } else if (done === 'complete') {
        sound.chime();
        showEnd(
          'All mail delivered!',
          `Final score ${mission.score} · ${mission.ringsHit} rings · ${mission.landings} landings · ${mission.crashes} crashes — press R to fly again`,
        );
      } else if (event) {
        sound.thud();
      }
    }
    sound.update(plane.throttle, plane.speed, !plane.onGround);
  }

  const renderState = {
    plane, mission, camera, time,
    legs: CONFIG.legs, started, paused, wind,
  };
  renderer.render(renderState);
  hud.draw(renderState);
  // Keep the transient message readable even when paused.
  mission.message = currentMessage(mission, time) || mission.message;
  input.endFrame();
}

// Clicking anywhere also starts the game (and unlocks audio).
window.addEventListener('pointerdown', () => {
  if (!started && !shot) startGame();
  else sound.start();
});
