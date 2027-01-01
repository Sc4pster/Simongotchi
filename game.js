/* game logic for the tamagochi game made for my beautiful girlfriend 
    If you're reading this, I hope you have a nice day!

    s/o to claude and Dennis for giving me guidance throughout the process of creating this ⸜( ˶>ᴗ<˶)⸝♡
*/

"use strict";

const headImg = document.getElementById("head");

// Turn the entropy stat into a head drawing.
//   entropy: a number from 100 (freshly shaved) down to 0 (maximum grime)
//   returns: 0, 1, 2 or 3, matching head_0.png to head_3.png
function headStage(entropy) {
  if(entropy>=80) return 0;
  else if (entropy>=50) return 1;
  else if (entropy>=20) return 2;
  else return 3;
}


// Put the matching head on the screen.
function showHead(entropy) {
  headImg.src = `assets/me/head/head_${headStage(entropy)}.png`;
}


// Work out a stat's value after some time has passed.
//   value:       the stat before, 0 to 100
//   hoursPassed: how long it has been, can be a decimal
//   lossPerHour: how many points the stat loses each hour
//   returns:     the new value
function decay(value, hoursPassed, lossPerHour) {
  return Math.max(0, value - (Math.abs(hoursPassed) * lossPerHour));
}


// The pet's state. Used as is the first time the app is opened.
let pet = { entropy: 35, hunger: 100, affection: 100, lastUpdated: Date.now() };

// Store the pet, with the current time as lastUpdated.
function save() {
  pet.lastUpdated = Date.now();
  let pet_JSON = JSON.stringify(pet);
  localStorage.setItem("pet", pet_JSON);
}


// Replace pet with the stored one, if there is one.
function load() {
  let pet_saved = localStorage.getItem("pet")
  if (pet_saved != null) pet = JSON.parse(pet_saved);
}


// Points lost per hour.
const LOSS = { entropy: 80/48, hunger: 100/24, affection: 100/18};

// Apply the time since pet.lastUpdated to all three stats.
function catchUp() {
  let hoursPassed = milliesToHour(Date.now() - pet.lastUpdated)

  pet.entropy   = decay(pet.entropy, hoursPassed, LOSS.entropy)
  pet.hunger    = decay(pet.hunger, hoursPassed, LOSS.hunger)
  pet.affection = decay(pet.affection, hoursPassed, LOSS.affection)
  pet.lastUpdated = Date.now()
}


// Shave once: go back one hair stage, show it and save.
function shave() {
  catchUp(); // first settle the time that has passed, then shave

  if (pet.entropy < 20) pet.entropy = 49;
  else if (pet.entropy < 50) pet.entropy = 79;
  else pet.entropy = 100;
  showHead(pet.entropy);
  save();
}


// One cuddle: raise affection and save.
function cuddle() {
  catchUp();
  pet.affection += 10;
  if (pet.affection > 100) pet.affection = 100;
  save();
}


function punch() {
  catchUp();
  pet.affection -= 10;
  if (pet.affection <= 0) pet.affection = 0;
  save();
}

// One portion of food: raise hunger and save. (100 = full, 0 = starving)
function feed() {
  catchUp();
  pet.hunger += 20;
  if (pet.hunger > 100) pet.hunger = 100;
  save();
}


// Which face fits the pet's stats right now?
//   returns: "happy", "neutral" or "sad"
function moodFace() {
  // My Idea: leaving the entropy out of his happyness, so the shaving is it's seperate thing (I can be happy and sad no matter how I look haha)
  let moodFactor = (pet.affection + pet.hunger) / 2;
  if (moodFactor >= 60) return "happy";
  else if (moodFactor >= 45) return "neutral";
  else return "sad";
}


function main() { /* is this how it works in JavaScript? */
  load();
  catchUp();
  showHead(pet.entropy);
  save();
}





main();
setInterval(main, 60000);

// helper functions
function milliesToHour(millies) {
  return millies / 3600000;
}