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

// Try the internet first, so updates always arrive. Without a connection, use the stored copy.
async function respond(request) {
  const cache = await caches.open(CACHE);
  try {
    // "no-cache" asks the server whether each file is still current. Otherwise the browser
    // may reuse files for 10 minutes and mix old and new ones after an update.
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const stored = await cache.match(request);
    if (stored) return stored;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const sameSite = new URL(event.request.url).origin === location.origin;
  if (event.request.method === "GET" && sameSite) event.respondWith(respond(event.request));
});
