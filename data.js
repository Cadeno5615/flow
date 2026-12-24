// Everything that is content rather than code: boards, skies, the break itself.
// Add a location by adding another object shaped like BREAK.

// paddle: cruising speed. heft: seconds to build it. runs: drag while gliding. cadence, pivot: the arms, and turning on your belly.
// radius: metres, the curve it turns on when fully on its rail. fins: how hard they can hold, m/s2. bite: how quickly a rail sets. pump: its rhythm in seconds. spring: what a pump gives back.
// drive: how much of a turn comes back as speed. carry: momentum through weak water. settle: how firmly the fins bring a sliding board back into line.
const BOARDS = {
  fish: {
    name: 'Fish', len: 1.75, wide: .285, nose: .5, tail: .72, swallow: .2,
    about: 'Quick from the first stroke and free through the turn. Skates over the weak parts that stop other boards.',
    colors: ['#dcae56', '#f3ead3', '#3f7f79'], stripe: 'half',
    speed: 9.7, radius: 2.55, fins: 20, drive: .93, carry: .95, settle: .8, bite: 8, pump: .62, spring: 1.1,
    paddle: 3.45, heft: 1.05, runs: .17, cadence: 1.2, pivot: 3.3, grab: 1.05, under: .88, sway: .85, period: 3.2, spray: 1.1, lean: 1
  },
  twin: {
    name: 'Mid twin', len: 2.02, wide: .28, nose: .6, tail: .42, swallow: 0,
    about: 'Finds its own speed and keeps it. Long easy lines, then a quick change of mind when you want one.',
    colors: ['#c9d6cb', '#d98a63', '#c9d6cb'], stripe: 'rails',
    speed: 9.4, radius: 2.95, fins: 21.5, drive: .97, carry: .92, settle: .95, bite: 7, pump: .75, spring: .95,
    paddle: 3.65, heft: 1.2, runs: .135, cadence: 1.12, pivot: 2.9, grab: 1.18, under: .8, sway: .7, period: 3.9, spray: 1, lean: .9
  },
  pin: {
    name: 'Twin pin', len: 1.84, wide: .262, nose: .4, tail: .16, swallow: 0,
    about: 'Holds a deep rail and fires you out of it. It will let go, but only when you really lean on it.',
    colors: ['#e9e2d2', '#7d4a3a', '#e9e2d2'], stripe: 'pins',
    speed: 9, radius: 2.7, fins: 25.5, drive: 1, carry: .74, settle: 1.35, bite: 8, pump: .66, spring: 1.15,
    paddle: 3.2, heft: 1.1, runs: .19, cadence: 1.2, pivot: 3.2, grab: .98, under: .92, sway: .9, period: 3, spray: 1.3, lean: 1.1
  },
  mid: {
    name: 'Midlength', len: 2.16, wide: .287, nose: .64, tail: .42, swallow: 0,
    about: 'Patient. Sets a line, holds it, and turns in long arcs when it is ready.',
    colors: ['#f0e4c8', '#bf6546', '#f0e4c8'], stripe: 'band',
    speed: 8.8, radius: 3.6, fins: 25, drive: .95, carry: .88, settle: 1.3, bite: 5, pump: .95, spring: .75,
    paddle: 3.85, heft: 1.35, runs: .12, cadence: 1.05, pivot: 2.5, grab: 1.28, under: .72, sway: .55, period: 4.8, spray: .8, lean: .75
  },
  short: {
    name: 'Shortboard', len: 1.82, wide: .243, nose: .3, tail: .42, swallow: 0,
    about: 'Tight and alive under your feet, and always asking for the steep part. It dies on the shoulder.',
    colors: ['#f7f3e8', '#3a5f69', '#f7f3e8'], stripe: 'line',
    speed: 8.6, radius: 2.15, fins: 27, drive: .95, carry: .4, settle: 1.2, bite: 9.5, pump: .52, spring: 1.35,
    paddle: 3.05, heft: 1, runs: .23, cadence: 1.28, pivot: 3.7, grab: .85, under: .95, sway: 1, period: 2.5, spray: 1.4, lean: 1.1
  },
  long: {
    name: 'Longboard', len: 2.95, wide: .3, nose: .8, tail: .62, swallow: 0,
    about: 'Glides into almost anything. Slow to change its mind, so pick a line and stand tall.',
    colors: ['#a3c0b2', '#f1e6cc', '#a3c0b2'], stripe: 'line',
    speed: 8.2, radius: 5, fins: 21, drive: .92, carry: .95, settle: 1.5, bite: 4, pump: 1.2, spring: .5,
    paddle: 4.2, heft: 1.65, runs: .085, cadence: .96, pivot: 1.9, grab: 1.6, under: .6, sway: .32, period: 6.2, spray: .5, lean: .45
  }
};

// Half-width of a board at t (0 tail, 1 nose), shared by the 3D board and the drawing of it.
function outline(b, t) {
  const p = t < .5 ? 1 - Math.pow(1 - t * 2, 2.4) * (1 - b.tail) : 1 - Math.pow(t * 2 - 1, 1.75 + b.nose * 1.4) * (1 - b.nose * .55);
  const tip = t > .93 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - .93) / .07, 2))) : 1;
  const end = t < .03 && !b.swallow ? .82 + .18 * t / .03 : 1;
  return b.wide * p * tip * end;
}

const SKIES = {
  golden: {
    name: 'First light', line: 'Glassy, barely a breath of wind',
    top: '#6f9fb4', horizon: '#f7dab2', sun: '#ffe2a6', az: -34, el: 13,
    deep: '#1b5866', shallow: '#58ada3', glow: '#93dcb8', foam: '#fff3dc', foamShade: '#a9bdb6',
    haze: '#eecfa9', chop: .28, wind: -.6, mess: 0, cloud: .42, light: 1.05, fill: .62, mist: .35, glint: 1.2, size: 1
  },
  noon: {
    name: 'Offshore noon', line: 'Wind off the land, lips held open',
    top: '#4b8fbd', horizon: '#d2ecec', sun: '#fff6dc', az: -48, el: 44,
    deep: '#1c5c80', shallow: '#56b9bf', glow: '#7fe9d0', foam: '#ffffff', foamShade: '#a8cbd6',
    haze: '#c4e1e4', chop: .55, wind: -4.2, mess: .1, cloud: .34, light: .8, fill: .62, mist: 1.3, glint: .8, size: 1.12
  },
  grey: {
    name: 'Grey wind', line: 'Onshore and restless, the swell still in it',
    top: '#4d606b', horizon: '#c3c9c0', sun: '#efe6cf', az: -22, el: 24,
    deep: '#1a3f4b', shallow: '#4a8583', glow: '#6fae9d', foam: '#eef0e9', foamShade: '#7e979c',
    haze: '#acb8b5', chop: 1.35, wind: 5, mess: 1, cloud: .86, light: .55, fill: .8, mist: 1.1, glint: .35, size: 1.22
  },
  dusk: {
    name: 'Last light', line: 'The wind has gone to bed',
    top: '#5c6b98', horizon: '#f7b28c', sun: '#ffc07f', az: -27, el: 6,
    deep: '#2b4a6c', shallow: '#4a8f9c', glow: '#ffb98a', foam: '#ffe3cf', foamShade: '#7d88b0',
    haze: '#e79f86', chop: .3, wind: -.8, mess: .05, cloud: .5, light: .8, fill: .55, mist: .4, glint: 1.5, size: .95
  }
};

// The break: a right-hand point running into a bay. +x is the headland, -x is down the line, -z is out to sea.
// The sea floor in seabed.js is drawn around this shoreline.
const BREAK = {
  name: 'The point',
  start: { x: -106, z: 131 },
  shoreX: z => 46 + Math.pow(Math.max(0, -z - 46), 2) * .035 - Math.pow(Math.max(0, z - 34), 2) * .021
    + (Math.sin(z * .13) * 2.2 + Math.sin(z * .37 + 1) * .9)
};
