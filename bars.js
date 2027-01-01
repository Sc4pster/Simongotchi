"use strict";

// The status bars at the top. They only read the pet's stats and never change them.
// Hair has no bar on purpose: long or short is a matter of taste.

// The same limits as in moodFace() in game.js, so yellow means neutral and red means sad.
const MEDIUM_BELOW = 60; // the bar turns yellow
const LOW_BELOW = 45;    // the bar turns red

function showBars() {
  for (const stat of ["affection", "hunger"]) {
    const fill = document.querySelector(`#bar-${stat} .bar-fill`);
    const value = Math.round(pet[stat]);
    fill.style.width = `${value}%`;
    fill.classList.toggle("medium", value < MEDIUM_BELOW && value >= LOW_BELOW);
    fill.classList.toggle("low", value < LOW_BELOW);
  }
}

// Looking a few times per second is simple and cheap, and no action can forget to
// update the bars. The CSS transition makes them move smoothly.
showBars();
setInterval(showBars, 200);
