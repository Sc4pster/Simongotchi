"use strict";

// Pulling the head. The body is like rubber: its feet stay on the ground, and it leans
// and stretches so that the neck always reaches the head. Let go, and it all springs back.

const PULL_MAX = 130;       // pixels: the head never gets further away than this
const SPRING = 260;         // how strongly it is pulled back. Higher: faster wobble
const DAMPING = 8;          // how quickly the wobble dies down. Higher: sooner
const PULL_OUCH_MS = 1500;  // it starts to hurt after this time

const headGroup = document.getElementById("head-group");
const bodyImg = document.getElementById("body");

// Where the head is compared to its normal place, and how fast it moves.
const head = { x: 0, y: 0, speedX: 0, speedY: 0, held: false, moving: false, lastTime: 0 };
let pullOuchTimer = null;

// dx, dy: how far the finger has moved since it touched the head
function pullHead(dx, dy) {
  // Like a rubber band: follows the finger at first, then gets harder to pull.
  const distance = Math.hypot(dx, dy);
  const reached = PULL_MAX * (1 - Math.exp(-distance / PULL_MAX));
  const factor = distance === 0 ? 0 : reached / distance;
  head.x = dx * factor;
  head.y = dy * factor;
  head.speedX = 0;
  head.speedY = 0;
  drawHead();

  if (!head.held) {
    head.held = true;
    pullOuchTimer = setTimeout(() => react("ouch_001", 60000), PULL_OUCH_MS);
  }
}

function releaseHead() {
  if (!head.held) return;
  head.held = false;
  clearTimeout(pullOuchTimer);
  if (faces["ouch_001"].classList.contains("visible")) react("ouch_001", 500);
  if (!head.moving) {
    head.moving = true;
    head.lastTime = performance.now();
    requestAnimationFrame(springFrame);
  }
}

// A spring: the further away the head is, the harder it is pulled back. It overshoots
// the middle again and again, and the damping takes away a bit of speed each time.
function springFrame(now) {
  if (head.held) { // grabbed again
    head.moving = false;
    return;
  }
  const seconds = Math.min(0.033, Math.max(0, now - head.lastTime) / 1000);
  head.lastTime = now;
  head.speedX += (-SPRING * head.x - DAMPING * head.speedX) * seconds;
  head.speedY += (-SPRING * head.y - DAMPING * head.speedY) * seconds;
  head.x += head.speedX * seconds;
  head.y += head.speedY * seconds;

  if (Math.hypot(head.x, head.y) < 0.3 && Math.hypot(head.speedX, head.speedY) < 5) {
    head.x = 0;
    head.y = 0;
    head.moving = false;
  } else {
    requestAnimationFrame(springFrame);
  }
  drawHead();
}

function drawHead() {
  if (head.x === 0 && head.y === 0) {
    headGroup.style.transform = "";
    bodyImg.style.transform = "";
    return;
  }
  // From the feet to the neck: 46% of the pet's height in the drawing.
  const neck = petBox.offsetHeight * 0.46;
  const lean = Math.atan2(head.x, neck - head.y);           // in radians
  const stretch = Math.hypot(head.x, neck - head.y) / neck; // 1 = normal length
  bodyImg.style.transform = `rotate(${lean}rad) scale(${1 / Math.sqrt(stretch)}, ${stretch})`;
  headGroup.style.transform = `translate(${head.x}px, ${head.y}px) rotate(${lean * 0.7}rad)`;
}
