"use strict";

// Chip rain: a minigame. Chips fall from the top, and the pet is dragged left and
// right to catch them with its face. It ends after LIVES missed chips.

const LIVES = 3;
const POINTS_PER_CHIP = 2;   // hunger points for each caught chip
const CHIP_SIZE = 64;        // pixels
const FIRST_FALL_SPEED = 220; // pixels per second
const FALL_SPEED_GROWTH = 70; // higher: the chips get faster sooner
const FIRST_GAP = 1.1;       // seconds between two chips
const GAP_SHRINK = 0.04;     // higher: more chips sooner
const INTRO_MS = 500;        // the pet shrinks first (same time as in style.css)
const OUTRO_MS = 2200;       // how long the result stays on screen

const rainBox = document.getElementById("rain");
const rainScore = document.getElementById("rain-score");
const rainLives = document.getElementById("rain-lives");
const rainMessage = document.getElementById("rain-message");

// One chip per life. They stay on the page, and only fade when a life is lost.
for (let i = 0; i < LIVES; i++) {
  const image = new Image();
  image.src = "assets/props/chip.png";
  rainLives.append(image);
}

// Everything about the running game, null when there is none.
let rain = null;

function startRain() {
  if (rain) return;
  rain = {
    chips: [],         // the falling chips: { x, y, speed, angle, spin, image }
    score: 0,
    missed: 0,
    petX: 0,           // how far the pet is from the middle, in pixels
    fingerX: null,     // where the finger was last, null when there is none
    untilNext: 0.3,    // seconds until the next chip
    lastX: innerWidth / 2, // where the last chip fell
    lastTime: null,    // when the last frame was drawn
    running: false,
  };
  rainMessage.textContent = "Fütter mich!";
  showRainStatus();
  movePet(0);
  document.body.classList.add("raining");

  const game = rain;
  setTimeout(() => {
    if (rain !== game || game.over) return; // stopped during the intro
    document.body.classList.add("playing");
    game.running = true;
    requestAnimationFrame(rainFrame);
  }, INTRO_MS);
}

// Runs once for every picture the screen draws, usually 60 times per second.
function rainFrame(now) {
  if (!rain || !rain.running) return;

  // Seconds since the last frame. Moving by speed * seconds makes the game equally
  // fast on every phone. Limited, so the chips don't jump after a pause.
  const seconds = rain.lastTime === null ? 0 : Math.min(0.05, (now - rain.lastTime) / 1000);
  rain.lastTime = now;

  rain.untilNext -= seconds;
  if (rain.untilNext <= 0) {
    dropChip();
    rain.untilNext = chipGap(rain.score);
  }

  const face = faceHitbox.getBoundingClientRect();
  const remaining = [];
  for (const chip of rain.chips) {
    chip.y += chip.speed * seconds;
    chip.angle += chip.spin * seconds;

    const caught = chip.x > face.left - CHIP_SIZE / 3 && chip.x < face.right + CHIP_SIZE / 3
                && chip.y > face.top + face.height * 0.3 && chip.y < face.bottom;
    if (caught) {
      chip.image.remove();
      rain.score++;
      showRainStatus();
      eatChip();
    } else if (chip.y > innerHeight + CHIP_SIZE) {
      chip.image.remove();
      rain.missed++;
      showRainStatus();
    } else {
      placeChip(chip);
      remaining.push(chip);
    }
  }
  rain.chips = remaining;

  if (rain.missed >= LIVES) endRain();
  else requestAnimationFrame(rainFrame);
}

// Both get harder quickly at first and then more slowly, but they never stop.
function fallSpeed(score) {
  return FIRST_FALL_SPEED + FALL_SPEED_GROWTH * Math.sqrt(score);
}

function chipGap(score) {
  return FIRST_GAP / (1 + GAP_SHRINK * score);
}

function dropChip() {
  // Not too far from the last one, so every chip can be reached.
  const reach = innerWidth * 0.55;
  const left = Math.max(CHIP_SIZE, rain.lastX - reach);
  const right = Math.min(innerWidth - CHIP_SIZE, rain.lastX + reach);
  const image = new Image(CHIP_SIZE, CHIP_SIZE);
  image.src = "assets/props/chip.png";
  image.className = "rain-chip";
  const chip = {
    x: left + Math.random() * (right - left),
    y: -CHIP_SIZE,
    speed: fallSpeed(rain.score),
    angle: Math.random() * 360,
    spin: Math.random() * 240 - 120, // degrees per second
    image: image,
  };
  rain.lastX = chip.x;
  rain.chips.push(chip);
  placeChip(chip);
  rainBox.prepend(image); // behind the score
  rainMessage.textContent = "";
}

// x and y are the middle of the chip.
function placeChip(chip) {
  const half = CHIP_SIZE / 2;
  chip.image.style.transform =
    `translate(${chip.x - half}px, ${chip.y - half}px) rotate(${chip.angle}deg)`;
}

function eatChip() {
  catchUp();
  pet.hunger = Math.min(100, pet.hunger + POINTS_PER_CHIP);
  save();
  chew(1);
}

function showRainStatus() {
  rainScore.textContent = rain.score;
  [...rainLives.children].forEach((image, i) => {
    image.classList.toggle("lost", i >= LIVES - rain.missed);
  });
}

function movePet(x) {
  const limit = innerWidth / 2 - 40; // the face can reach the edges
  rain.petX = Math.max(-limit, Math.min(limit, x));
  document.body.style.setProperty("--rain-x", `${rain.petX}px`);
}

// The game is over: show the result, then go back to normal.
function endRain() {
  if (!rain || rain.over) return;
  rain.over = true;
  rain.running = false;
  for (const chip of rain.chips) chip.image.remove();

  const best = Number(localStorage.getItem("rainBest")); // 0 when there is none yet
  const isRecord = rain.score > best;
  if (isRecord) localStorage.setItem("rainBest", rain.score);
  const chips = rain.score === 1 ? "1 chip" : `${rain.score} chips`;
  rainMessage.textContent = `${chips}!\n` + (isRecord ? "New record!" : `Best: ${best}`);
  if (rain.score > 0) react("happy", OUTRO_MS);
  setTimeout(closeRain, OUTRO_MS);
}

function closeRain() {
  document.body.classList.remove("playing");
  document.body.getBoundingClientRect(); // so the pet glides back instead of jumping
  document.body.classList.remove("raining");
  rain = null;
}

// The finger can be anywhere: the pet moves as far as the finger does. This also
// works for the finger that is still down from holding the chips.
rainBox.addEventListener("pointerdown", (event) => {
  if (rain && event.isPrimary) rain.fingerX = event.clientX;
});

rainBox.addEventListener("pointermove", (event) => {
  if (!rain || !event.isPrimary || event.buttons === 0) return;
  if (rain.fingerX !== null && rain.running) movePet(rain.petX + event.clientX - rain.fingerX);
  rain.fingerX = event.clientX;
});

for (const type of ["pointerup", "pointercancel"]) {
  rainBox.addEventListener(type, (event) => {
    if (rain && event.isPrimary) rain.fingerX = null;
  });
}

document.getElementById("rain-quit").addEventListener("click", endRain);

// --- Hint: the can wiggles now and then, so she gets curious ---

const HINT_MIN_MS = 30000;
const HINT_MAX_MS = 60000;

function planHint() {
  setTimeout(() => {
    const can = document.getElementById("chips");
    const busy = rain || can.classList.contains("dragging") || can.classList.contains("used");
    if (!busy) {
      can.animate(
        { rotate: ["0deg", "-7deg", "7deg", "-5deg", "5deg", "0deg"] },
        { duration: 600, easing: "ease-in-out" }
      );
    }
    planHint();
  }, HINT_MIN_MS + Math.random() * (HINT_MAX_MS - HINT_MIN_MS));
}

planHint();
