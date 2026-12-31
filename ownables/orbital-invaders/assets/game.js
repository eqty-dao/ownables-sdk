const WIDTH = 1280;
const HEIGHT = 720;
const HEADER = 8;
const ROW = 6;
const CAPACITY = 384;
const $ = (id) => document.getElementById(id);
const canvas = $("field");
let context;
const landscape = matchMedia("(orientation: landscape)");
const keys = new Set();
const palettes = [
  ["#ffcea8", "#f77d55", "#742b41", "#37192c"],
  ["#ffb4a1", "#df6587", "#672843", "#371b42"],
  ["#f1bcfd", "#a784e6", "#591f75", "#2c1a50"],
];
let ownableId;
let game;
let loadedGame;
let fullscreen = false;
let entering = false;
let animationFrame = 0;
let lastFrame = 0;
let pointer = null;

function fillShape(points, fill, outline, weight = 1) {
  context.beginPath();
  points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (outline) {
    context.lineWidth = weight;
    context.strokeStyle = outline;
    context.stroke();
  }
}

function ship(x, y, tilt, time, scale = 1) {
  context.save();
  context.translate(x, y);
  context.rotate(tilt * .25);
  context.scale(scale, scale);

  const plume = context.createLinearGradient(0, 17, 0, 69);
  plume.addColorStop(0, "#e6fff6");
  plume.addColorStop(.24, "#71ffe3");
  plume.addColorStop(.66, "#12bcf28f");
  plume.addColorStop(1, "#0088ff00");
  const flameLength = 47 + Math.sin(time * 48) * 5 + Math.cos(time * 21) * 3;
  context.shadowColor = "#32edff";
  context.shadowBlur = 19;
  fillShape([[-9, 15], [9, 15], [5, 37], [0, flameLength], [-5, 37]], plume);
  context.shadowBlur = 0;

  const metal = context.createLinearGradient(0, -32, 0, 22);
  metal.addColorStop(0, "#f9f8eb");
  metal.addColorStop(.43, "#a4ced1");
  metal.addColorStop(1, "#355472");
  fillShape([[0, -32], [10, -14], [18, 2], [30, -3], [40, 15], [35, 18], [20, 10],
    [12, 21], [6, 18], [-6, 18], [-12, 21], [-20, 10], [-35, 18], [-40, 15], [-30, -3], [-18, 2], [-10, -14]],
  metal, "#a3f4ea", .85);
  fillShape([[-4, -26], [-6, 6], [-17, 7], [-8, -8]], "#f0e2d7");
  fillShape([[4, -25], [19, 3], [12, 15], [5, 9]], "#546c8a");
  fillShape([[0, -18], [6, -6], [4, 5], [-4, 5], [-6, -6]], "#071c36", "#4fead9", 1.15);
  fillShape([[0, -15], [2, -8], [-1, -3], [-2, -7]], "#9df2f0");
  fillShape([[-33, 12], [-26, 6], [-20, 5], [-24, 9]], "#ff9c6e");
  fillShape([[33, 12], [26, 6], [20, 5], [24, 9]], "#ff9c6e");
  fillShape([[-9, 12], [9, 12], [6, 18], [-6, 18]], "#1a314a", "#70dfe1");
  context.restore();
}

function drone(x, y, variant, seed, time) {
  context.save();
  context.translate(x, y + Math.sin(time * 5 + seed) * 2.5);
  context.rotate(Math.cos(time * 3 + seed) * .075);
  if (variant === 3) context.scale(2.6, 1.7);
  const [light, accent, body, shadow] = palettes[Math.min(variant, 2)];
  const armor = context.createLinearGradient(0, -16, 0, 18);
  armor.addColorStop(0, accent);
  armor.addColorStop(.49, body);
  armor.addColorStop(1, shadow);
  fillShape([[-32, -11], [-24, -10], [-14, -3], [-9, -9], [0, -16], [9, -9], [14, -3],
    [24, -10], [32, -11], [25, 4], [14, 11], [8, 8], [0, 16], [-8, 8], [-14, 11], [-25, 4]],
  armor, accent, 1);
  fillShape([[-29, -9], [-19, -4], [-13, 3], [-19, 0]], light);
  fillShape([[29, -9], [19, -4], [13, 3], [19, 0]], light);
  fillShape([[0, -10], [7, -2], [0, 8], [-7, -2]], shadow, accent);
  context.shadowColor = accent;
  context.shadowBlur = 12;
  fillShape([[0, -6], [4, -1], [0, 4], [-4, -1]], light);
  context.restore();
}

function projectile(x, y, vx, hostile) {
  const size = hostile ? 17 : 30;
  const color = hostile ? "#ff875b" : "#7affea";
  context.save();
  context.translate(x, y);
  if (hostile) context.rotate(Math.atan2(-vx, 255));
  const streak = context.createLinearGradient(0, hostile ? size : -size, 0, hostile ? -size : size);
  streak.addColorStop(0, "#fff5db");
  streak.addColorStop(.24, color);
  streak.addColorStop(1, hostile ? "#ff624000" : "#5df9ff00");
  context.shadowColor = color;
  context.shadowBlur = hostile ? 12 : 17;
  context.fillStyle = streak;
  context.fillRect(hostile ? -2.35 : -1.6, -size, hostile ? 4.7 : 3.2, size * 2);
  context.restore();
}

function burst(x, y, age, large) {
  const life = 1 - age / .44;
  const radius = (large ? 30 : 13) * (1 - life) + 2;
  context.save();
  context.globalAlpha = life * .75;
  context.strokeStyle = "#ff9564";
  context.lineWidth = large ? 2 : 1;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = "#ffe4aa";
  context.beginPath();
  for (let ray = 0; ray < (large ? 10 : 4); ray++) {
    const angle = x + ray * 2.399963;
    const spread = radius * (1.1 + (ray % 3) / 4);
    context.moveTo(x + Math.cos(angle) * spread, y + Math.sin(angle) * spread);
    context.lineTo(x + Math.cos(angle) * (spread + life * 13), y + Math.sin(angle) * (spread + life * 13));
  }
  context.stroke();
  context.restore();
}
