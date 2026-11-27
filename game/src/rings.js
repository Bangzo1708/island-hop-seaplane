// Rings and missions: each leg is a mail run — thread three golden rings,
// then set the seaplane down gently at the dock or on the strip.
import { CONFIG } from './config.js';

export function createMission() {
  return {
    legIndex: 0,
    ringIndex: 0,
    score: 0,
    legTime: 0,
    totalTime: 0,
    ringsHit: 0,
    landings: 0,
    crashes: 0,
    state: 'briefing', // briefing | flying | landed | crashed | complete
    message: '',
    messageUntil: 0,
    legStartFuel: CONFIG.fuelCapacity,
  };
}

export function currentLeg(m) {
  return CONFIG.legs[m.legIndex];
}

// Ring world position for the ring the pilot is chasing now.
export function activeRing(m) {
  const leg = currentLeg(m);
  if (!leg) return null;
  return leg.rings[m.ringIndex] ?? null;
}

// The landing target of the current leg (dock on the water, or the strip).
export function landingTarget(m) {
  const leg = currentLeg(m);
  if (!leg) return null;
  if (m.legIndex === 2) return { kind: 'strip', x: CONFIG.runway.x, z: CONFIG.runway.z };
  return { kind: 'dock', x: leg.dock[0], z: leg.dock[2] };
}

// Distance from the plane to the current objective (ring, then dock/strip).
export function objectiveDistance(m, plane) {
  const ring = activeRing(m);
  if (ring) {
    return Math.hypot(ring[0] - plane.x, ring[1] - plane.y, ring[2] - plane.z);
  }
  const target = landingTarget(m);
  if (!target) return 0;
  return Math.hypot(target.x - plane.x, target.z - plane.z);
}

// Check the plane against the active ring. Returns 'ring' when flown through.
export function checkRing(m, plane, now) {
  const ring = activeRing(m);
  if (!ring) return null;
  const dx = plane.x - ring[0];
  const dy = plane.y - ring[1];
  const dz = plane.z - ring[2];
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 16) {
    m.ringIndex++;
    m.ringsHit++;
    const bonus = 150 + Math.max(0, Math.round(60 - plane.speed * 0.4));
    m.score += bonus;
    setMessage(m, `Ring ${m.ringIndex} of 3 — +${bonus} pts`, now, 2.5);
    return 'ring';
  }
  return null;
}

// Called when the plane touches down. Returns 'leg-complete' | 'complete' | null.
export function onLanded(m, plane, kind, now) {
  const target = landingTarget(m);
  if (!target) return null;
  const d = Math.hypot(target.x - plane.x, target.z - plane.z);
  const gentle = Math.abs(plane.verticalSpeed) < 6 && plane.speed < 32;
  if (kind === 'landed-water' && target.kind === 'dock' && d < 150 && gentle) {
    return finishLeg(m, now, plane);
  }
  if (kind === 'landed-strip' && target.kind === 'strip' && d < 200 && gentle) {
    return finishLeg(m, now, plane);
  }
  // A safe touchdown somewhere else just parks the plane.
  if (gentle) setMessage(m, 'Parked — throttle up and take off again (R to reset)', now, 4);
  return null;
}

function finishLeg(m, now, plane) {
  m.landings++;
  const timeBonus = Math.max(0, Math.round(600 - m.legTime * 4));
  const fuelBonus = Math.round(plane.fuel * 2);
  m.score += timeBonus + fuelBonus;
  if (m.legIndex >= CONFIG.legs.length - 1) {
    m.state = 'complete';
    setMessage(m, `All mail delivered! Final score ${m.score}`, now, 8);
    return 'complete';
  }
  m.legIndex++;
  m.ringIndex = 0;
  m.legTime = 0;
  m.legStartFuel = plane.fuel;
  plane.fuel = CONFIG.fuelCapacity; // refuelled at the dock
  setMessage(m, `${currentLeg(m).name} — time +${timeBonus}, fuel +${fuelBonus}`, now, 5);
  return 'leg-complete';
}

export function onCrash(m, now) {
  m.crashes++;
  m.score = Math.max(0, m.score - 200);
  m.state = 'crashed';
  setMessage(m, 'Crash! −200 pts — press R to get back in the air', now, 6);
}

export function setMessage(m, text, now, seconds) {
  m.message = text;
  m.messageUntil = now + seconds;
}

export function currentMessage(m, now) {
  return now < m.messageUntil ? m.message : '';
}
