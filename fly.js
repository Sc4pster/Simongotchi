"use strict";

// A fly that visits now and then. It darts around, sometimes lands on the face, and
// annoys the pet, which costs affection. Tap it to swat it. Missing it and hitting
// the face is a slap. To try it out, type startFly() in the console.

const FLY_STAY = 20;            // seconds until it leaves by itself
const FLY_DRAIN_EVERY = 2;      // seconds for each lost point of affection
const FLY_MIN_SPEED = 450;      // pixels per second
const FLY_MAX_SPEED = 800;
const FLY_LANDING_CHANCE = 0.3; // how likely each dart ends with a landing
const FLY_MIN_SIT = 0.4;        // seconds it stays after landing
const FLY_MAX_SIT = 0.8;
const FLY_OPEN_CHANCE = 1 / 3;  // how likely it shows up soon after opening the app
const FLY_MIN_OPEN_MS = 10000;  // and how soon that is
const FLY_MAX_OPEN_MS = 20000;
const FLY_MIN_BREAK_MS = 3 * 60000; // between two visits
const FLY_MAX_BREAK_MS = 5 * 60000;

const flyBox = document.getElementById("fly");
const FLY_HALF = 40; // half the size of #fly in style.css

let fly = null;      // everything about the current visit, null when there is none
let flyTimer = null; // waits for the next visit

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function startFly() {
  if (fly || rain) return;
  clearTimeout(flyTimer);
  const fromLeft = Math.random() < 0.5;
  fly = {
    x: fromLeft ? -FLY_HALF : innerWidth + FLY_HALF,
    y: innerHeight * randomBetween(0.15, 0.5),
    target: null,      // the point it is flying to: { x, y, landing }
    speed: 0,
    sitting: 0,        // seconds left on the spot
    age: 0,            // seconds since it arrived
    drained: 0,        // points of affection it has cost so far
    leaving: false,
    lastTime: null,
  };
  aimFly();
  placeFly();
  flyBox.classList.add("visible");
  requestAnimationFrame(flyFrame);
}

// Pick the next point to dart to.
function aimFly() {
  fly.speed = randomBetween(FLY_MIN_SPEED, FLY_MAX_SPEED);

  if (fly.age >= FLY_STAY) {
    fly.leaving = true;
    fly.target = { x: fly.x < innerWidth / 2 ? -FLY_HALF : innerWidth + FLY_HALF, y: fly.y - 100, landing: false };
    return;
  }

  if (Math.random() < FLY_LANDING_CHANCE) {
    const face = faceHitbox.getBoundingClientRect();
    fly.target = {
      x: face.left + face.width * randomBetween(0.15, 0.85),
      y: face.top + face.height * randomBetween(0.1, 0.8),
      landing: true,
    };
    return;
  }

  // A short hop in any direction, kept on the screen.
  const angle = Math.random() * 2 * Math.PI;
  const distance = randomBetween(70, 220);
  const clamp = (value, max) => Math.max(FLY_HALF, Math.min(max - FLY_HALF, value));
  fly.target = {
    x: clamp(fly.x + Math.cos(angle) * distance, innerWidth),
    y: clamp(fly.y + Math.sin(angle) * distance, innerHeight * 0.8),
    landing: false,
  };
}

function flyFrame(now) {
  if (!fly) return;
  if (rain) { // the chip rain scares it away
    endFly();
    return;
  }

  const seconds = fly.lastTime === null ? 0 : Math.min(0.05, (now - fly.lastTime) / 1000);
  fly.lastTime = now;
  fly.age += seconds;

  if (!fly.leaving && fly.drained < Math.floor(fly.age / FLY_DRAIN_EVERY)) {
    fly.drained++;
    changeAffection(-1);
  }

  if (fly.sitting > 0) {
    fly.sitting -= seconds;
    if (fly.sitting <= 0) aimFly();
  } else {
    const dx = fly.target.x - fly.x;
    const dy = fly.target.y - fly.y;
    const distance = Math.hypot(dx, dy);
    const step = fly.speed * seconds;
    if (distance > step) {
      fly.x += (dx / distance) * step;
      fly.y += (dy / distance) * step;
      if (Math.abs(dx) > 1) flyBox.dataset.flip = dx > 0 ? "-1" : "1"; // it is drawn facing left
    } else {
      fly.x = fly.target.x;
      fly.y = fly.target.y;
      if (fly.leaving) {
        endFly();
        return;
      }
      if (fly.target.landing) {
        fly.sitting = randomBetween(FLY_MIN_SIT, FLY_MAX_SIT);
        // Gritted teeth while it sits on the face, unless something else is going on.
        if (reactionTimer === null) react("eating_002", fly.sitting * 1000);
      } else {
        aimFly();
      }
    }
  }

  // Wings: a new drawing every 0.05 seconds, folded while it sits.
  flyBox.classList.toggle("wings-down", fly.sitting > 0 || Math.floor(fly.age / 0.05) % 2 === 1);
  placeFly();
  requestAnimationFrame(flyFrame);
}

function placeFly() {
  flyBox.style.transform =
    `translate(${fly.x - FLY_HALF}px, ${fly.y - FLY_HALF}px) scaleX(${flyBox.dataset.flip ?? 1})`;
}

function changeAffection(points) {
  catchUp();
  pet.affection = Math.max(0, Math.min(100, pet.affection + points));
  save();
  if (reactionTimer === null) showFace(moodFace());
}

// Got it: the pet gets its lost affection back, and the fly is flung off the screen.
//   tapX, tapY: where the finger hit. The fly goes off in the opposite direction.
function swatFly(tapX, tapY) {
  const { x, y, drained } = fly;
  changeAffection(drained);
  react("happy", 1500);
  fly = null; // stops flyFrame

  // Direction away from the finger, a bit upwards. Random if it was hit in the middle.
  let angle = Math.atan2(y - tapY - 8, x - tapX);
  if (Math.hypot(x - tapX, y - tapY) < 6) angle = randomBetween(-Math.PI, 0);
  const far = innerWidth + innerHeight; // surely outside the screen
  const spin = Math.cos(angle) < 0 ? -1440 : 1440; // four turns, in the flying direction

  const at = (distance, turn) =>
    `translate(${x - FLY_HALF + Math.cos(angle) * distance}px, ` +
    `${y - FLY_HALF + Math.sin(angle) * distance}px) rotate(${turn}deg)`;
  flyBox.animate(
    { transform: [at(0, 0), at(far, spin)] },
    { duration: 600 }
  ).onfinish = () => {
    if (!fly) flyBox.classList.remove("visible");
  };
  planFly(randomBetween(FLY_MIN_BREAK_MS, FLY_MAX_BREAK_MS));
}

function endFly() {
  fly = null;
  flyBox.classList.remove("visible");
  planFly(randomBetween(FLY_MIN_BREAK_MS, FLY_MAX_BREAK_MS));
}

flyBox.addEventListener("pointerdown", (event) => {
  if (fly) swatFly(event.clientX, event.clientY);
});

// --- When does it come? ---

function planFly(milliseconds) {
  localStorage.setItem("flyNext", Date.now() + milliseconds); // survives closing the app
  waitForFly(milliseconds);
}

function waitForFly(milliseconds) {
  clearTimeout(flyTimer);
  flyTimer = setTimeout(() => {
    if (document.visibilityState !== "visible") return; // appOpened() plans a new one
    if (rain) waitForFly(30000); // not now, try again later
    else startFly();
  }, milliseconds);
}

// Sometimes soon after opening the app, otherwise only if she stays a while. Opening the
// app again and again doesn't bring it sooner than the break after its last visit.
function appOpened() {
  if (fly) return;
  const breakLeft = Math.max(0, Number(localStorage.getItem("flyNext")) - Date.now());
  const wait = Math.random() < FLY_OPEN_CHANCE
    ? randomBetween(FLY_MIN_OPEN_MS, FLY_MAX_OPEN_MS)
    : randomBetween(FLY_MIN_BREAK_MS, FLY_MAX_BREAK_MS);
  waitForFly(Math.max(breakLeft, wait));
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") appOpened();
});

appOpened();
