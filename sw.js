"use strict";

// Service worker: a small script the browser keeps running next to the page. Every
// file request goes through it, so it can answer without internet.

const CACHE = "pet";

// Everything the app needs. Add new drawings here, so they work offline too.
const FILES = [
  "./",
  "style.css",
  "game.js",
  "controls.js",
  "bars.js",
  "head.js",
  "rain.js",
  "fly.js",
  "manifest.webmanifest",
  "assets/icon/icon_180.png",
  "assets/icon/bar_affection.png",
  "assets/icon/bar_hunger.png",
  "assets/icon/bar_001.png",
  "assets/icon/bar_002.png",
  "assets/me/body.png",
  "assets/me/head/head_0.png",
  "assets/me/head/head_1.png",
  "assets/me/head/head_2.png",
  "assets/me/head/head_3.png",
  "assets/me/face/me_f_happy.png",
  "assets/me/face/me_f_neutral.png",
  "assets/me/face/me_f_sad.png",
  "assets/me/face/me_f_eating_001.png",
  "assets/me/face/me_f_eating_002.png",
  "assets/me/face/me_f_neutral_blink.png",
  "assets/me/face/me_f_ouch_001.png",
  "assets/me/face/me_f_ouch_002.png",
  "assets/me/face/me_f_ouch_003.png",
  "assets/me/face/me_f_ouch_004.png",
  "assets/me/face/me_f_toothless.png",
  "assets/props/razor.png",
  "assets/props/chips.png",
  "assets/props/chip.png",
  "assets/props/fly_001.png",
  "assets/props/fly_002.png",
  "assets/props/heart.png",
];

// First visit, and whenever this file changes: store all files. "reload" skips the
// browser's own short-term cache, which may still hold old versions.
self.addEventListener("install", (event) => {
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
  self.skipWaiting(); // replace an older service worker right away
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim()); // also take over pages that are already open
});

// Get the current version from the internet and store it. "no-cache" asks the server
// whether the file has changed, instead of reusing an old one for 10 minutes.
async function download(request) {
  const response = await fetch(request, { cache: "no-cache" });
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

// Page and code: internet first, so they always fit together. Stored copy when offline.
async function respondWithNewest(request) {
  try {
    return await download(request);
  } catch (error) {
    const stored = await caches.match(request);
    if (stored) return stored;
    throw error;
  }
}

// Drawings: stored copy first, so they appear instantly. A changed drawing is fetched in
// the background and shows up the next time the app is opened.
async function respondWithStored(event) {
  const stored = await caches.match(event.request);
  if (!stored) return download(event.request);
  event.waitUntil(download(event.request).catch(() => {})); // offline is fine here
  return stored;
}

self.addEventListener("fetch", (event) => {
  const sameSite = new URL(event.request.url).origin === location.origin;
  if (event.request.method !== "GET" || !sameSite) return;
  const isDrawing = event.request.destination === "image";
  event.respondWith(isDrawing ? respondWithStored(event) : respondWithNewest(event.request));
});
