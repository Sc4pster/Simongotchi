"use strict";

// Touch and mouse input. The game rules live in game.js.

// Is the point (x, y) on the screen inside this element's box?
function isInside(x, y, element) {
  const box = element.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

const PROP_RETURN_MS = 900; // how long a used prop stays away

// Let a prop be dragged around; it glides back when let go.
//   tip:     the part of the prop that has to touch the target, as fractions of
//            its image: { x: 0, y: 0 } is the top left, { x: 1, y: 1 } the bottom right
//   onTouch: called when the tip enters the target. The prop then disappears
//            and comes back in its corner, so this happens once per drag.
function makeDraggable(prop, target, tip, onTouch) {
  let start = null; // where the drag began, null when not dragging

  // End the drag and send the prop back to its place.
  function stop() {
    start = null;
    prop.classList.remove("dragging");
    prop.style.transform = "";
  }

  // End the drag, but vanish on the spot and reappear in the corner later.
  function useUp() {
    start = null;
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
  });

  prop.addEventListener("pointermove", (event) => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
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

// An iPhone often keeps the app in memory instead of reloading it, so main()
// has to run again whenever the app comes back to the screen.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") main();
});
