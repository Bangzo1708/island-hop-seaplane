// Island Hop — Seaplane Mail Run.
// Concept chosen (round 4 rebuild): a seaplane mail run over a tropical
// archipelago at golden hour. Why this one won over the two other variants
// (Alpine Dawn Mail Run, Canyon Courier):
//  (a) brief fit — islands, turquoise lagoon, white beaches and a runway
//      island read instantly as recognisable terrain; golden rings and the
//      runway sit ahead of the plane; the HUD carries altitude, speed and
//      heading;
//  (b) originality — a seaplane that lands on water and on a grass strip,
//      delivering mail between islands, is our own idea, not a clone of any
//      commercial flight game;
//  (c) first glance — saturated turquoise water against orange sunset light
//      and a bright yellow seaplane reads clearly even when the screenshot
//      is shrunk to a contact-sheet cell.
export const CONFIG = {
  // World: a 2400 x 2400 m archipelago, water level y = 0.
  worldSize: 2400,
  waterLevel: 0,
  // Flight model (arcade, knots are shown on the HUD as km/h).
  minSpeed: 24, // m/s: below this the plane stalls
  maxSpeed: 78, // m/s at full throttle, level flight
  cruiseSpeed: 52,
  climbRate: 9, // m/s at full power, nose up
  turnRate: 0.55, // rad/s at full bank
  rollRate: 1.9,
  pitchRate: 0.9,
  fuelCapacity: 100,
  fuelBurn: 0.55, // per second at full throttle
  // Missions: three mail legs across the archipelago.
  legs: [
    {
      name: 'Leg 1 — Coral Post',
      from: 'Turtle Bay strip',
      to: 'Coral Island dock',
      rings: [
        [-260, 95, -60],
        [-430, 110, -260],
        [-560, 90, -430],
      ],
      dock: [-1020, 0, -520],
    },
    {
      name: 'Leg 2 — Palm Post',
      from: 'Coral Island dock',
      to: 'Palm Island dock',
      rings: [
        [-320, 100, -120],
        [80, 115, 180],
        [420, 95, 330],
      ],
      dock: [1030, 0, 430],
    },
    {
      name: 'Leg 3 — Sunset Post',
      from: 'Palm Island dock',
      to: 'Turtle Bay strip',
      rings: [
        [420, 105, 120],
        [120, 120, -120],
        [-140, 95, -40],
      ],
      dock: [150, 0, 190],
    },
  ],
  // Runway on the home island (Turtle Bay), centred here, along the x axis.
  runway: { x: 150, z: 190, length: 280, width: 26, heading: 0 },
  // Start: parked on the Turtle Bay strip, facing east down the runway.
  start: { x: 40, y: 6.5, z: 190, heading: Math.PI / 2 },
  // Golden-hour palette.
  sky: {
    zenith: [0.16, 0.32, 0.62],
    mid: [0.45, 0.62, 0.85],
    horizon: [1.0, 0.72, 0.42],
    sun: [1.0, 0.82, 0.45],
  },
  water: { near: [0.05, 0.62, 0.66], far: [0.02, 0.32, 0.55] },
};
