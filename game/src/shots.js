// Screenshot presets: ?shot=cover|rings|landing|cockpit puts the game in
// a fixed, deterministic pose so the screenshots are real renders of the
// game's own code, frozen at a chosen moment. No user input is needed.
import { CONFIG } from './config.js';

// Presets are functions of (plane, mission, state): they place the plane,
// pick the camera and set the mission progress for that shot.
export const SHOTS = {
  // Cover: chase view over the lagoon, first ring ahead, runway island
  // behind, full HUD — every feature in one frame.
  cover(plane, mission) {
    plane.x = -180;
    plane.y = 105;
    plane.z = 40;
    plane.heading = -2.47;
    plane.pitch = 0.06;
    plane.roll = -0.12;
    plane.speed = 52;
    plane.throttle = 0.72;
    plane.fuel = 78;
    plane.onGround = false;
    plane.propAngle = 2.1;
    mission.legIndex = 0;
    mission.ringIndex = 0;
    mission.score = 320;
    mission.legTime = 47;
    return { camera: 'chase', freeze: true, time: 12.4 };
  },
  // Rings: close behind the plane, a golden ring filling the frame.
  rings(plane, mission) {
    plane.x = -300;
    plane.y = 96;
    plane.z = -90;
    plane.heading = 0.93;
    plane.pitch = 0.02;
    plane.roll = 0.18;
    plane.speed = 58;
    plane.throttle = 0.8;
    plane.fuel = 71;
    plane.onGround = false;
    plane.propAngle = 4.4;
    mission.legIndex = 0;
    mission.ringIndex = 0;
    mission.score = 150;
    mission.legTime = 31;
    return { camera: 'chase', freeze: true, time: 9.1 };
  },
  // Landing: final approach to the Turtle Bay strip, floats down, low and slow.
  landing(plane, mission) {
    plane.x = 80;
    plane.y = 18;
    plane.z = 190;
    plane.heading = Math.PI / 2;
    plane.pitch = -0.04;
    plane.roll = 0;
    plane.speed = 30;
    plane.throttle = 0.3;
    plane.fuel = 46;
    plane.onGround = false;
    plane.propAngle = 1.2;
    mission.legIndex = 2;
    mission.ringIndex = 3;
    mission.score = 1840;
    mission.legTime = 122;
    return { camera: 'chase', freeze: true, time: 21.7 };
  },
  // Cockpit: instruments lit, dashboard along the bottom, islands ahead.
  cockpit(plane, mission) {
    plane.x = 120;
    plane.y = 130;
    plane.z = -160;
    plane.heading = -0.12;
    plane.pitch = 0.04;
    plane.roll = -0.08;
    plane.speed = 55;
    plane.throttle = 0.75;
    plane.fuel = 63;
    plane.onGround = false;
    plane.propAngle = 3.3;
    mission.legIndex = 1;
    mission.ringIndex = 1;
    mission.score = 940;
    mission.legTime = 88;
    return { camera: 'cockpit', freeze: true, time: 16.8 };
  },
};

export function parseShot() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name || !SHOTS[name]) return null;
  return { name, apply: SHOTS[name] };
}
