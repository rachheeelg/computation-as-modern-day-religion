/* =========================================================
   PART 1 — Intro: crackling squares + typewriter text
   ========================================================= */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Crackling squares ---------- */
const canvas = document.getElementById("stars");
const ctx = canvas.getContext("2d");

const STAR = {
  density: 95 / (1512 * 982), // ~95 squares on your 1512×982 frame, scaled to any screen
  spread: 0.75,               // 0 = fully random (clumps), ~0.8 = very even
  fps: 24,                   // crackle speed — lower = slower, choppier
  blinkChance: 0.04,          // chance per frame a square cuts out
  twinChance: 0.006,          // chance a square glitches into a doubled pair
  jumpChance: 0.003,          // chance a square hops one step
  burstChance: 0.01,          // chance the whole field crackles at once
};

let stars = [];
let size = 7;
let W = 0, H = 0;

function makeStars() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  size = Math.max(4, Math.round(W / 216)); // 7px at 1512 wide
  const count = Math.round(W * H * STAR.density);

  // keep a clear space around the headline, like the sketch
  const clearW = W * 0.14, clearH = H * 0.08;
  const inClear = (x, y) =>
    Math.abs(x - W / 2) < clearW && Math.abs(y - H / 2) < clearH;

  // Even scatter: each square keeps a minimum distance from the others,
  // so they spread across the screen instead of clumping.
  // Raise STAR.spread for more space between squares.
  const minDist = Math.sqrt((W * H) / count) * STAR.spread;
  const tooClose = (x, y) =>
    stars.some(s => Math.hypot(s.x - x, s.y - y) < minDist);

  stars = [];
  let tries = 0;
  while (stars.length < count && tries < count * 400) {
    tries++;
    const x = Math.round((Math.random() * (W - size * 4) + size * 2) / size) * size;
    const y = Math.round((Math.random() * (H - size * 4) + size * 2) / size) * size;
    if (inClear(x, y) || tooClose(x, y)) continue;
    stars.push({
      x, y,
      off: 0,   // frames left switched off
      twin: 0,  // frames left showing a doubled square
      dim: 1,
    });
  }
}

function drawStars() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  for (const s of stars) {
    if (s.off > 0) continue;
    ctx.globalAlpha = s.dim;
    ctx.fillRect(s.x, s.y, size, size);
    if (s.twin > 0) ctx.fillRect(s.x + size, s.y + size, size, size);
  }
  ctx.globalAlpha = 1;
}

function crackle() {
  const burst = Math.random() < STAR.burstChance;
  for (const s of stars) {
    if (s.off > 0) s.off--;
    if (s.twin > 0) s.twin--;

    const blink = burst ? 0.35 : STAR.blinkChance;
    if (Math.random() < blink) s.off = 1 + Math.floor(Math.random() * 4);
    if (Math.random() < STAR.twinChance) s.twin = 2 + Math.floor(Math.random() * 6);
    if (Math.random() < STAR.jumpChance) {
      s.x += (Math.random() < 0.5 ? -1 : 1) * size;
      s.y += (Math.random() < 0.5 ? -1 : 1) * size;
    }
    s.dim = Math.random() < 0.08 ? 0.45 : 1; // brief brightness flutter
  }
  drawStars();
}

let last = 0;
function loop(t) {
  if (t - last > 1000 / STAR.fps) {
    crackle();
    last = t;
  }
  requestAnimationFrame(loop);
}

makeStars();
drawStars();
if (!reduceMotion) requestAnimationFrame(loop);

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { makeStars(); drawStars(); }, 150);
});

/* ---------- Typewriter ---------- */
const TEXT = "Welcome to the\nFuture of Religion.";
const textEl = document.getElementById("introText");

// Build every letter up front, hidden, so the layout never jumps.
textEl.textContent = ""; // clear stray whitespace from the HTML (it was adding blank lines above the text)
const chars = [];
for (const c of TEXT) {
  if (c === "\n") {
    textEl.appendChild(document.createTextNode("\n"));
    chars.push(null); // keeps the pause at the line break
    continue;
  }
  const span = document.createElement("span");
  span.className = "ch";
  span.textContent = c;
  span.setAttribute("aria-hidden", "true");
  textEl.appendChild(span);
  chars.push(span);
}

function delayFor(prevChar) {
  if (prevChar === null) return 420;           // line break
  const c = prevChar.textContent;
  if (c === ".") return 600;
  if (c === " ") return 110 + Math.random() * 80;
  return 55 + Math.random() * 90;              // uneven, like real typing
}

function typewrite(onDone) {
  if (reduceMotion) {
    chars.forEach(s => s && s.classList.add("on"));
    onDone && onDone();
    return;
  }
  let i = 0;
  function next() {
    if (i >= chars.length) { onDone && onDone(); return; }
    const span = chars[i];
    if (span) span.classList.add("on");
    i++;
    setTimeout(next, delayFor(span));
  }
  next();
}

/* ---------- Sound ----------
   The mix tries to play straight away. Most browsers block sound until
   the visitor has interacted with the page, so if it's blocked it starts
   on their first click, tap or key press. */
const audio = document.getElementById("bgAudio");
const soundNote = document.getElementById("soundNote");
let audioOn = false;
let noteShown = false;

function showSoundNote() {
  noteShown = true;
  soundNote.classList.add("show");
}

function playAudio() {
  if (audioOn) return;
  audio.volume = 0;
  audio.play()
    .then(() => {
      audioOn = true;
      removeUnlock();
      fadeIn();
    })
    .catch(() => {}); // blocked (or no mp3 yet): wait for an interaction
}

function fadeIn() {
  const target = 0.8;
  const step = () => {
    audio.volume = Math.min(target, audio.volume + 0.08);
    if (audio.volume < target) setTimeout(step, 50); // ~0.5s fade-in
  };
  step();
}

const unlockEvents = ["pointerdown", "keydown", "touchstart"];
function removeUnlock() {
  unlockEvents.forEach(e => window.removeEventListener(e, playAudio));
}
unlockEvents.forEach(e => window.addEventListener(e, playAudio));

// Try the sound straight away, without waiting for the page to finish loading.
playAudio();

/* ---------- Start: typing on load ---------- */
// Always start at the top, with scrolling locked until the visitor enters.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);
document.documentElement.classList.add("locked");

window.addEventListener("load", () => {
  document.fonts.ready.then(() =>
    setTimeout(() => typewrite(() => setTimeout(showSoundNote, 500)), 600)
  );
});


/* =========================================================
   PART 2 — The hands
   Click (once "This experience uses sound." is showing) → the intro
   fades, the crackle calms down, the robot and human hands slide in
   from their corners → scrolling brings them together until the
   fingertips touch, which plays the touch sound.
   ========================================================= */

// Calmer crackle for this part
const STAR_CALM = {
  fps: 14,
  blinkChance: 0.012,
  twinChance: 0.0015,
  jumpChance: 0.0008,
  burstChance: 0.0015,
};

/* All positions are in px on your 1512 × 982 Figma frame and get scaled
   to the screen. The TOUCH pose matches your "hands touching" frame;
   START matches the frame with "Scroll to continue".

   For each hand:
   - frame: where the image's top-left corner sits and how wide it is
            in the touching frame
   - tip:   where the fingertip is inside the image, at that width */
const DESIGN = { w: 1512, h: 982 };
const TOUCH_POINT = { x: 762, y: 472 }; // where the fingertips meet

const HANDS = {
  robot: {
    el: document.getElementById("robotHand"),
    frame: { x: -42.1, y: 15.9, w: 821.1 },   // robot.png (1111 × 998) at 73.9%
    tip: { x: 804.1, y: 454.5 },
    start: { dx: -397, dy: -125, rotate: 11, scale: 0.85 }, // pose before scrolling
    offscreen: { dx: -900, dy: -600 },                       // where it slides in from
  },
  human: {
    el: document.getElementById("humanHand"),
    frame: { x: 693.7, y: 160.7, w: 846.2 },  // hand.png (1270 × 1100) at 66.6%
    tip: { x: 69.3, y: 319.8 },
    start: { dx: 402, dy: 320, rotate: -3, scale: 0.8 },
    offscreen: { dx: 900, dy: 650 },
  },
};

const SLIDE_MS = 1600;      // how long the slide-in takes
const CAPTCHA_DELAY_MS = 1500; // pause on the touch before the captcha appears
let captchaTimer;
const TOUCH_AT = 0.97;      // how far through the scroll counts as "touching"

const scrollCue = document.getElementById("scrollCue");
const touchSfx = document.getElementById("touchSfx");
const root = document.documentElement;

let entered = false;
let slide = 0;              // 0 → 1 while the hands slide in
let progress = 0;           // 0 → 1 as the visitor scrolls
let touched = false;
let scale = 1, frameX = 0, frameY = 0;

const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = v => Math.min(1, Math.max(0, v));

// Fit the 1512 × 982 frame to "cover" the screen, so the cut-off edges
// of the hand images always stay outside the window.
function layoutHands() {
  const vw = window.innerWidth, vh = window.innerHeight;
  scale = Math.max(vw / DESIGN.w, vh / DESIGN.h);
  frameX = (vw - DESIGN.w * scale) / 2;
  frameY = (vh - DESIGN.h * scale) / 2;

  for (const h of Object.values(HANDS)) {
    h.el.style.width = h.frame.w * scale + "px";
    h.el.style.left = frameX + h.frame.x * scale + "px";
    h.el.style.top = frameY + h.frame.y * scale + "px";
    h.el.style.transformOrigin = `${h.tip.x * scale}px ${h.tip.y * scale}px`; // pivot at the fingertip
  }
  renderHands();
}

function renderHands() {
  const s = easeOut(slide);
  const away = 1 - easeInOut(progress); // 1 = start pose, 0 = touching

  for (const h of Object.values(HANDS)) {
    const dx = (h.start.dx * away + h.offscreen.dx * (1 - s)) * scale;
    const dy = (h.start.dy * away + h.offscreen.dy * (1 - s)) * scale;
    const rot = h.start.rotate * away;
    const sc = 1 + (h.start.scale - 1) * away;
    h.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(${sc})`;
  }
}

function enter() {
  if (entered || !noteShown) return; // only once the sound note is showing
  entered = true;
  playAudio();

  root.classList.remove("locked");
  root.classList.add("entered");
  Object.assign(STAR, STAR_CALM);

  // slide the hands in after the intro text has started fading
  setTimeout(() => {
    for (const h of Object.values(HANDS)) h.el.style.visibility = "visible";
    const t0 = performance.now();
    const duration = reduceMotion ? 1 : SLIDE_MS;
    (function tick(now) {
      slide = clamp01((now - t0) / duration);
      renderHands();
      if (slide < 1) requestAnimationFrame(tick);
      else scrollCue.classList.add("show");
    })(t0);
  }, 700);
}

function onScroll() {
  if (!entered || captchaOn) return; // hands stay frozen touching while they fade out
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
  renderHands();

  // the cue fades once they start scrolling, and comes back at the top
  if (slide >= 1) scrollCue.classList.toggle("show", progress < 0.03);

  // touch sound, once each time the fingertips meet
  if (!touched && progress >= TOUCH_AT) {
    touched = true;
    touchSfx.currentTime = 0;
    touchSfx.play().catch(() => {});
    // hold on the touch for a moment, then bring up the captcha
    captchaTimer = setTimeout(() => openCaptcha(), CAPTCHA_DELAY_MS);
  } else if (touched && progress < TOUCH_AT - 0.1) {
    touched = false; // scrolled back apart; they can touch again
    clearTimeout(captchaTimer);
  }
}

document.getElementById("stage").addEventListener("click", enter);
window.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") enter();
});
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", layoutHands);
layoutHands();


/* =========================================================
   PART 3 — Captcha game
   Once the fingertips touch, the hands and stars fade away and the
   captcha appears after a short pause (CAPTCHA_DELAY_MS), or
   straight away if the visitor clicks.
   ========================================================= */

/* Each round is one grid of images. Verify moves on to the next round.
   cols: 3 = 3×3 grid, 4 = 4×4 grid.
   real: true marks the squares that count as a correct answer.
   Leave src empty ("") to show a grey placeholder square. */
const CAPTCHA = {
  // Messages at the bottom left after Verify — used for every round
  // (a round can override them with its own wrongMessage / rightMessage)
  // shown at the bottom left after Verify with a wrong answer (line breaks kept)
  wrongMessage:
    "Hmm... not all of them are real Jesus(es).\n" +
    "But I don’t blame you. It is hard to differentiate\n" +
    "what’s real and fake these days anyway.",
  // shown in the same spot after Verify with the right answer
  rightMessage:
    "Looks like someone got a sharp eye!\n" +
    "Now let’s continue",
  rounds: [
    {
      cols: 3,
      tiles: [
        { src: "assets/images/CAPTCHA_1.jpg", real: false },
        { src: "assets/images/CAPTCHA_2.jpg", real: false },
        { src: "assets/images/CAPTCHA_3.jpg", real: false },
        { src: "assets/images/CAPTCHA_4.jpg", real: false },
        { src: "assets/images/CAPTCHA_5.jpg", real: false },
        { src: "assets/images/CAPTCHA_6.jpg", real: false },
        { src: "assets/images/CAPTCHA_7.jpg", real: false },
        { src: "assets/images/CAPTCHA_8.jpg", real: false },
        { src: "assets/images/real_CAPTCHA.jpg", real: true },
      ],
    },
    {
      cols: 4,
      tiles: [
        { src: "assets/images/CAPTCHA_9.jpg", real: false },
        { src: "assets/images/CAPTCHA_1.jpg", real: false },
        { src: "assets/images/CAPTCHA_10.jpg", real: false },
        { src: "assets/images/CAPTCHA_11.jpg", real: false },
        { src: "assets/images/CAPTCHA_4.jpg", real: false },
        { src: "assets/images/2_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_12.jpg", real: false },
        { src: "assets/images/CAPTCHA_2.jpg", real: false },
        { src: "assets/images/CAPTCHA_13.jpg", real: false },
        { src: "assets/images/CAPTCHA_6.jpg", real: false },
        { src: "assets/images/CAPTCHA_14.jpg", real: false },
        { src: "assets/images/CAPTCHA_3.jpg", real: false },
        { src: "assets/images/CAPTCHA_15.jpg", real: false },
        { src: "assets/images/CAPTCHA_5.jpg", real: false },
        { src: "assets/images/3_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_16.jpg", real: false },
      ],
    },
    {
      cols: 5,
      tiles: [
        { src: "assets/images/CAPTCHA_17.jpg", real: false },
        { src: "assets/images/CAPTCHA_3.jpg", real: false },
        { src: "assets/images/CAPTCHA_9.jpg", real: false },
        { src: "assets/images/CAPTCHA_18.jpg", real: false },
        { src: "assets/images/CAPTCHA_12.jpg", real: false },
        { src: "assets/images/CAPTCHA_6.jpg", real: false },
        { src: "assets/images/4_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_19.jpg", real: false },
        { src: "assets/images/CAPTCHA_1.jpg", real: false },
        { src: "assets/images/CAPTCHA_14.jpg", real: false },
        { src: "assets/images/CAPTCHA_20.jpg", real: false },
        { src: "assets/images/CAPTCHA_10.jpg", real: false },
        { src: "assets/images/CAPTCHA_7.jpg", real: false },
        { src: "assets/images/CAPTCHA_21.jpg", real: false },
        { src: "assets/images/CAPTCHA_4.jpg", real: false },
        { src: "assets/images/CAPTCHA_15.jpg", real: false },
        { src: "assets/images/CAPTCHA_22.jpg", real: false },
        { src: "assets/images/CAPTCHA_2.jpg", real: false },
        { src: "assets/images/CAPTCHA_11.jpg", real: false },
        { src: "assets/images/5_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_8.jpg", real: false },
        { src: "assets/images/CAPTCHA_23.jpg", real: false },
        { src: "assets/images/CAPTCHA_13.jpg", real: false },
        { src: "assets/images/CAPTCHA_5.jpg", real: false },
        { src: "assets/images/CAPTCHA_24.jpg", real: false },
      ],
    },
    {
      cols: 7,
      // CAPTCHA_5–49 (45 decoys) + 4 reals
      tiles: [
        { src: "assets/images/CAPTCHA_42.jpg", real: false },
        { src: "assets/images/CAPTCHA_49.jpg", real: false },
        { src: "assets/images/CAPTCHA_36.jpg", real: false },
        { src: "assets/images/CAPTCHA_7.jpg", real: false },
        { src: "assets/images/CAPTCHA_12.jpg", real: false },
        { src: "assets/images/CAPTCHA_17.jpg", real: false },
        { src: "assets/images/CAPTCHA_37.jpg", real: false },
        { src: "assets/images/CAPTCHA_32.jpg", real: false },
        { src: "assets/images/CAPTCHA_27.jpg", real: false },
        { src: "assets/images/6_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_48.jpg", real: false },
        { src: "assets/images/CAPTCHA_15.jpg", real: false },
        { src: "assets/images/CAPTCHA_39.jpg", real: false },
        { src: "assets/images/CAPTCHA_21.jpg", real: false },
        { src: "assets/images/CAPTCHA_18.jpg", real: false },
        { src: "assets/images/CAPTCHA_41.jpg", real: false },
        { src: "assets/images/CAPTCHA_16.jpg", real: false },
        { src: "assets/images/CAPTCHA_22.jpg", real: false },
        { src: "assets/images/CAPTCHA_44.jpg", real: false },
        { src: "assets/images/7_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_33.jpg", real: false },
        { src: "assets/images/CAPTCHA_34.jpg", real: false },
        { src: "assets/images/CAPTCHA_26.jpg", real: false },
        { src: "assets/images/CAPTCHA_40.jpg", real: false },
        { src: "assets/images/CAPTCHA_25.jpg", real: false },
        { src: "assets/images/CAPTCHA_5.jpg", real: false },
        { src: "assets/images/CAPTCHA_47.jpg", real: false },
        { src: "assets/images/CAPTCHA_45.jpg", real: false },
        { src: "assets/images/CAPTCHA_38.jpg", real: false },
        { src: "assets/images/CAPTCHA_31.jpg", real: false },
        { src: "assets/images/CAPTCHA_43.jpg", real: false },
        { src: "assets/images/8_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_29.jpg", real: false },
        { src: "assets/images/CAPTCHA_13.jpg", real: false },
        { src: "assets/images/CAPTCHA_28.jpg", real: false },
        { src: "assets/images/CAPTCHA_19.jpg", real: false },
        { src: "assets/images/CAPTCHA_8.jpg", real: false },
        { src: "assets/images/CAPTCHA_23.jpg", real: false },
        { src: "assets/images/CAPTCHA_46.jpg", real: false },
        { src: "assets/images/CAPTCHA_6.jpg", real: false },
        { src: "assets/images/CAPTCHA_9.jpg", real: false },
        { src: "assets/images/CAPTCHA_10.jpg", real: false },
        { src: "assets/images/CAPTCHA_14.jpg", real: false },
        { src: "assets/images/9_real_CAPTCHA.jpg", real: true },
        { src: "assets/images/CAPTCHA_35.jpg", real: false },
        { src: "assets/images/CAPTCHA_30.jpg", real: false },
        { src: "assets/images/CAPTCHA_11.jpg", real: false },
        { src: "assets/images/CAPTCHA_24.jpg", real: false },
        { src: "assets/images/CAPTCHA_20.jpg", real: false },
      ],
    },
  ],
};

// Testing mode: open the page as 127.0.0.1:5500/?answers to outline the real squares
const SHOW_ANSWERS = new URLSearchParams(location.search).has("answers");

const captchaEl = document.getElementById("captcha");
const captchaBox = captchaEl.querySelector(".captcha__box");
const grid = document.getElementById("captchaGrid");
const verifyBtn = document.getElementById("captchaVerify");
const captchaAudio = document.getElementById("captchaAudio");
const captchaMessage = document.getElementById("captchaMessage");
let captchaOn = false;
let round = 0;
const results = []; // right / wrong for each round, in case you want to use it later

function buildRound(r) {
  const { cols, tiles } = CAPTCHA.rounds[r];
  captchaMessage.classList.remove("show");
  captchaBox.dataset.cols = cols; // style.css sizes the box from this
  grid.innerHTML = "";
  tiles.forEach((t, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "captcha__tile" + (SHOW_ANSWERS && t.real ? " answer" : "");
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", `Square ${i + 1}`);
    if (t.src) {
      const img = document.createElement("img");
      img.src = t.src;
      img.alt = "";
      btn.appendChild(img);
    }
    btn.addEventListener("click", () => {
      const on = btn.classList.toggle("selected");
      btn.setAttribute("aria-pressed", String(on));
      // the message only belongs to the moment after Verify — clear it once they play on
      if (!verifying) captchaMessage.classList.remove("show");
    });
    grid.appendChild(btn);
  });
  fitBox();
}

// Shrink the box (never enlarge it) so the whole grid and Verify fit the window
function fitBox() {
  captchaBox.style.setProperty("--fit", 1);
  const margin = 32;
  const w = captchaBox.offsetWidth, h = captchaBox.offsetHeight;
  const fit = Math.min(1, (innerWidth - margin * 2) / w, (innerHeight - margin * 2) / h);
  captchaBox.style.setProperty("--fit", fit);
}
window.addEventListener("resize", fitBox);
buildRound(0);

// Fade the current message out, swap the text, fade the new one in
function showMessage(text) {
  if (captchaMessage.textContent === text && captchaMessage.classList.contains("show")) return;
  if (!captchaMessage.classList.contains("show")) {
    captchaMessage.textContent = text;
    captchaMessage.classList.add("show");
    return;
  }
  captchaMessage.classList.remove("show");
  setTimeout(() => {
    captchaMessage.textContent = text;
    captchaMessage.classList.add("show");
  }, 300);
}

// preload the next rounds' images so they appear instantly
CAPTCHA.rounds.slice(1).forEach(r => r.tiles.forEach(t => { if (t.src) new Image().src = t.src; }));

function openCaptcha() {
  if (captchaOn || !touched) return;
  clearTimeout(captchaTimer);
  captchaOn = true;
  root.classList.add("captcha-on");
  captchaEl.setAttribute("aria-hidden", "false");
  window.scrollTo(0, 0);

  // Sound follows the picture: the opening mix fades out with the hands (1.2s),
  // then the ambient track fades up with the captcha (from 1.6s, over 1s).
  fadeVolume(audio, 0, 1200, () => audio.pause());
  if (captchaAudio.getAttribute("src")) {
    captchaAudio.volume = 0;
    setTimeout(() => {
      captchaAudio.play().catch(() => {});
      fadeVolume(captchaAudio, 0.8, 1000);
    }, 1600);
  }
}

// Smoothly move an audio element's volume to `target` over `ms`
function fadeVolume(el, target, ms, done) {
  const start = el.volume, t0 = performance.now();
  (function step(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / ms));
    el.volume = Math.min(1, Math.max(0, start + (target - start) * k));
    if (k < 1) requestAnimationFrame(step);
    else done && done();
  })(t0);
}

const BYPASS_AFTER = 2;           // wrong Verifies allowed before the next one lets them through
const fails = [];                  // wrong Verifies per round
const NEXT_ROUND_DELAY_MS = 3000; // time to read the "right" message before the next round
let verifying = false;

verifyBtn.addEventListener("click", () => {
  if (verifying) return;
  const picked = [...grid.children].map(b => b.classList.contains("selected"));
  const current = CAPTCHA.rounds[round];
  const correct = current.tiles.every((t, i) => t.real === picked[i]);
  results[round] = correct;

  const msg = correct
    ? current.rightMessage || CAPTCHA.rightMessage
    : current.wrongMessage || CAPTCHA.wrongMessage;
  if (msg) showMessage(msg);

  // Wrong: the message shows, the selections clear, and they try this round again —
  // unless they've already failed this round BYPASS_AFTER times, then they're let through.
  if (!correct) {
    fails[round] = (fails[round] || 0) + 1;
    clearSelection();
    if (fails[round] <= BYPASS_AFTER) return;
  }

  // Right (or no message set for this round): move on, after a pause to read.
  verifying = true;
  setTimeout(nextRound, msg ? NEXT_ROUND_DELAY_MS : 0);
});

// Un-select every square (after a wrong answer), with the same shrink-back animation
function clearSelection() {
  grid.querySelectorAll(".captcha__tile.selected").forEach(b => {
    b.classList.remove("selected");
    b.setAttribute("aria-pressed", "false");
  });
}

function nextRound() {
  verifying = false;
  if (round < CAPTCHA.rounds.length - 1) {
    // fade the box out, swap in the next round, fade back in
    round++;
    captchaBox.classList.add("swapping");
    setTimeout(() => {
      buildRound(round);
      captchaBox.classList.remove("swapping");
    }, 350);
  } else {
    // last round done → the grid fades away and "I'm not a robot" fades in
    captchaBox.classList.add("swapping");
    captchaMessage.classList.remove("show");
    setTimeout(() => {
      captchaBox.style.visibility = "hidden";
      startRobotChecks();
    }, 600);
  }
}

/* =========================================================
   PART 4 — "I'm not a robot"
   Each checkbox click plays the touch sound and adds the next box,
   until the screen fills up like your last frame.
   Positions (x, y) are the box's top-left on your 1512 × 982 frame.
   ========================================================= */
const ROBOT_CHECKS = [
  { text: "I’m not a robot",        x: 584,  y: 455 },
  { text: "Are you sure?",          x: 72,   y: 826 },
  { text: "Are you really sure?",   x: 1092, y: 254 },
  { text: "Prove your humanity",    x: 120,  y: 156 },
  { text: "Is this fun?",           x: 412,  y: 302 },
  { text: "How much more?",         x: 783,  y: 85 },
  { text: "I promise",              x: 120,  y: 553 },
  { text: "Or play this game",      x: 1107, y: 518 },
  { text: "It will end soon",       x: 769,  y: 624 },
  { text: "Read a verse",           x: 564,  y: 804 },
  { text: "Prove your humanity x2", x: 1140, y: 861 },
  { text: "Are you really human?",  x: 642,  y: 191 },
  { text: "How many more?",         x: 168,  y: 420 },
  { text: "I wonder for real",      x: 346,  y: 679 },
  { text: "What is this for?",      x: 1031, y: 750 },
  { text: "Click all of this",      x: 1168, y: 142 },
];

const robotField = document.getElementById("robotField");
let robotShown = 0;

function fitRobotField() {
  const fit = Math.min(innerWidth / 1512, innerHeight / 982);
  robotField.style.setProperty("--fit", fit);
}
window.addEventListener("resize", fitRobotField);

function addRobotCheck(i) {
  const { text, x, y } = ROBOT_CHECKS[i];
  const wrap = document.createElement("div");
  wrap.className = "robot-check";
  wrap.style.left = x + "px";
  wrap.style.top = y + "px";

  const box = document.createElement("button");
  box.type = "button";
  box.className = "robot-check__box";
  box.setAttribute("role", "checkbox");
  box.setAttribute("aria-checked", "false");
  box.setAttribute("aria-label", text);

  const label = document.createElement("span");
  label.className = "robot-check__label";
  label.textContent = text;

  wrap.append(box, label);
  robotField.appendChild(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add("show")));

  box.addEventListener("click", () => {
    if (box.getAttribute("aria-checked") === "true") return;
    box.setAttribute("aria-checked", "true");

    // same touch sound on every checkbox
    touchSfx.currentTime = 0;
    touchSfx.play().catch(() => {});

    if (robotShown < ROBOT_CHECKS.length) {
      setTimeout(() => addRobotCheck(robotShown++), 250);
    } else if ([...robotField.querySelectorAll(".robot-check__box")]
                 .every(b => b.getAttribute("aria-checked") === "true")) {
      // every box ticked → the boxes fade to black, then the jigsaw fades up
      setTimeout(() => {
        robotField.classList.add("out");
        setTimeout(startPuzzle, 1600);
      }, 500);
    }
  });
}

function startRobotChecks() {
  fitRobotField();
  addRobotCheck(robotShown++);
}


/* =========================================================
   PART 5 — Jigsaw slider puzzle (3 rounds)
   Drag the white handle; the piece slides across the image.
   Let go with the piece over the gap to pass the round.
   Placeholder images for now — swap in yours.
   ========================================================= */
const PUZZLE = {
  rounds: [
    { src: "assets/images/CAPTCHA_6.jpg" },
    { src: "assets/images/CAPTCHA_2.jpg" },
    { src: "assets/images/real_CAPTCHA.jpg" },
  ],
  piece: 64,          // piece size in px (matches .puzzle__piece in style.css)
  tolerance: 6,       // how close (px) counts as "in place"
};

const puzzleEl = document.getElementById("puzzle");
const puzzleImage = document.getElementById("puzzleImage");
const puzzleGap = document.getElementById("puzzleGap");
const puzzlePiece = document.getElementById("puzzlePiece");
const puzzlePieceImg = document.getElementById("puzzlePieceImg");
const puzzleTrack = document.getElementById("puzzleTrack");
const puzzleHandle = document.getElementById("puzzleHandle");
const IMG_W = 476, IMG_H = 315, TRACK_W = 476, HANDLE_W = 77;

let puzzleRound = 0;
let gapX = 0, gapY = 0;
let pieceX = 0;
let puzzleLocked = false;

function fitPuzzle() {
  const fit = Math.min(1, (innerWidth - 64) / 519, (innerHeight - 64) / 482);
  puzzleEl.style.setProperty("--fit", fit);
}
window.addEventListener("resize", fitPuzzle);

function setPuzzleRound(r) {
  const { src } = PUZZLE.rounds[r];
  const P = PUZZLE.piece;
  // gap somewhere in the right half, not touching the edges
  gapX = Math.round(IMG_W * 0.45 + Math.random() * (IMG_W * 0.55 - P - 16));
  gapY = Math.round(16 + Math.random() * (IMG_H - P - 32));
  puzzleLocked = false;

  const img = new Image();
  img.onload = () => {
    // "cover" the 476 × 315 area, the same way for the image and the piece
    const k = Math.max(IMG_W / img.naturalWidth, IMG_H / img.naturalHeight);
    const bw = img.naturalWidth * k, bh = img.naturalHeight * k;
    const ox = (IMG_W - bw) / 2, oy = (IMG_H - bh) / 2;
    puzzleImage.style.backgroundImage = `url("${src}")`;
    puzzleImage.style.backgroundSize = `${bw}px ${bh}px`;
    puzzleImage.style.backgroundPosition = `${ox}px ${oy}px`;
    puzzlePieceImg.style.backgroundImage = `url("${src}")`;
    puzzlePieceImg.style.backgroundSize = `${bw}px ${bh}px`;
    puzzlePieceImg.style.backgroundPosition = `${ox - gapX}px ${oy - gapY}px`;
  };
  img.src = src;

  puzzleGap.style.left = gapX + "px";
  puzzleGap.style.top = gapY + "px";
  puzzlePiece.style.top = gapY + "px";
  movePiece(0);
}

// handle offset (0 → track end) moves the piece (0 → image end)
function movePiece(handleX) {
  const maxH = TRACK_W - HANDLE_W;
  handleX = Math.min(maxH, Math.max(0, handleX));
  pieceX = handleX * (IMG_W - PUZZLE.piece) / maxH;
  puzzleHandle.style.transform = `translateX(${handleX}px)`;
  puzzlePiece.style.left = pieceX + "px";
}

let dragStart = null;
puzzleHandle.addEventListener("pointerdown", e => {
  if (puzzleLocked) return;
  puzzleHandle.setPointerCapture(e.pointerId);
  puzzleHandle.classList.remove("snap-back");
  puzzlePiece.classList.remove("snap-back");
  puzzleTrack.classList.add("dragging");
  const fit = parseFloat(puzzleEl.style.getPropertyValue("--fit")) || 1;
  dragStart = { x: e.clientX, fit };
});
puzzleHandle.addEventListener("pointermove", e => {
  if (!dragStart) return;
  movePiece((e.clientX - dragStart.x) / dragStart.fit); // undo the fit-to-window scale
});
puzzleHandle.addEventListener("pointerup", () => {
  if (!dragStart) return;
  dragStart = null;
  if (Math.abs(pieceX - gapX) <= PUZZLE.tolerance) {
    puzzleSolved();
  } else {
    // not in place: slide back to the start
    puzzleHandle.classList.add("snap-back");
    puzzlePiece.classList.add("snap-back");
    puzzleTrack.classList.remove("dragging");
    movePiece(0);
  }
});

function puzzleSolved() {
  puzzleLocked = true;
  puzzlePiece.style.left = gapX + "px"; // click it exactly into place
  touchSfx.currentTime = 0;
  touchSfx.play().catch(() => {});

  setTimeout(() => {
    if (puzzleRound < PUZZLE.rounds.length - 1) {
      puzzleRound++;
      puzzleEl.classList.add("swapping");
      setTimeout(() => {
        puzzleTrack.classList.remove("dragging");
        setPuzzleRound(puzzleRound);
        puzzleEl.classList.remove("swapping");
      }, 400);
    } else {
      // all 3 puzzles done → fade to black, then the note fades up
      console.log("Puzzle finished");
      puzzleEl.classList.add("out");
      setTimeout(showFinal, 1600);
    }
  }, 900);
}

function startPuzzle() {
  fitPuzzle();
  setPuzzleRound(0);
  puzzleEl.classList.add("show");
  puzzleEl.setAttribute("aria-hidden", "false");
}


/* =========================================================
   FINAL — "A Note From Me! (not AI generated)"
   The article scrolls; the pixel arrows jump up / down.
   ========================================================= */
const finalEl = document.getElementById("final");
const finalArticle = document.getElementById("finalArticle");

function showFinal() {
  finalEl.classList.add("show");
  finalEl.setAttribute("aria-hidden", "false");
  finalArticle.scrollTop = 0;
  finalArticle.focus({ preventScroll: true });
}
finalArticle.tabIndex = -1; // lets keyboard arrows / space scroll it

document.getElementById("finalUp").addEventListener("click", () =>
  finalArticle.scrollTo({ top: 0, behavior: "smooth" }));
document.getElementById("finalDown").addEventListener("click", () =>
  finalArticle.scrollBy({ top: finalArticle.clientHeight * 0.8, behavior: "smooth" }));

// "Begin again" restarts the whole piece from the opening screen
document.getElementById("beginAgain").addEventListener("click", () => {
  window.scrollTo(0, 0);
  location.reload();
});