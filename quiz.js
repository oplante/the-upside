/* The Upside — Daily Signal quiz (Q1 2027, staged).
   Copy and scoring: daily-signal-quiz-spec.md (SA Research & Strategy).
   - 11 scored questions (Q1–Q11, 1–5 points) -> raw total 11–55.
     Tiers: Static 11–26, Tuning in 27–41, Clear signal 42–55.
   - Q12 is unscored: it only picks one line of the takeaway.
   - Dimension bars are normalised to 0–100% (Ritual has 2 items, max 10).
   - Everything runs in the browser. No network call is made unless the reader
     submits the optional email form (email + result tier only).
   - Results are never gated. */
"use strict";

var QUIZ_URL = "https://oplante.github.io/the-upside/quiz.html";
var DIM_ORDER = ["Load", "Signal", "Balance", "Ritual"];
var DIM_MAX = { Load: 15, Signal: 15, Balance: 15, Ritual: 10 };

var QUESTIONS = [
  { dim: "Load", q: "How many times a day do you check news apps, sites, or news-heavy social feeds?",
    opts: [["0–1 times", 5], ["2–3 times", 4], ["4–6 times", 3], ["7–9 times", 2], ["10 or more times", 1]] },
  { dim: "Load", q: "How often is the news the first thing you look at after waking up?",
    opts: [["Never", 5], ["Rarely", 4], ["A few days a week", 3], ["Most days", 2], ["Every day", 1]] },
  { dim: "Load", q: "How often do you keep scrolling past the point where you're learning anything new?",
    opts: [["Never", 5], ["Rarely", 4], ["Sometimes", 3], ["Often", 2], ["Almost always", 1]] },
  { dim: "Signal", q: "After a typical news check, how many concrete facts could you explain to a friend?",
    opts: [["0", 1], ["1", 2], ["2", 3], ["3", 4], ["4 or more", 5]] },
  { dim: "Signal", q: "How often do the stories you read report a concrete outcome—a number, a decision, or something completed—rather than speculation?",
    opts: [["Rarely", 1], ["Occasionally", 2], ["About half the time", 3], ["Often", 4], ["Usually", 5]] },
  { dim: "Signal", q: "How often do you click through to the original source behind a headline before sharing it?",
    opts: [["Never", 1], ["Rarely", 2], ["Sometimes", 3], ["Often", 4], ["Always", 5]] },
  { dim: "Balance", q: "In a typical week, how many stories do you read about something that genuinely improved?",
    opts: [["0", 1], ["1", 2], ["2", 3], ["3–4", 4], ["5 or more", 5]] },
  { dim: "Balance", badge: "Knowledge check",
    q: "Quick fact check: since 1990, has the global under-five child mortality rate risen, stayed about the same, fallen by about a third, or fallen by about 60%?",
    opts: [["Risen", 1], ["Stayed about the same", 2], ["Fallen by about a third", 3], ["Fallen by about 60%", 5]] },
  { dim: "Balance", q: "How often do you come across verified reporting on how a problem was actually solved?",
    opts: [["Never", 1], ["Rarely", 2], ["Sometimes", 3], ["Often", 4], ["Regularly", 5]] },
  { dim: "Ritual", q: "Do you have a set time and place for the news, or does it find you through the day?",
    opts: [["It finds me all day", 1], ["Mostly finds me", 2], ["A mix of both", 3], ["Mostly a set time", 4], ["One set ritual", 5]] },
  { dim: "Ritual", q: "How often do breaking-news alerts interrupt what you're doing?",
    opts: [["Constantly", 1], ["Several times a day", 2], ["Once a day", 3], ["Rarely", 4], ["Never—alerts are off", 5]] },
  { dim: "Your time", unscored: true, hint: "Not scored—tailors your tip below.",
    q: "How long would you want a daily news check to take?",
    opts: [["About 2 minutes", null], ["5–10 minutes", null], ["15–20 minutes", null], ["30+ minutes", null]] }
];
var Q8_INDEX = 7;
var Q8_CORRECT = 3; // "Fallen by about 60%"
var Q12_INDEX = 11;

var TIERS = [
  { id: 1, min: 11, max: 26, name: "Static", headline: "Your news diet is mostly static.",
    msg: "You're taking in a lot of noise for very little signal—and you're not alone. Most feeds are designed never to end. Switching one daily check to a short, finished edition is the fastest way to cut the noise without tuning out the world." },
  { id: 2, min: 27, max: 41, name: "Tuning in", headline: "Strong foundations, with room to sharpen the signal.",
    msg: "You already keep some boundaries around the news, but the progress half of the world is still easy to miss. Adding one short, verified good-news check rounds out the picture in two minutes." },
  { id: 3, min: 42, max: 55, name: "Clear signal", headline: "You already read like an editor.",
    msg: "You choose when to check in, look past speculation, and keep a balanced view. If someone in your life is stuck in the doomscroll, pass them a calmer habit." }
];

var TIPS = {
  Load: "Pick one week to turn off breaking-news alerts and check the news once a day instead of on wake-up.",
  Signal: "Skip headlines that say \"may\" or \"could\" for a week—read only stories that report a completed outcome and link to the original source.",
  Balance: "Add one verified good-news source to your morning routine so your news diet includes what improved, not only what broke.",
  Ritual: "Give news a container that ends: one fixed time, one short edition, then close the tab."
};

var TIME_LINES = [
  "You want a 2-minute check—that is exactly what The Upside's \"Three good things\" edition is built for.",
  "You want 5–10 minutes—start with The Upside's 2-minute edition for what went right, then read one full original article that catches your eye.",
  "You like going deeper—use The Upside's links straight to the original publishers so your reading time goes to real outcomes, not endless feeds.",
  "You like going deeper—use The Upside's links straight to the original publishers so your reading time goes to real outcomes, not endless feeds."
];

var Q8_NOTE = "About Question 8: Since 1990, the global under-five mortality rate has fallen by about 60% (UN IGME / UNICEF Data, Levels and Trends in Child Mortality Report 2025). Most people guess much lower—not because they aren't paying attention, but because slow progress rarely triggers a breaking-news alert.";

function tierFor(total) {
  for (var i = 0; i < TIERS.length; i++) {
    if (total >= TIERS[i].min && total <= TIERS[i].max) return TIERS[i];
  }
  return null;
}

// answers: array of 12 option indexes (null = unanswered). All 12 are needed.
function computeResult(answers) {
  if (!answers || answers.length !== QUESTIONS.length) throw new Error("need 12 answers");
  var raw = { Load: 0, Signal: 0, Balance: 0, Ritual: 0 };
  QUESTIONS.forEach(function (item, i) {
    var pick = answers[i];
    if (pick === null || pick === undefined || !item.opts[pick]) throw new Error("question " + (i + 1) + " unanswered");
    if (item.unscored) return;
    raw[item.dim] += item.opts[pick][1];
  });
  var total = raw.Load + raw.Signal + raw.Balance + raw.Ritual;
  var pct = {};
  DIM_ORDER.forEach(function (d) { pct[d] = Math.round(raw[d] / DIM_MAX[d] * 100); });
  // Lowest percentage; ties go to the earlier one in Load -> Signal -> Balance -> Ritual.
  var weakest = DIM_ORDER.reduce(function (best, d) { return pct[d] < pct[best] ? d : best; }, DIM_ORDER[0]);
  var tier = tierFor(total);
  return {
    total: total,
    raw: raw,
    pct: pct,
    weakest: weakest,
    tier: tier,
    tip: TIPS[weakest],
    timeLine: TIME_LINES[answers[Q12_INDEX]],
    q8Correct: answers[Q8_INDEX] === Q8_CORRECT,
    q8Note: Q8_NOTE
  };
}

function shareText(result) {
  return "I scored " + result.total + "/55 (" + result.tier.name + ") on The Upside's Daily Signal quiz—12 quick questions on how you take in the news. Try it (no signup needed): " + QUIZ_URL;
}

function validFormAction(value) {
  return /^https:\/\/assets\.mailerlite\.com\/jsonp\/\d+\/forms\/\d+\/subscribe$/.test(String(value || "").trim());
}

/* ---------- Result card (1080x1350 canvas, our own design only) ---------- */
function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  var words = String(text).split(" "), lines = [], line = "";
  words.forEach(function (w) {
    var test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else { line = test; }
  });
  if (line) lines.push(line);
  return lines;
}

function drawResultCard(canvas, res) {
  var ctx = canvas.getContext("2d");
  var W = 1080, H = 1350, X = 108, CW = 864;
  canvas.width = W; canvas.height = H;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#F3EFE6"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFFDF8"; ctx.strokeStyle = "#DCD3C1"; ctx.lineWidth = 2;
  roundRect(ctx, 48, 48, W - 96, H - 96, 8); ctx.fill(); ctx.stroke();

  // Horizon mark + masthead
  ctx.save(); ctx.translate(X, 104); ctx.scale(1.45, 1.45);
  ctx.strokeStyle = "#1C5A3D"; ctx.lineWidth = 1.75; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(4, 27); ctx.bezierCurveTo(13, 22, 23, 22, 32, 27); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, 12, 2.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#18221B"; ctx.font = '500 38px "Newsreader", Georgia, serif';
  ctx.fillText("The Upside", 176, 150);
  ctx.fillStyle = "#5E6B60"; ctx.font = '600 22px "Instrument Sans", system-ui, sans-serif';
  ctx.textAlign = "right"; ctx.fillText("DAILY SIGNAL", X + CW, 146); ctx.textAlign = "left";
  ctx.fillStyle = "#18221B"; ctx.fillRect(X, 203, CW, 2);

  // Score + tier
  ctx.fillStyle = "#5E6B60"; ctx.font = '600 22px "Instrument Sans", system-ui, sans-serif';
  ctx.fillText("MY NEWS HABIT SCORE", X, 276);
  ctx.fillStyle = "#A36412"; ctx.font = '500 148px "Newsreader", Georgia, serif';
  var s = String(res.total); ctx.fillText(s, X, 420);
  var sw = ctx.measureText(s).width;
  ctx.fillStyle = "#5E6B60"; ctx.font = '400 56px "Newsreader", Georgia, serif';
  ctx.fillText("/ 55", X + sw + 18, 418);
  ctx.fillStyle = "#18221B"; ctx.font = '600 52px "Newsreader", Georgia, serif';
  ctx.fillText(res.tier.name, X, 500);
  ctx.fillStyle = "#3A463C"; ctx.font = '500 28px "Instrument Sans", system-ui, sans-serif';
  wrapLines(ctx, res.tier.headline, CW).slice(0, 2).forEach(function (l, i) { ctx.fillText(l, X, 552 + i * 38); });

  // Four bars
  ctx.fillStyle = "#DCD3C1"; ctx.fillRect(X, 640, CW, 1);
  var y = 704;
  DIM_ORDER.forEach(function (name) {
    var val = res.pct[name], weak = name === res.weakest;
    ctx.fillStyle = "#18221B"; ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(name, X, y);
    if (weak) {
      var nw = ctx.measureText(name).width;
      ctx.fillStyle = "#A36412"; ctx.font = '700 18px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText("FOCUS AREA", X + nw + 18, y - 2);
    }
    ctx.fillStyle = "#3A463C"; ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    ctx.textAlign = "right"; ctx.fillText(val + "%", X + CW, y); ctx.textAlign = "left";
    ctx.fillStyle = "#F3EFE6"; roundRect(ctx, X, y + 18, CW, 14, 4); ctx.fill();
    if (val > 0) {
      ctx.fillStyle = weak ? "#E8A33D" : "#1C5A3D";
      roundRect(ctx, X, y + 18, Math.max(14, val / 100 * CW), 14, 4); ctx.fill();
    }
    y += 84;
  });

  // Footer
  ctx.fillStyle = "#DCD3C1"; ctx.fillRect(X, 1120, CW, 1);
  ctx.fillStyle = "#3A463C"; ctx.font = '400 26px "Newsreader", Georgia, serif';
  ctx.fillText("12 questions on your news habit", X, 1180);
  ctx.fillStyle = "#1C5A3D"; ctx.font = '600 24px "Instrument Sans", system-ui, sans-serif';
  ctx.fillText("oplante.github.io/the-upside/quiz.html", X, 1230);
  return canvas;
}

/* ---------- Page wiring ---------- */
function initQuiz(doc, win) {
  var $ = function (id) { return doc.getElementById(id); };
  var idx = 0;
  var answers = new Array(QUESTIONS.length).fill(null);
  var lastResult = null;
  var nav = win.navigator || {};

  function showView(name) {
    $("view-intro").hidden = name !== "intro";
    $("view-question").hidden = name !== "question";
    $("view-results").hidden = name !== "results";
    win.scrollTo(0, 0);
  }

  function select(oi, focus) {
    answers[idx] = oi;
    var buttons = $("q-options").querySelectorAll(".quiz-opt");
    buttons.forEach(function (b, i) {
      b.setAttribute("aria-checked", i === oi ? "true" : "false");
      b.tabIndex = i === oi ? 0 : -1;
    });
    if (focus && buttons[oi]) buttons[oi].focus();
    $("btn-next").disabled = false;
  }

  function renderQuestion() {
    var item = QUESTIONS[idx];
    $("q-dim").textContent = item.dim;
    $("q-count").textContent = "Question " + (idx + 1) + " of " + QUESTIONS.length;
    $("q-fill").style.width = ((idx + 1) / QUESTIONS.length * 100) + "%";
    $("q-badge").hidden = !item.badge;
    $("q-title").textContent = item.q;
    $("q-hint").hidden = !item.hint;
    $("q-hint").textContent = item.hint || "";
    var box = $("q-options");
    box.textContent = "";
    item.opts.forEach(function (opt, oi) {
      var b = doc.createElement("button");
      b.type = "button";
      b.className = "quiz-opt";
      b.setAttribute("role", "radio");
      var on = answers[idx] === oi;
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.tabIndex = on || (answers[idx] === null && oi === 0) ? 0 : -1;
      var ring = doc.createElement("span"); ring.className = "quiz-radio"; ring.setAttribute("aria-hidden", "true");
      var label = doc.createElement("span"); label.textContent = opt[0];
      b.appendChild(ring); b.appendChild(label);
      b.addEventListener("click", function () { select(oi, false); });
      box.appendChild(b);
    });
    $("btn-next").disabled = answers[idx] === null;
    $("btn-next").textContent = idx === QUESTIONS.length - 1 ? "See my score" : "Next →";
    $("q-title").focus({ preventScroll: true });
  }

  $("q-options").addEventListener("keydown", function (e) {
    var n = QUESTIONS[idx].opts.length;
    var cur = answers[idx] === null ? -1 : answers[idx];
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); select((cur + 1) % n, true); }
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); select(cur <= 0 ? n - 1 : cur - 1, true); }
    else if (e.key === "Enter" && answers[idx] !== null) { e.preventDefault(); next(); }
  });

  function next() {
    if (answers[idx] === null) return;
    if (idx < QUESTIONS.length - 1) { idx++; renderQuestion(); } else { renderResults(); }
  }

  function renderResults() {
    var res = computeResult(answers);
    lastResult = res;
    $("res-score").textContent = String(res.total);
    $("res-tier").textContent = res.tier.name;
    $("res-msg").textContent = res.tier.headline + " " + res.tier.msg;
    $("quiz-signal-tier").value = String(res.tier.id);
    var dims = $("res-dims");
    dims.textContent = "";
    DIM_ORDER.forEach(function (name) {
      var weak = name === res.weakest;
      var row = doc.createElement("div");
      row.className = "dim-row";
      row.dataset.dim = name;
      row.innerHTML = '<div class="dim-row-head"><span class="dim-name"></span><span class="dim-score"></span></div>' +
        '<div class="dim-bar" role="img"><div class="dim-bar-fill"></div></div>';
      row.querySelector(".dim-name").textContent = name;
      if (weak) {
        var tag = doc.createElement("span"); tag.className = "dim-tag"; tag.textContent = "Focus area";
        row.querySelector(".dim-name").appendChild(tag);
      }
      row.querySelector(".dim-score").textContent = res.pct[name] + "%";
      row.querySelector(".dim-bar").setAttribute("aria-label", name + " " + res.pct[name] + "%");
      var fill = row.querySelector(".dim-bar-fill");
      fill.style.width = res.pct[name] + "%";
      if (weak) fill.classList.add("is-weakest");
      dims.appendChild(row);
    });
    $("res-tip-label").textContent = "One change to try · " + res.weakest;
    $("res-tip-text").textContent = res.tip;
    $("res-time-text").textContent = res.timeLine;
    $("res-q8-note").textContent = res.q8Note;

    // Tier-specific order: Clear signal leads with sharing, the others with the email.
    var blocks = $("res-blocks");
    if (res.tier.id === 3) blocks.insertBefore($("quiz-share"), blocks.firstChild);
    else blocks.appendChild($("quiz-share"));
    $("res-home-link").hidden = res.tier.id !== 1;
    $("btn-share-card").textContent = res.tier.id === 3 ? "Share the Daily Signal quiz" : "Share result card";
    $("share-status").textContent = "";

    showView("results");
    $("res-tier").focus({ preventScroll: true });
    var draw = function () { drawResultCard($("result-canvas"), res); };
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(draw); else draw();
  }

  function status(text) { $("share-status").textContent = text; }

  function download() {
    var a = doc.createElement("a");
    a.download = "the-upside-daily-signal.png";
    a.href = $("result-canvas").toDataURL("image/png");
    doc.body.appendChild(a); a.click(); a.remove();
    status("Result card saved as a PNG.");
  }

  function copyLink() {
    var text = QUIZ_URL;
    var done = function (ok) { status(ok ? "Link copied" : "Couldn't copy. The link is " + QUIZ_URL); };
    if (nav.clipboard && nav.clipboard.writeText) nav.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }

  function shareCard() {
    if (!lastResult) return;
    var text = shareText(lastResult);
    var canvas = $("result-canvas");
    var fallback = function () { download(); };
    if (typeof nav.share !== "function") { fallback(); return; }
    var plain = function () {
      nav.share({ title: "My Daily Signal score", text: text }).then(function () { status(""); }, function (err) {
        if (!err || err.name !== "AbortError") fallback();
      });
    };
    if (!canvas.toBlob || typeof nav.canShare !== "function" || typeof File !== "function") { plain(); return; }
    canvas.toBlob(function (blob) {
      var file = blob ? new File([blob], "the-upside-daily-signal.png", { type: "image/png" }) : null;
      if (file && nav.canShare({ files: [file] })) {
        nav.share({ files: [file], title: "My Daily Signal score", text: text }).then(function () { status(""); }, function (err) {
          if (!err || err.name !== "AbortError") fallback();
        });
      } else {
        plain();
      }
    }, "image/png");
  }

  // Email form: live only when the config hook holds a MailerLite form URL.
  var meta = doc.querySelector('meta[name="upside-quiz-form-action"]');
  var action = meta ? meta.getAttribute("content") : "";
  var form = $("quiz-signup-form");
  if (validFormAction(action)) {
    form.setAttribute("action", action.trim());
    form.classList.add("signup-form"); // signup.js posts it, same as the edition's form
  } else {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("quiz-signup-msg");
      msg.className = "signup-msg is-error";
      msg.innerHTML = 'Email sign-up from the quiz isn\u2019t open yet. You can <a href="./#signup-end">sign up on today\u2019s edition</a>.';
    });
  }

  $("btn-start").addEventListener("click", function () { idx = 0; showView("question"); renderQuestion(); });
  $("btn-prev").addEventListener("click", function () {
    if (idx === 0) { showView("intro"); $("btn-start").focus(); } else { idx--; renderQuestion(); }
  });
  $("btn-next").addEventListener("click", next);
  $("btn-retake").addEventListener("click", function () {
    answers.fill(null); idx = 0; lastResult = null; showView("intro"); $("btn-start").focus();
  });
  $("btn-share-card").addEventListener("click", shareCard);
  $("btn-download-card").addEventListener("click", download);
  $("btn-copy-link").addEventListener("click", copyLink);
  return { answers: answers };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { QUESTIONS: QUESTIONS, TIERS: TIERS, TIPS: TIPS, TIME_LINES: TIME_LINES, DIM_ORDER: DIM_ORDER, DIM_MAX: DIM_MAX,
    Q8_NOTE: Q8_NOTE, QUIZ_URL: QUIZ_URL, computeResult: computeResult, tierFor: tierFor, shareText: shareText,
    validFormAction: validFormAction, drawResultCard: drawResultCard, initQuiz: initQuiz };
} else if (typeof document !== "undefined" && document.getElementById("quiz-app")) {
  initQuiz(document, window);
}
