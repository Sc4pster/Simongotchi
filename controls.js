"use strict";

// Touch and mouse input. The game rules live in game.js.

// Is the point (x, y) on the screen inside this element's box?
function isInside(x, y, element) {
  const box = element.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

const PROP_RETURN_MS = 900; // how long a used prop stays away
const HOLD_MS = 1000;       // how long to press a prop to charge it up
const HOLD_MAX_MOVE = 10;   // pixels: moving further than this is a drag, not a hold

// Let a prop be dragged around; it glides back when let go.
//   tip:     the part of the prop that has to touch the target, as fractions of
//            its image: { x: 0, y: 0 } is the top left, { x: 1, y: 1 } the bottom right
//   onTouch: called when the tip enters the target. The prop then disappears
//            and comes back in its corner, so this happens once per drag.
//   onHold:  optional, called when the prop is pressed without moving for HOLD_MS.
//            It shakes more and more while it charges up.
function makeDraggable(prop, target, tip, onTouch, onHold = null) {
  let start = null; // where the drag began, null when not dragging
  let holdTimer = null;

  function cancelHold() {
    clearTimeout(holdTimer);
    prop.classList.remove("charging");
  }

  // End the drag and send the prop back to its place.
  function stop() {
    start = null;
    cancelHold();
    prop.classList.remove("dragging");
    prop.style.transform = "";
  }

  // End the drag, but vanish on the spot and reappear in the corner later.
  function useUp() {
    start = null;
    cancelHold();
    prop.classList.remove("dragging");
    prop.classList.add("used");
    setTimeout(() => {
      prop.style.transform = "";
      prop.getBoundingClientRect(); // makes the browser apply the jump while it's invisible
      prop.classList.remove("used");
    }, PROP_RETURN_MS);
  }

  // Pointer events cover finger, mouse and pen in one.
  prop.addEventListener("pointerdown", (event) => {
    if (start || !event.isPrimary || event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    prop.setPointerCapture(event.pointerId); // keep getting events outside the prop
    prop.classList.add("dragging");

    if (onHold) {
      prop.classList.add("charging");
      holdTimer = setTimeout(() => {
        useUp();
        // Let go of the finger, so the minigame can follow it from here on.
        if (prop.hasPointerCapture(event.pointerId)) prop.releasePointerCapture(event.pointerId);
        onHold();
      }, HOLD_MS);
    }
  });

  prop.addEventListener("pointermove", (event) => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) > HOLD_MAX_MOVE) cancelHold();
    prop.style.transform = `translate(${dx}px, ${dy}px)`;

    const box = prop.getBoundingClientRect();
    const tipX = box.left + box.width * tip.x;
    const tipY = box.top + box.height * tip.y;
    if (isInside(tipX, tipY, target)) {
      useUp();
      onTouch();
    }
  });

  prop.addEventListener("pointerup", (event) => {
    if (start && event.isPrimary) stop();
  });

  // The system took over, for example because of an incoming call.
  prop.addEventListener("pointercancel", () => {
    if (start) stop();
  });

  // Some browsers open an image menu on a long press.
  prop.addEventListener("contextmenu", (event) => event.preventDefault());
}

// Shake the head from side to side: fast and strong at first, then calming down.
// offset is the moment within the animation, from 0 (start) to 1 (end).
function wobbleHead() {
  document.getElementById("head-group").animate(
    [
      { offset: 0,    rotate: "0deg",  scale: "1",         easing: "ease-out" },
      { offset: 0.07, rotate: "-8deg", scale: "1.05 0.95", easing: "ease-in-out" },
      { offset: 0.2,  rotate: "7deg",  scale: "0.98 1.03", easing: "ease-in-out" },
      { offset: 0.35, rotate: "-5deg", scale: "1.01 0.99", easing: "ease-in-out" },
      { offset: 0.53, rotate: "3deg",  scale: "1",         easing: "ease-in-out" },
      { offset: 0.75, rotate: "-1deg", scale: "1",         easing: "ease-in-out" },
      { offset: 1,    rotate: "0deg",  scale: "1" },
    ],
    { duration: 600 }
  );
}

// The tip is the middle of the blade.
const razor = document.getElementById("razor");
const faceHitbox = document.getElementById("face-hitbox");
makeDraggable(razor, faceHitbox, { x: 0.37, y: 0.23 }, () => {
  shave();
  wobbleHead();
});

// --- Faces ---

let reactionTimer = null;

// All faces lie on top of each other, and only one is visible. Loading a drawing when it
// is needed could take longer than a bite or a blink lasts.
const faces = {};
for (const name of [
  "happy", "neutral", "neutral_blink", "sad", "eating_001", "eating_002",
  "ouch_001", "ouch_002", "ouch_003", "ouch_004", "toothless",
]) {
  const image = new Image();
  image.src = `assets/me/face/me_f_${name}.png`;
  image.className = "face";
  image.draggable = false;
  faceHitbox.before(image);
  faces[name] = image;
}

function showFace(name) {
  for (const other in faces) faces[other].classList.toggle("visible", other === name);
}

// Show some faces one after the other, then go back to the one that fits the stats.
//   frames: a list of [name, milliseconds] pairs
function playFaces(frames) {
  clearTimeout(reactionTimer); // a new reaction replaces the old one
  reactionTimer = null;
  if (frames.length === 0) {
    showFace(moodFace());
    return;
  }
  const [[name, milliseconds], ...rest] = frames; // split off the first, like in Python
  showFace(name);
  reactionTimer = setTimeout(() => playFaces(rest), milliseconds);
}

// Show one face for a moment.
function react(name, milliseconds) {
  playFaces([[name, milliseconds]]);
}

// --- Blinking ---

const BLINK_MS = 130;

// Blink at random moments, so it doesn't look like clockwork. Only the neutral face
// has a drawing for it.
function planBlink() {
  setTimeout(() => {
    if (reactionTimer === null && moodFace() === "neutral") react("neutral_blink", BLINK_MS);
    planBlink();
  }, 2000 + Math.random() * 4000);
}

planBlink();

// --- Food ---

const CHEWS = 4;
const CHEW_MS = 150; // how long the mouth stays open, and then closed

function chew(bites = CHEWS) {
  const frames = [];
  for (let i = 0; i < bites; i++) {
    frames.push(["eating_001", CHEW_MS], ["eating_002", CHEW_MS]);
  }
  playFaces(frames);

  // The head gets a little squashed with every bite.
  document.getElementById("head-group").animate(
    { scale: ["0.98 1.02", "1.03 0.96", "0.98 1.02"] },
    { duration: CHEW_MS * 2, iterations: bites, easing: "ease-in-out" }
  );
}

// The tip is the chips sticking out of the can. Holding the can starts the chip
// rain (rain.js).
makeDraggable(document.getElementById("chips"), faceHitbox, { x: 0.25, y: 0.33 }, () => {
  feed();
  chew();
}, () => startRain());

// --- Slap and cuddle ---

// Throw the head to one side and let it swing back.
//   direction: 1 = to the right, -1 = to the left
function slap(direction) {
  if (typeof punch === "function") punch(); // in game.js
  navigator.vibrate?.(40); // Android only. iPhones: see #haptic in index.html
  document.getElementById("head-group").animate(
    [
      { offset: 0,    rotate: "0deg",                  transform: "translateX(0)", easing: "ease-out" },
      { offset: 0.1,  rotate: `${direction * 20}deg`,  transform: `translateX(${direction * 7}%)`, easing: "ease-in-out" },
      { offset: 0.35, rotate: `${direction * -9}deg`,  transform: `translateX(${direction * -2}%)`, easing: "ease-in-out" },
      { offset: 0.6,  rotate: `${direction * 4}deg`,   transform: "translateX(0)", easing: "ease-in-out" },
      { offset: 1,    rotate: "0deg",                  transform: "translateX(0)" },
    ],
    { duration: 700 }
  );
  // The whole pet tips over from the feet, a moment later than the head. The head
  // is part of the pet, so it gets both movements added together.
  petBox.animate(
    [
      { offset: 0,    rotate: "0deg", transform: "translateX(0)", easing: "ease-out" },
      { offset: 0.17, rotate: `${direction * 8}deg`,  transform: `translateX(${direction * 5}%)`, easing: "ease-in-out" },
      { offset: 0.45, rotate: `${direction * -4}deg`, transform: "translateX(0)", easing: "ease-in-out" },
      { offset: 0.72, rotate: `${direction * 1.5}deg`, transform: "translateX(0)", easing: "ease-in-out" },
      { offset: 1,    rotate: "0deg", transform: "translateX(0)" },
    ],
    { duration: 700 }
  );
  showOuch();
}

// Slaps in a row hurt more and more. The list goes from the first face to the last.
const OUCH_FACES = ["sad", "ouch_003", "ouch_004", "toothless"];
const SLAPS_PER_FACE = 3;
const OUCH_MS = 2000; // how long it hurts. A slap within this time counts as "in a row"
let slapsInARow = 0;
let lastSlapTime = 0;

function showOuch() {
  const now = Date.now();
  if (now - lastSlapTime > OUCH_MS) slapsInARow = 0; // recovered, so start from the beginning
  lastSlapTime = now;
  const level = Math.floor(slapsInARow / SLAPS_PER_FACE); // slaps 0, 1, 2 -> 0, then 1, ...
  slapsInARow++;
  react(OUCH_FACES[Math.min(level, OUCH_FACES.length - 1)], OUCH_MS); // ends at the last one
}

function floatHeart(x, y) {
  const heart = new Image();
  heart.src = "assets/props/heart.png";
  heart.className = "heart";
  heart.style.left = `${x}px`;
  heart.style.top = `${y}px`;
  document.body.append(heart);
  heart.animate(
    { transform: ["scale(0.3)", "translateY(-60px) scale(1)", "translateY(-140px) scale(0.8)"], opacity: [0, 1, 0] },
    { duration: 1100, easing: "ease-out", fill: "forwards" }
  ).onfinish = () => heart.remove();
}

const TAP_MAX_MOVE = 10;     // pixels: moving further than this is not a tap
const TAP_MAX_MS = 300;      // holding longer than this is not a tap
const STROKE_MAX_SPEED = 0.8; // pixels per millisecond: faster is not a gentle stroke
const STROKE_LENGTH = 150;   // pixels of gentle stroking for one cuddle

// Is this point on the head (with hair), and not on the body?
function isOnHead(x, y) {
  const box = headImg.getBoundingClientRect();
  const across = (x - box.left) / box.width;
  const down = (y - box.top) / box.height;
  return across > 0.1 && across < 0.9 && down > 0.03 && down < 0.92;
}

// Head: a quick tap on the face is a slap, dragging pulls the head (head.js).
// Body: slow stroking is a cuddle.
const petBox = document.getElementById("pet");
let nextSlap = -1; // direction of the next slap, starting to the left
let touch = null; // the finger on the pet, null when there is none

petBox.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  const onHead = isOnHead(event.clientX, event.clientY);
  // Not on the head yet: capturing would keep the tap away from the vibration switch.
  if (!onHead) petBox.setPointerCapture(event.pointerId);
  touch = {
    onHead: onHead,
    startX: event.clientX, startY: event.clientY, startTime: event.timeStamp,
    x: event.clientX, y: event.clientY, time: event.timeStamp,
    moved: false, stroked: 0,
  };
});

petBox.addEventListener("pointermove", (event) => {
  if (!touch || !event.isPrimary) return;
  const distance = Math.hypot(event.clientX - touch.x, event.clientY - touch.y);
  const speed = distance / Math.max(1, event.timeStamp - touch.time);
  touch.x = event.clientX;
  touch.y = event.clientY;
  touch.time = event.timeStamp;
  if (Math.hypot(touch.x - touch.startX, touch.y - touch.startY) > TAP_MAX_MOVE) touch.moved = true;

  if (touch.onHead) {
    if (touch.moved) {
      petBox.setPointerCapture(event.pointerId); // keep pulling outside of the pet
      pullHead(touch.x - touch.startX, touch.y - touch.startY);
    }
    return;
  }

  const onBody = isInside(touch.x, touch.y, petBox) && !isOnHead(touch.x, touch.y);
  if (speed <= STROKE_MAX_SPEED && onBody) touch.stroked += distance;
  if (touch.stroked >= STROKE_LENGTH) {
    touch.stroked = 0;
    cuddle();
    floatHeart(touch.x, touch.y);
    react("happy", 2000);
  }
});

petBox.addEventListener("pointerup", (event) => {
  if (!touch || !event.isPrimary) return;
  const isTap = !touch.moved && event.timeStamp - touch.startTime <= TAP_MAX_MS;
  touch = null;
  releaseHead();
  if (!isTap || !isInside(event.clientX, event.clientY, faceHitbox)) return;

  // Left, right, left, right, no matter where the slap lands.
  slap(nextSlap);
  nextSlap = -nextSlap;
});

petBox.addEventListener("pointercancel", () => {
  touch = null;
  releaseHead();
});

showFace(moodFace());

// While the app stays open, the mood can change too. Skipped during a reaction,
// which ends with the right face anyway.
setInterval(() => {
  if (reactionTimer === null) showFace(moodFace());
}, 60000);

// An iPhone often keeps the app in memory instead of reloading it, so main()
// has to run again whenever the app comes back to the screen.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    main();
    showFace(moodFace());
  }
});

// --- Offline use ---

// Service workers only run on a real website, not when opening the file directly.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js");
}
