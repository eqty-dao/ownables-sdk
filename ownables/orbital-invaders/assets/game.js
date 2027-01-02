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
const shipPlugins = new Map();
const shipChoices = new Map();
let selectedShip = "";
let pickingShip = false;

function addShipChoice(id, name, src) {
  const button = document.createElement("button");
  const image = new Image(88, 62);
  const label = document.createElement("span");
  button.type = "button";
  button.className = "ship-choice";
  button.setAttribute("aria-pressed", String(selectedShip === id));
  image.src = src;
  image.alt = "";
  label.textContent = name;
  button.append(image, label);
  button.addEventListener("click", () => {
    shipChoices.get(selectedShip).setAttribute("aria-pressed", "false");
    selectedShip = id;
    button.setAttribute("aria-pressed", "true");
    $("ship-name").textContent = name;
    $("ship-preview").src = src;
    showShipPicker(false);
  });
  shipChoices.set(id, button);
  $("ship-list").append(button);
}

function showShipPicker(open) {
  pickingShip = open;
  syncView();
  (open ? shipChoices.get(selectedShip) : $("change-ship")).focus();
}

async function installShips(ships) {
  for (const { source, manifest } of ships) {
    if (shipPlugins.has(source)) continue;
    const pending = loadShip(source, manifest);
    shipPlugins.set(source, pending);
    try {
      const plugin = await pending;
      shipPlugins.set(source, plugin);
      addShipChoice(source, plugin.name, plugin.image.src);
    } catch (error) {
      shipPlugins.delete(source);
      console.warn("Unable to load ship plugin", error);
    }
  }
}

async function loadShip(source, manifest) {
  const definition = await assets.readConsumed(source, "assets", manifest);
  const { name, sprite } = JSON.parse(new TextDecoder().decode(definition));
  if (typeof name !== "string" || !name.trim() || name.length > 64 ||
      typeof sprite !== "string" || !/\.(svg|png|webp)$/i.test(sprite)) {
    throw new Error("Invalid ship definition");
  }
  const bytes = await assets.readConsumed(source, "assets", sprite);
  const extension = sprite.split(".").pop().toLowerCase();
  const url = URL.createObjectURL(new Blob([bytes], {
    type: extension === "svg" ? "image/svg+xml" : `image/${extension}`,
  }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { name, image };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

let ownableId;
let game;
let loadedGame;
let fullscreen = false;
let entering = false;
let animationFrame = 0;
let lastFrame = 0;
let pointer = null;

function fillShape(context, points, fill, outline, weight = 1) {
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
  fillShape(context, [[-9, 15], [9, 15], [5, 37], [0, flameLength], [-5, 37]], plume);
  context.shadowBlur = 0;

  const pluginImage = shipPlugins.get(selectedShip)?.image;
  if (pluginImage) {
    context.drawImage(pluginImage, -44, -33, 88, 59);
    context.restore();
    return;
  }
  drawBaseHull(context);
  context.restore();
}

function drawBaseHull(context) {
  const metal = context.createLinearGradient(0, -32, 0, 22);
  metal.addColorStop(0, "#f9f8eb");
  metal.addColorStop(.43, "#a4ced1");
  metal.addColorStop(1, "#355472");
  fillShape(context, [[0, -32], [10, -14], [18, 2], [30, -3], [40, 15], [35, 18], [20, 10],
    [12, 21], [6, 18], [-6, 18], [-12, 21], [-20, 10], [-35, 18], [-40, 15], [-30, -3], [-18, 2], [-10, -14]],
  metal, "#a3f4ea", .85);
  fillShape(context, [[-4, -26], [-6, 6], [-17, 7], [-8, -8]], "#f0e2d7");
  fillShape(context, [[4, -25], [19, 3], [12, 15], [5, 9]], "#546c8a");
  fillShape(context, [[0, -18], [6, -6], [4, 5], [-4, 5], [-6, -6]], "#071c36", "#4fead9", 1.15);
  fillShape(context, [[0, -15], [2, -8], [-1, -3], [-2, -7]], "#9df2f0");
  fillShape(context, [[-33, 12], [-26, 6], [-20, 5], [-24, 9]], "#ff9c6e");
  fillShape(context, [[33, 12], [26, 6], [20, 5], [24, 9]], "#ff9c6e");
  fillShape(context, [[-9, 12], [9, 12], [6, 18], [-6, 18]], "#1a314a", "#70dfe1");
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
  fillShape(context, [[-32, -11], [-24, -10], [-14, -3], [-9, -9], [0, -16], [9, -9], [14, -3],
    [24, -10], [32, -11], [25, 4], [14, 11], [8, 8], [0, 16], [-8, 8], [-14, 11], [-25, 4]],
  armor, accent, 1);
  fillShape(context, [[-29, -9], [-19, -4], [-13, 3], [-19, 0]], light);
  fillShape(context, [[29, -9], [19, -4], [13, 3], [19, 0]], light);
  fillShape(context, [[0, -10], [7, -2], [0, 8], [-7, -2]], shadow, accent);
  context.shadowColor = accent;
  context.shadowBlur = 12;
  fillShape(context, [[0, -6], [4, -1], [0, 4], [-4, -1]], light);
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

function showStatus(message) {
  $("status").textContent = message;
  $("status").hidden = !message;
}

function readGame() {
  if (!loadedGame) {
    loadedGame = Promise.all([assets.read("widget.wasm"), assets.read("orbit.webp")])
      .then(async ([bytes, image]) => {
        const { instance } = await WebAssembly.instantiate(bytes);
        const backdrop = URL.createObjectURL(new Blob([image], { type: "image/webp" }));
        $("flight").style.setProperty("--backdrop", `url("${backdrop}")`);
        return instance.exports;
      })
      .catch((error) => {
        loadedGame = null;
        throw error;
      });
  }
  return loadedGame;
}

function requestStart() {
  if (!ownableId || entering) return;
  entering = true;
  $("start").disabled = true;
  showStatus("Starting…");
  window.parent.postMessage({ type: "fullscreen_request", ownable_id: ownableId }, "*");
  void readGame().catch(() => {
    entering = false;
    $("start").disabled = false;
    showStatus("Unable to load the game.");
  });
}

function syncView() {
  $("start-screen").hidden = fullscreen || pickingShip;
  $("ship-picker").hidden = fullscreen || !pickingShip;
  $("rotate").hidden = !fullscreen || landscape.matches;
  $("flight").hidden = !fullscreen || !landscape.matches;
  if (!fullscreen || !landscape.matches) {
    keys.clear();
    pointer = null;
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
  } else if (game && !animationFrame) {
    animationFrame = requestAnimationFrame(animate);
  }
}

async function startFlight() {
  try {
    const ready = await readGame();
    if (!fullscreen) return;
    game = ready;
    game.start();
    context ??= canvas.getContext("2d");
    $("result").hidden = true;
    showStatus("");
    syncView();
  } catch {
    // The error is shown on the start screen after fullscreen is closed.
    showStatus("Unable to load the game.");
    $("result-title").textContent = "Unable to load";
    $("result-score").textContent = "Exit fullscreen and try again.";
    $("restart").hidden = true;
    $("result").hidden = false;
  }
}

window.addEventListener("message", (event) => {
  const message = event.data;
  if (event.source !== window.parent || typeof message?.ownable_id !== "string") return;
  if ("state" in message && (!ownableId || message.ownable_id === ownableId)) {
    ownableId = message.ownable_id;
    $("start").disabled = false;
    void installShips(message.state?.ships ?? []);
  }
  if (message.ownable_id !== ownableId || message.type !== "fullscreen_state") return;
  entering = false;
  $("start").disabled = false;
  if (message.fullscreen && !fullscreen) {
    fullscreen = true;
    game = null;
    $("result").hidden = true;
    $("restart").hidden = false;
    syncView();
    void startFlight();
  } else if (!message.fullscreen) {
    fullscreen = false;
    game = null;
    syncView();
    showStatus(message.error ? "Fullscreen is unavailable." : "");
  }
});

function updateText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}

function render(frame) {
  const [state, score, wave, health, intro, time, bossHealth, count] = frame;
  updateText("score", String(score).padStart(6, "0"));
  const waveLabel = String(wave).padStart(2, "0") + " ";
  if ($("wave").firstChild.textContent !== waveLabel) $("wave").firstChild.textContent = waveLabel;
  updateText("hull", Array.from({ length: 3 }, (_, i) => i < health ? "◆" : "◇").join(" "));
  $("hull").setAttribute("aria-label", health + " lives");
  $("wave-alert").hidden = intro <= 0;
  if (intro > 0) updateText("wave-alert", ["", "Wave 01", "Wave 02", "Final wave"][wave]);
  $("boss").hidden = bossHealth === 0;
  $("boss-health").value = bossHealth;

  for (let i = 0; i < count; i++) {
    const index = HEADER + i * ROW;
    const type = frame[index], x = frame[index + 1], y = frame[index + 2];
    const a = frame[index + 3], b = frame[index + 4];
    if (type === 0 && (b <= 0 || Math.floor(time * 16) % 2 === 0)) ship(x, y, a, time, .77);
    if (type === 1) drone(x, y, a, b, time);
    if (type === 2 || type === 3) projectile(x, y, a, type === 3);
    if (type === 4) burst(x, y, a, b > 0);
  }
  if (state >= 2 && $("result").hidden) {
    $("result-title").textContent = state === 3 ? "Orbit secured" : "Signal lost";
    $("result-score").textContent = "Final score · " + score.toLocaleString("en-US");
    $("result").hidden = false;
  }
}

function animate(now) {
  const delta = lastFrame ? (now - lastFrame) / 1000 : 0;
  lastFrame = now;
  if (game && fullscreen && landscape.matches && !document.hidden) {
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    game.tick(delta, Number(right) - Number(left), pointer?.x ?? -1);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    render(new Float32Array(game.memory.buffer, game.snapshot(), HEADER + ROW * CAPACITY));
  }
  animationFrame = requestAnimationFrame(animate);
}

function trackPointer(event) {
  const bounds = canvas.getBoundingClientRect();
  pointer = { id: event.pointerId, x: (event.clientX - bounds.left) / bounds.width * WIDTH };
}

canvas.addEventListener("pointerdown", (event) => {
  if (!game || !fullscreen || !landscape.matches || pointer) return;
  canvas.setPointerCapture(event.pointerId);
  trackPointer(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (pointer?.id === event.pointerId) trackPointer(event);
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(name, (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  });
}
window.addEventListener("keydown", (event) => {
  if (pickingShip && event.key === "Escape") showShipPicker(false);
  if (!game || !fullscreen || !landscape.matches || event.ctrlKey || event.metaKey || event.altKey) return;
  if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
landscape.addEventListener("change", syncView);
$("start").addEventListener("click", requestStart);
$("restart").addEventListener("click", () => void startFlight());

const basePreview = document.createElement("canvas");
basePreview.width = 88;
basePreview.height = 62;
const previewContext = basePreview.getContext("2d");
previewContext.translate(44, 37);
drawBaseHull(previewContext);
$("ship-preview").src = basePreview.toDataURL();
addShipChoice("", "Base ship", $("ship-preview").src);
$("change-ship").addEventListener("click", () => showShipPicker(true));
$("ship-back").addEventListener("click", () => showShipPicker(false));
