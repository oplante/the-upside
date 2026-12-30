const TAXONOMY = [
  "Business",
  "Politics",
  "World",
  "Science",
  "Tech",
  "Health",
  "Environment",
  "Sports",
  "Culture",
  "Community",
];

// Legacy page size (kept for old callers); editions are capped by EDITION_CAP.
const PAGE_SIZE = 60;

// Daily editions (21 Nov 2026, Olivier): an edition is the stories released
// on one London day (story.edition from ingest; Pacific until 25 Nov 2026). Each edition shows at
// most EDITION_CAP stories, grouped under category headings. A cap, never a
// quota: an edition only holds what was released. "Load more" adds the next
// older edition still in the public feed; the feed itself only carries
// stories inside the 72-hour window, so nothing stays up longer.
const EDITION_CAP = 30;

// Publisher images are off by default (no hotlinking; rights-safe text cards).
// Images are shown only when a story carries a free-licence image with a
// credit (see licensedImage). Publisher photos (`image`) are never shown.
// Set to false to make every card text-only.
// Keep in sync with ingest.IMAGES_ENABLED. Off until SA Design signs off.
const SHOW_IMAGES = false;

// The email signup appears once, after this many cards (or after the last
// card when there are fewer). D5/G1, 20 Nov 2026.
const SIGNUP_AFTER = 3;
// D4: a short edition gets a calm note.
const SHORT_EDITION_UNDER = 10;
const SHORT_EDITION_NOTE =
  "A short edition today. We only share good news we can back up. Stories stay up for 72 hours.";
// Edition day and "updated" time (25 Nov 2026, PM): Europe/London. The zone
// label (GMT or BST) is computed from the date, never hardcoded.
const SITE_TZ = "Europe/London";
// Dotted lines (25 Nov 2026, PM): a wrap never leaves "·" at the end of a
// row. The space after each dot is non-breaking, so the dot stays with the
// item after it; the line can only break before a dot.
const NBSP = "\u00a0";
function keepDots(text) {
  return String(text).replace(/ · /g, ` ·${NBSP}`);
}
// Why-line on site cards (PM, 20 Nov 2026): hidden on every card. This is the
// one-line switch: set to true to show it again. Even when true, a why-line
// that repeats the card's summary sentence is never shown.
const SHOW_WHY_ON_CARDS = false;

// Preview image sizing. Grid cards render ~290px wide on desktop, so 640px
// covers 2x screens; only the full-width lead card may use a larger rendition.
const IMG_CARD_MAX = 640;
const IMG_LEAD_MAX = 1100;
const SIZES_CARD = "(min-width: 1024px) 380px, calc(100vw - 40px)";
const SIZES_THUMB = "(min-width: 1024px) 120px, (min-width: 720px) 104px, 80px";
const SIZES_LEAD = "(min-width: 1024px) 740px, calc(100vw - 40px)";

// ---------- Articles / Videos (mobile MVP, 10 Dec 2026) ----------
// A master switch. A story is a video when its card link (the first source URL
// when it has no link) has a path segment "video" or "videos", e.g.
// bbc.co.uk/news/videos/..., thebetterindia.com/videos/..., mongabay.com/video/...
// That is the only signal in stories.json; there is no type field. A story whose
// card is an article but that lists a video as an extra source stays an article.
// Also a video: a YouTube link (youtube.com/watch?v=, /shorts/, /embed/, youtu.be/),
// with a valid 11-character ID. Every video card shows a branded tile (CSS and
// SVG only: no publisher images, no thumbnails, nothing fetched). A YouTube
// tile is a button: the official player (youtube-nocookie.com) is created only
// after the tap, so nothing from YouTube loads before that. Other videos open
// the publisher, as before.
// The choice is remembered on this device (localStorage), nowhere else.
const VIEW_KEY = "upside-view";
const VIEWS = ["articles", "videos"];

function readView() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("view");
    if (VIEWS.includes(fromUrl)) return fromUrl;
  } catch {
    /* ignore */
  }
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return VIEWS.includes(v) ? v : "articles";
  } catch {
    return "articles";
  }
}

// YouTube link -> { id, short } or null. Exact hosts only (so youtube.com.evil.example
// and notyoutube.com never match); http(s) only; the ID must be 11 characters of
// A-Z a-z 0-9 _ -.
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
function parseYouTube(value) {
  let url;
  try {
    url = new URL(String(value ?? "").trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  let id = "";
  let short = false;
  if (host === "youtu.be") {
    if (parts.length !== 1) return null;
    id = parts[0];
  } else if (YT_HOSTS.has(host)) {
    if (parts.length === 1 && parts[0] === "watch") id = url.searchParams.get("v") || "";
    else if (parts.length === 2 && (parts[0] === "shorts" || parts[0] === "embed")) {
      id = parts[1];
      short = parts[0] === "shorts";
    } else return null;
  } else {
    return null;
  }
  return YT_ID.test(id) ? { id, short } : null;
}

function isVideoStory(story) {
  const href = storyHref(story);
  if (parseYouTube(href)) return true;
  try {
    const url = new URL(href);
    return url.pathname.split("/").some((seg) => /^videos?$/i.test(seg));
  } catch {
    return false;
  }
}

// The branded tile on every video card: play icon, publisher name, and the
// card's category colour (--cat, set from data-category). No images.
const PLAY_ICON = `<svg class="video-tile-play" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19 15.5v17l14-8.5z" fill="currentColor"/></svg>`;

function videoTileHtml(story, sourceName, href) {
  const yt = parseYouTube(storyHref(story));
  const name = escapeHtml(sourceName);
  const inner = `${PLAY_ICON}<span class="video-tile-text"><span class="video-tile-name">${name}</span><span class="video-tile-hint">${yt ? "Tap to play here" : "Opens at the publisher"}</span></span>`;
  if (yt) {
    return `<div class="video-slot is-yt${yt.short ? " is-short" : ""}"><button type="button" class="video-tile is-youtube" data-yt="${escapeHtml(yt.id)}" data-yt-short="${yt.short ? "true" : "false"}" aria-label="Play video: ${escapeHtml(story.headline)}">${inner}</button></div>`;
  }
  // Same destination as the title and "Watch at": a plain link, same tab. The
  // title link carries the name for screen readers, so the tile is skipped.
  return href
    ? `<div class="video-slot"><a class="video-tile" ${href} tabindex="-1" aria-hidden="true">${inner}</a></div>`
    : `<div class="video-slot"><div class="video-tile" aria-hidden="true">${inner}</div></div>`;
}

// Click to load: the player iframe is created only now. youtube-nocookie.com is
// YouTube's privacy-enhanced embed host. No cookies are needed from us.
function loadYouTubePlayer(button) {
  const id = button.dataset.yt;
  if (!YT_ID.test(id || "")) return;
  const slot = button.closest(".video-slot");
  if (!slot) return;
  const title = (button.getAttribute("aria-label") || "Video").replace(/^Play video: /, "Video player: ");
  const frame = document.createElement("iframe");
  frame.className = "video-frame";
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
  frame.title = title;
  frame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
  frame.setAttribute("allowfullscreen", "");
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  slot.replaceChildren(frame);
  frame.focus();
}

const state = {
  view: readView(),
  data: null,
  category: "All",
  visible: PAGE_SIZE,
  editionsShown: 2,
  // Archived editions (25 Nov 2026): fetched only when Load more gets past
  // the 72-hour feed. archiveShown = archived editions on the page.
  archive: null,
  archiveShown: 0,
  archiveError: false,
  // Auto-load on scroll (6 Dec 2026): one load at a time; the observer exists
  // only while there is something left to load.
  loading: false,
  autoObserver: null,
  // Pull to refresh (installed app only): one refresh at a time.
  refreshing: false,
};

// Auto-load on scroll (6 Dec 2026, Olivier via PM). A 1px sentinel sits just
// above the Load more button. When it is within AUTOLOAD_MARGIN of the
// viewport, the next edition loads through the same path as the button: the
// 72-hour feed first, then the archive. The button stays as the fallback (no
// IntersectionObserver, keyboard users, anyone who prefers to press it).
// Reduced motion keeps auto-load on: loading content is not motion. Only the
// optional fade-in is motion, and CSS drops it under prefers-reduced-motion.
// No analytics, no cookies, no storage: same-origin static files only.
const AUTOLOAD_MARGIN = "600px 0px";
// Editions shown when the page opens (and after a category change): 2
// (8 Dec 2026, PM). Auto-load adds more on scroll.
const OPEN_EDITIONS = 2;
const LOADING_TEXT = "Loading earlier editions";

// Archived editions (25 Nov 2026, Olivier via PM): after the editions in the
// 72-hour feed, Load more goes on into older editions from
// data/archive-editions.json, written by ingest from stories that were
// released and are still released (never pending, failed or pulled), capped
// at 30 days. They sit under an "Earlier editions" divider, each headed
// "Edition · {date}". Same cards; the edition bar never counts them.
const STORIES_URL = "data/stories.json";
const ARCHIVE_URL = "data/archive-editions.json";
const ARCHIVE_DIVIDER = "Earlier editions";

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeUrl(value) {
  try {
    const url = new URL(String(value ?? ""), window.location.href);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    /* ignore invalid */
  }
  return "";
}

// Reader's local calendar date (masthead, "new today"). Was Europe/London.
function ymdLocal(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function relativeTime(iso) {
  if (!iso) return "Date unknown";
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "Date unknown";
  const diffSec = Math.round((then.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const units = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (abs >= size || unit === "minute") {
      return rtf.format(Math.round(diffSec / size), unit);
    }
  }
  return rtf.format(0, "minute");
}

function formatExact(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

function isToday(iso) {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return ymdLocal(d) === ymdLocal(new Date());
}

function currentCategoryFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("category");
  if (!raw || raw.toLowerCase() === "all") return "All";
  return TAXONOMY.find((c) => c.toLowerCase() === raw.toLowerCase()) || "All";
}

function setCategory(category, push) {
  state.category = category;
  state.archiveShown = 0;
  state.visible = PAGE_SIZE;
  state.editionsShown = OPEN_EDITIONS;
  if (push) {
    const url = new URL(window.location.href);
    if (category === "All") url.searchParams.delete("category");
    else url.searchParams.set("category", category);
    history.pushState({ category }, "", url);
  }
  renderFilters();
  renderFeed();
}

// ---------- Daily editions ----------
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

// YYYY-MM-DD of a moment in London time (the edition day).
function siteDay(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SITE_TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

// A story's edition day. Ingest sets story.edition (release day, London). A feed
// without it (older ingest) is treated as one edition, the generated day.
function editionKeyOf(story, data) {
  const k = String(story?.edition || "");
  if (DAY_KEY.test(k)) return k;
  const d = new Date(data?.generated_at);
  return Number.isNaN(d.getTime()) ? "latest" : siteDay(d);
}

// Newest edition first; feed order (ranking) kept inside each; capped.
function buildEditions(data) {
  const byKey = new Map();
  for (const story of data?.stories || []) {
    if (!story || !inView(story)) continue;
    const key = editionKeyOf(story, data);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(story);
  }
  return [...byKey.keys()]
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((key) => ({ key, stories: byKey.get(key).slice(0, EDITION_CAP) }));
}

// Every story the page can show (all editions, after the cap).
function editionStories(data) {
  return buildEditions(data).flatMap((e) => e.stories);
}

function dayFromKey(key) {
  const d = new Date(`${key}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// "Today's edition", "Yesterday's edition", "Thursday's edition".
// "Today's" only when the edition is today's London date, i.e. stories were
// released today (25 Nov 2026, PM). An undated edition is "Latest edition".
function editionName(key, now = new Date()) {
  if (!DAY_KEY.test(key)) return "Latest edition";
  if (key === siteDay(now)) return "Today's edition";
  if (key === siteDay(new Date(now.getTime() - 86400000))) return "Yesterday's edition";
  const d = dayFromKey(key);
  const wd = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(d);
  return `${wd}'s edition`;
}

// "Fri 20 Nov"
function editionDate(key) {
  const d = DAY_KEY.test(key) ? dayFromKey(key) : null;
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

// Edition divider header (10 Dec 2026, Olivier via PM): line 1 is the full
// date, "Tuesday 8 December"; line 2 is the count, "3 stories" / "1 story",
// on its own small muted line. No "edition", no repeated short day. An
// undated edition keeps "Latest edition" on line 1.
function editionHeaderDate(key) {
  const d = DAY_KEY.test(key) ? dayFromKey(key) : null;
  if (!d) return "Latest edition";
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d);
}

function editionHeaderHtml(key, n) {
  return (
    `<span class="edition-heading-date">${escapeHtml(editionHeaderDate(key))}</span>` +
    `<span class="edition-heading-count">${n} ${n === 1 ? "story" : "stories"}</span>`
  );
}

// The story belongs to the view that is showing (Articles or Videos).
function inView(story) {
  return isVideoStory(story) === (state.view === "videos");
}

function categoryCounts(data) {
  const counts = Object.fromEntries(TAXONOMY.map((c) => [c, 0]));
  const stories = data === state.data ? mergedFeedEditions().flatMap((e) => e.stories) : editionStories(data);
  for (const story of stories) {
    if (story && Object.prototype.hasOwnProperty.call(counts, story.category)) {
      counts[story.category] += 1;
    }
  }
  return counts;
}

function isEmptyCategory(category) {
  if (!state.data || category === "All" || state.view !== "articles") return false;
  return (categoryCounts(state.data)[category] || 0) === 0;
}

// Never leave a visitor on an empty category view (e.g. an old ?category= link).
function ensureNonEmptyCategory() {
  if (!isEmptyCategory(state.category)) return false;
  state.category = "All";
  state.visible = PAGE_SIZE;
  state.editionsShown = OPEN_EDITIONS;
  state.archiveShown = 0;
  const url = new URL(window.location.href);
  url.searchParams.delete("category");
  history.replaceState({ category: "All" }, "", url);
  return true;
}

function renderFilters() {
  const nav = $("filters");
  nav.innerHTML = "";
  // Videos view: no chip is hidden, because most videos sit in earlier editions.
  const counts = state.data && state.view === "articles" ? categoryCounts(state.data) : null;
  for (const cat of ["All", ...TAXONOMY]) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = cat;
    btn.setAttribute("aria-pressed", cat === state.category ? "true" : "false");
    btn.dataset.category = cat;
    const empty = Boolean(counts) && cat !== "All" && counts[cat] === 0;
    if (empty) {
      btn.disabled = true;
      btn.setAttribute("aria-disabled", "true");
      btn.setAttribute("aria-label", `${cat}, no stories yet`);
      btn.title = "No stories yet";
      btn.dataset.empty = "true";
      // PM decision 15 Nov: tabs with no stories are hidden, not shown greyed.
      // Kept in the DOM (disabled) so old ?category= links still fall back to All.
      btn.hidden = true;
    } else {
      btn.addEventListener("click", () => setCategory(cat, true));
    }
    nav.appendChild(btn);
  }
}

function uniqueSources(story) {
  const names = [];
  for (const src of story.sources || []) {
    if (src.name && !names.includes(src.name)) names.push(src.name);
  }
  if (!names.length && story.sources?.[0]?.name) names.push(story.sources[0].name);
  return names;
}

function sourceLine(story) {
  const names = uniqueSources(story);
  const count = story.source_count || names.length || 1;
  if (count > 1) return `${count} sources`;
  return names[0] || "Unknown source";
}

function primarySourceName(story) {
  return uniqueSources(story)[0] || "source";
}

const FIGURE_DANGLING = new Set(("while nearly almost about around roughly approximately than and but or nor as " +
  "with of to in on for the a an which that who whom whose when where after before since because more less up " +
  "over under only just some all each by from into at so yet if though although whereas its their his her our " +
  "is are was were be been being has have had not very also even per among between").split(" "));

// Label opens on a bare verb with no subject ("£11m receive in new funding"):
// no figure line (25 Nov 2026, PM). Keep in sync with ingest.FIGURE_BARE_VERB_START.
const FIGURE_BARE_VERB_START = new Set(("receive get give help make take become provide allow enable see reach save protect keep bring build create join serve feed restore attract deliver improve reduce develop").split(" "));

// A figure is kept only when its label says what the number counts or
// measures (26 Nov 2026, SA Design via PM). Keep in sync with
// ingest.FIGURE_COUNT_NOUNS / FIGURE_MONEY_NOUNS / figure_label_counts.
const FIGURE_COUNT_NOUNS = new Set(("people person patient child children kid student pupil family families user customer client product meal home " +
  "house household job worker employee volunteer resident farmer woman women man men girl boy baby babies adult " +
  "member visitor participant doctor nurse teacher species animal bird bear turtle tree plant seed print painting " +
  "image photo story stories town city village country school hospital clinic site bed case death life lives dose " +
  "vaccine pitch lane population year month week day hour minute second ton tonne acre hectare km kilometre " +
  "kilometer mile metre meter foot feet kg kilogram litre liter gallon mw gw kwh watt degree percent point copy book").split(" "));
const FIGURE_MONEY_NOUNS = new Set(("funding fund investment grant budget donation gift prize award raise loan project deal order contract programme " +
  "program scheme cost salary wage fine bond package pledge settlement endowment revenue sales").split(" "));
const FIGURE_MONEY_WINDOW = 4;
const FIGURE_MONEY_RE = /[£$€¥₹]|\b(?:usd|gbp|eur|inr|rs|dollars?|pounds?|euros?|rupees?)\b/i;
const FIGURE_MONEY_WORD_RE = new RegExp("^(?:" + FIGURE_MONEY_RE.source + ")$", "i");
const FIGURE_MONEY_LABEL_LEAD = 2;
const FIGURE_MAGNITUDE = new Set("million billion trillion thousand lakh crore bn mn".split(" "));
// "more than million people": a hedge plus a unit with no number between
// is incomplete (3 Dec 2026, SA Design via PM). Keep in sync with ingest.
const FIGURE_HEDGED_UNIT = /\b(?:more\s+than|over)\s+(?:million|billion|trillion|thousand|lakh|crore|bn|mn)\b/i;

function figureSingular(w) {
  w = w.toLowerCase().replace(/’/g, "'");
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) return w.slice(0, -1);
  return w;
}

function figureNouns(words) {
  const out = new Set();
  for (const w of words) {
    for (const part of [w, ...w.split("-")]) {
      if (part) { out.add(part.toLowerCase()); out.add(figureSingular(part)); }
    }
  }
  return out;
}

function figureLabelCounts(value, label) {
  const words = String(label || "").match(/[A-Za-z][A-Za-z'’-]*/g) || [];
  const has = (nouns, set) => [...nouns].some((w) => set.has(w));
  // A currency word opening the label makes the figure money too (30 Nov 2026).
  if (FIGURE_MONEY_RE.test(value || "") || words.slice(0, FIGURE_MONEY_LABEL_LEAD).some((w) => FIGURE_MONEY_WORD_RE.test(w))) return has(figureNouns(words.slice(0, FIGURE_MONEY_WINDOW)), FIGURE_MONEY_NOUNS);
  const units = String(value || "").match(/[A-Za-z]{2,}/g) || [];
  if (units.some((u) => !FIGURE_MAGNITUDE.has(u.toLowerCase()))) return true;
  return has(figureNouns(words), FIGURE_COUNT_NOUNS);
}


// A stated figure that drops the source's qualifier (e.g. "nearly 280,000
// trees" shown as "280,000") overstates the count. Hide it. The nowrap
// figure-value slot cannot show "nearly 280,000 trees" cleanly (6 Dec 2026).
// Keep in sync with ingest._source_qualifies_figure.
const FIGURE_SOURCE_QUALIFIER = /(?:no\s+more\s+than|no\s+fewer\s+than|no\s+less\s+than|more\s+than|fewer\s+than|less\s+than|at\s+least|up\s+to|nearly|almost|about|around|approximately|roughly|over|under|some|circa)$/i;
function sourceQualifiesFigure(value, text) {
  const val = String(value || "").trim();
  const hay = String(text || "").replace(/\s+/g, " ");
  if (!val || !hay) return false;
  const numbers = val.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) || [];
  const needles = [val, ...numbers];
  const seen = new Set();
  const qual = /([^\w-]|^)(no\s+more\s+than|no\s+fewer\s+than|no\s+less\s+than|more\s+than|fewer\s+than|less\s+than|at\s+least|up\s+to|nearly|almost|about|around|approximately|roughly|over|under|some|circa)$/i;
  for (const needle of needles) {
    const key = String(needle).toLowerCase();
    if (!needle || seen.has(key)) continue;
    seen.add(key);
    const esc = String(needle).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(esc, "ig");
    let m;
    while ((m = re.exec(hay))) {
      const pre = hay.slice(0, m.index).replace(/[\s\u00a0]+$/u, "");
      if (qual.test(pre)) return true;
    }
  }
  return false;
}

function statedImpact(story) {
  const impact = story.impact;
  if (!impact || typeof impact !== "object") return null;
  const value = String(impact.value || "").trim();
  const label = String(impact.label || "").trim();
  if (!value || !label) return null;
  // Guard: never render an invented blank or a label that is just the value
  if (value.length > 24) return null;
  // Incomplete label (ends on a connective or hedge): no figure line (20 Nov 2026).
  const last = (label.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).pop() || "";
  if (FIGURE_DANGLING.has(last.toLowerCase())) return null;
  const first = (label.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || [""])[0];
  if (FIGURE_BARE_VERB_START.has(first.toLowerCase())) return null;
  if (FIGURE_HEDGED_UNIT.test(label)) return null;
  if (!figureLabelCounts(value, label)) return null;
  const source = [story.headline, story.excerpt, story.scoring_summary, story.summary].filter(Boolean).join(" ");
  if (sourceQualifiesFigure(value, source)) return null;
  return { value, label };
}

function imageSrcset(story, isLead) {
  // Optional renditions of the licensed image: [{ url, width }].
  const list = Array.isArray(story.image_url_srcset) ? story.image_url_srcset : [];
  const max = isLead ? IMG_LEAD_MAX : IMG_CARD_MAX;
  const seen = new Set();
  const parts = [];
  for (const entry of list) {
    const url = safeUrl(entry?.url);
    const width = Number(entry?.width);
    if (!url || !Number.isInteger(width) || width <= 0 || width > max || seen.has(width)) continue;
    seen.add(width);
    // Commas and spaces would split a srcset candidate.
    parts.push(`${url.replaceAll(",", "%2C").replaceAll(" ", "%20")} ${width}w`);
  }
  return parts.length >= 2 ? parts.join(", ") : "";
}

// Images: the lead, the rail and the second row get a 16:9 image; the river
// gets a small square thumbnail on roughly every other story (see layoutHtml).
// Licences we may show. No NC (non-commercial) or ND (no-derivatives) terms.
const LICENCE_OK = /^(cc0( 1\.0)?|public domain( mark)?( 1\.0)?|pdm( 1\.0)?|cc by( \d\.\d)?|cc by-sa( \d\.\d)?)$/i;

function text(value) {
  return String(value ?? "").trim();
}

// Contract with ingest: image_url, image_credit, image_licence, and ideally
// image_source_url (+ optional image_provider). Anything missing = no image.
// The old publisher `image` / `image_srcset` fields are ignored on purpose.
function licensedImage(story) {
  const raw = text(story?.image_url);
  const url = raw ? safeUrl(raw) : ""; // an empty string would resolve to the page URL
  const credit = text(story?.image_credit);
  const licence = text(story?.image_licence);
  if (!url || !credit || !LICENCE_OK.test(licence)) return null;
  const sourceRaw = text(story?.image_source_url);
  return {
    url,
    credit,
    licence,
    provider: text(story?.image_provider),
    sourceUrl: sourceRaw ? safeUrl(sourceRaw) : "",
  };
}

function imageUrl(story) {
  return licensedImage(story)?.url || "";
}

// "Illustrative photo: Author / Wikimedia Commons, CC BY-SA 4.0", linked to the source page.
function creditHtml(story) {
  const img = licensedImage(story);
  if (!img) return "";
  const who = escapeHtml(img.provider ? `${img.credit} / ${img.provider}` : img.credit);
  const body = `Illustrative photo: ${who}, ${escapeHtml(img.licence)}`;
  const inner = img.sourceUrl
    ? `<a href="${escapeHtml(img.sourceUrl)}" rel="noopener noreferrer">${body}</a>`
    : body;
  return `<p class="credit">${inner}</p>`;
}

function cardImage(story, isLead, sizes) {
  const src = imageUrl(story);
  if (!src) return "";
  const srcset = imageSrcset(story, isLead);
  const responsive = srcset
    ? ` srcset="${escapeHtml(srcset)}" sizes="${sizes || (isLead ? SIZES_LEAD : SIZES_CARD)}"`
    : "";
  return `<div class="thumb"><img class="thumb-img" src="${escapeHtml(
    src
  )}"${responsive} alt="" width="640" height="360" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>${creditHtml(story)}`;
}

// Reader-facing sentence written at ingest (why_good). Internal keyword
// lists (positivity_reason) are never shown on the card.
const WHY_FALLBACK = "It reports a concrete, positive outcome from the original source.";
function whyGood(story) {
  const text = String(story.why_good || "").trim();
  return text || WHY_FALLBACK;
}

// Same sentence after normalising case, whitespace and punctuation.
function sameSentence(a, b) {
  const norm = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return norm(a) !== "" && norm(a) === norm(b);
}

function whyNoteHtml(story, reasonId) {
  if (!SHOW_WHY_ON_CARDS) return "";
  const text = String(story.why_good || "").trim();
  if (!text || sameSentence(text, story.summary)) return "";
  return `<p class="why-note" id="${reasonId}"><span class="visually-hidden">Why it's good: </span>${escapeHtml(text)}</p>`;
}

// The card's one destination: the publisher's own article (16 Nov 2026: the
// go.html middle page was removed). Absolute http(s) URLs only; otherwise the
// card has no link at all and the title stays plain text. Clicks on the site
// are not counted (the site runs no analytics); email clicks are counted by
// MailerLite's own click tracking.
function absoluteHttpUrl(value) {
  try {
    const url = new URL(String(value ?? "").trim());
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    /* ignore invalid */
  }
  return "";
}

function storyHref(story) {
  return absoluteHttpUrl(story?.link) || absoluteHttpUrl(story?.sources?.[0]?.url);
}

// variant: "lead" | "rail" | "second" | "river". A boolean still works
// (true = lead) so older callers and tests keep their meaning.
function cardHtml(story, variant, opts = {}) {
  if (variant === true) variant = "lead";
  if (!variant) variant = "river";
  const isLead = variant === "lead";
  // Headline-only card (Council, 21 Nov 2026): no clean publisher sentence,
  // so no summary slot and no figure; topic, source, headline, Read at.
  const headlineOnly = !hasSentence(story);
  const impact = headlineOnly ? null : statedImpact(story);
  const sample = story.is_sample
    ? `<span class="pill-sample">Sample</span>`
    : "";
  // Forward-compatible: ingest may add a new_today boolean later. When the
  // field is absent, keep the existing small dot for stories published today.
  const hasNewFlag = typeof story.new_today === "boolean";
  const newTag = story.new_today === true ? `<li class="tag-new">New today</li>` : "";
  const newToday = !hasNewFlag && isToday(story.published_at)
    ? `<span class="new-dot" role="img" title="New today" aria-label="New today"></span>`
    : "";
  const wantsImage = opts.image ?? (variant !== "river");
  const showImage = SHOW_IMAGES && wantsImage && Boolean(imageUrl(story));
  const timeTitle = formatExact(story.published_at);
  const preview = storyHref(story);
  const href = preview ? `href="${escapeHtml(preview)}"` : "";
  const source = escapeHtml(primarySourceName(story));
  const reasonId = `reason-${escapeHtml(story.id)}`;
  // Fixed figure slot: always directly under the headline. With no stated
  // figure nothing is rendered, so there is no empty gap.
  const impactHtml = impact
    ? `<p class="impact figure-slot"><span class="impact-value">${escapeHtml(
        impact.value
      )}</span><span class="impact-label">${escapeHtml(impact.label)}</span></p>`
    : "";
  const leadClass = ` is-${variant}${isLead ? " lead" : ""}`;
  // Title and "Read at" share exactly the same href (and neither sets a
  // target or rel), so clicking either opens the source the same way.
  const headlineHtml = preview
    ? `<a class="title-link" ${href}>${escapeHtml(story.headline)}</a>`
    : escapeHtml(story.headline);
  const video = isVideoStory(story);
  const videoTag = video ? `<li class="tag-video">Video</li>` : "";
  const tileHtml = video ? videoTileHtml(story, primarySourceName(story), href) : "";
  const ytWatch = video ? parseYouTube(storyHref(story)) : null;
  const readHtml = preview
    ? `<a class="read" ${href}>${video ? "Watch" : "Read"} at ${source}&nbsp;<svg class="read-arrow" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2 6h8M7 3l3 3-3 3"/></svg></a>`
    : "";
  const whyHtml = whyNoteHtml(story, reasonId);
  const shareHtml = preview && !story.is_sample ? shareButtonHtml(story, preview) : "";
  return `
    <article class="card${leadClass}" data-testid="story-card" data-category="${escapeHtml(
      story.category
    )}" data-sample="${
      story.is_sample ? "true" : "false"
    }" data-video="${video ? "true" : "false"}"${ytWatch ? ' data-youtube="true"' : ""} data-impact="${impact ? "true" : "false"}" data-headline-only="${headlineOnly ? "true" : "false"}" data-image="${
      showImage ? "true" : "false"
    }">
      ${showImage ? cardImage(story, isLead, variant === "river" ? SIZES_THUMB : variant === "rail" ? "(min-width: 1024px) 340px, (min-width: 720px) calc(100vw - 64px), 80px" : "") : ""}
      <ul class="meta">
        <li class="cat">${escapeHtml(story.category || "World")}${sample}</li>${videoTag}
        <li class="src">${escapeHtml(sourceLine(story))}</li>
        <li class="when">
          <time datetime="${escapeHtml(story.published_at || "")}" title="${escapeHtml(
            timeTitle
          )}">${escapeHtml(relativeTime(story.published_at))}</time>${newToday}
        </li>${newTag}
      </ul>
      <div class="body">
        <h4>${headlineHtml}</h4>
        ${tileHtml}
        ${impactHtml}
        ${headlineOnly ? "" : `<p class="summary">${escapeHtml(story.summary)}</p>`}
        ${whyHtml}
        <div class="card-foot">
          ${readHtml}${ytWatch ? ` <a class="yt-fallback" ${href}>Open on YouTube</a>` : ""}${shareHtml}
        </div>
      </div>
    </article>
  `;
}

// ---- Per-card Share (Q1 2027, staged) ----
// One tap: the system share sheet where there is one, else copy to clipboard
// and show "Link copied" for 2 s. The payload is only the publisher's headline,
// the original article URL (tracking parameters removed, none added) and
// "via The Upside". No analytics, no network call.
const SHARE_SITE_URL = "https://oplante.github.io/the-upside/";
const SHARE_COPIED_MS = 2000;
const TRACKING_PARAM = /^(utm_[a-z_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi|ref_src)$/i;

function cleanShareUrl(value) {
  const href = absoluteHttpUrl(value);
  if (!href) return "";
  const url = new URL(href);
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAM.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

function sharePayload(story) {
  const headline = String(story?.headline || "").trim();
  const url = cleanShareUrl(storyHref(story));
  if (!headline || !url) return null;
  return { title: headline, text: `${headline} — ${url} (via The Upside: ${SHARE_SITE_URL})` };
}

function shareButtonHtml(story, preview) {
  const url = cleanShareUrl(preview);
  if (!url || !String(story.headline || "").trim()) return "";
  return `<button type="button" class="card-share" data-share-title="${escapeHtml(story.headline)}" data-share-url="${escapeHtml(url)}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M8 8l4-4 4 4"/><path d="M6 13v6a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-6"/></svg><span class="card-share-label" aria-live="polite">Share</span><span class="visually-hidden"> this story</span></button>`;
}

function copyText(text) {
  const nav = typeof navigator !== "undefined" ? navigator : null;
  if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
    return nav.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function showShareCopied(btn, ok) {
  const label = btn.querySelector(".card-share-label");
  if (!label) return;
  clearTimeout(btn._shareTimer);
  label.textContent = ok ? "Link copied" : "Couldn't copy";
  btn.classList.add("is-copied");
  btn._shareTimer = setTimeout(() => {
    label.textContent = "Share";
    btn.classList.remove("is-copied");
  }, SHARE_COPIED_MS);
}

async function shareStory(btn) {
  const payload = sharePayload({ headline: btn.dataset.shareTitle, link: btn.dataset.shareUrl });
  if (!payload) return "none";
  const nav = typeof navigator !== "undefined" ? navigator : null;
  if (nav && typeof nav.share === "function") {
    try {
      await nav.share(payload);
      return "shared";
    } catch (err) {
      if (err && err.name === "AbortError") return "cancelled";
      // Share sheet unavailable (e.g. not allowed here): fall back to copy.
    }
  }
  const ok = await copyText(payload.text);
  showShareCopied(btn, ok);
  return ok ? "copied" : "failed";
}

function bindShareButtons() {
  const feed = $("feed");
  if (!feed) return;
  feed.addEventListener("click", (event) => {
    const btn = event.target.closest && event.target.closest("button.card-share");
    if (btn) shareStory(btn);
  });
}
// ---- end per-card Share ----

// Front-page layout: lead + 2-story rail, a second row of 3, the mid-feed
// signup slot (after story SIGNUP_AFTER), then a dense river of the rest.
function hasSentence(story) {
  return String(story.summary || "").trim() !== "";
}

// Lead slot: the highest-ranked card that has a sentence; a headline-only card
// leads only when no card has one. The rest keep their order.
function leadFirst(stories) {
  // no_lead: one-off exclusion from data/lead-exclude.json (still shown, never lead).
  let i = stories.findIndex((s) => hasSentence(s) && !s.no_lead);
  if (i < 0) i = stories.findIndex(hasSentence);
  if (i <= 0) return stories;
  return [stories[i], ...stories.slice(0, i), ...stories.slice(i + 1)];
}

// Category sections: the lead's category first (so the lead stays at the
// top), then the fixed TAXONOMY order, then anything unknown A-Z.
function categorySections(stories) {
  const groups = new Map();
  for (const s of stories) {
    const cat = TAXONOMY.includes(s.category) ? s.category : String(s.category || "World");
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(s);
  }
  const first = stories.length ? (TAXONOMY.includes(stories[0].category) ? stories[0].category : String(stories[0].category || "World")) : null;
  const rest = [...groups.keys()].filter((c) => c !== first).sort((a, b) => {
    const ia = TAXONOMY.indexOf(a), ib = TAXONOMY.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b);
  });
  return (first ? [first, ...rest] : rest).map((cat) => ({ cat, stories: groups.get(cat) }));
}

function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// One edition: cards grouped under category headings (h3; card titles h4).
// opts.lead (default true): the top card with a sentence gets the lead style.
// opts.signup (default true): the one signup slot right after card
// SIGNUP_AFTER, or after the last card when there are fewer.
// opts.key: edition key, used for unique heading ids.
function layoutHtml(stories, opts = {}) {
  const withLead = opts.lead !== false;
  const withSignup = opts.signup !== false;
  const key = slug(opts.key || "latest") || "latest";
  if (withLead) stories = leadFirst(stories);
  const total = stories.length;
  const signupAt = withSignup && total ? Math.min(SIGNUP_AFTER, total) : -1;
  const slot = `<div class="signup-mid-slot" data-signup-slot="mid"></div>`;
  let seen = 0;
  const parts = [];
  for (const section of categorySections(stories)) {
    const id = `cat-${key}-${slug(section.cat)}`;
    const inner = [];
    let river = [];
    const flush = () => {
      if (river.length) inner.push(`<div class="river">${river.join("")}</div>`);
      river = [];
    };
    for (const s of section.stories) {
      seen += 1;
      if (withLead && seen === 1) {
        inner.push(`<div class="front solo">${cardHtml(s, "lead")}</div>`);
      } else {
        river.push(cardHtml(s, "river", { image: false }));
      }
      if (seen === signupAt) {
        flush();
        inner.push(slot);
      }
    }
    flush();
    parts.push(
      `<section class="cat-section" data-category="${escapeHtml(section.cat)}" aria-labelledby="${id}">` +
        `<h3 class="cat-heading" id="${id}">${escapeHtml(section.cat)}</h3>` +
        inner.join("") +
        `</section>`
    );
  }
  return parts.join("");
}

function editionSectionHtml(edition, index, count) {
  const key = slug(edition.key) || "latest";
  const id = `edition-${key}`;
  const name = editionName(edition.key);
  const date = editionDate(edition.key);
  const n = edition.stories.length;
  const label = `${name}${date && name !== "Today's edition" ? ` · ${date}` : ""}`;
  // The top edition's heading is for screen readers (the edition bar shows
  // it); older editions get a visible divider. tabindex lets Load more move
  // focus to the edition it added.
  const heading =
    index === 0
      ? `<h2 class="edition-heading visually-hidden" id="${id}">${escapeHtml(label)}</h2>`
      : `<h2 class="edition-heading" id="${id}" tabindex="-1">${editionHeaderHtml(edition.key, n)}</h2>`;
  return (
    `<section class="edition-block${index === 0 ? " is-latest" : " is-older"}" data-edition="${escapeHtml(edition.key)}" aria-labelledby="${id}">` +
    heading +
    layoutHtml(edition.stories, { lead: index === 0, signup: index === 0, key: edition.key }) +
    `</section>`
  );
}

// Editions for the current category view (editions with nothing in the
// chosen category are skipped).
// Merge at render (10 Dec 2026, PM): an archived edition whose date matches a
// main-feed edition in the same Articles/Videos view is not shown under
// "Earlier editions". Its stories that are not already in the feed (story URL
// dedupe) are appended to the end of that main-feed edition, in archive
// order, and the edition's count includes them. Usual card rules apply
// (headline-only stays headline-only). Render only: no data changes.
function mergedFeedEditions() {
  const feed = buildEditions(state.data);
  if (!state.archive) return feed;
  const feedKeys = new Set(feed.map((e) => e.key));
  const feedUrls = feedStoryUrls();
  const extra = new Map();
  for (const e of state.archive.editions || []) {
    if (!e || !DAY_KEY.test(String(e.key || "")) || !Array.isArray(e.stories) || !feedKeys.has(e.key)) continue;
    const list = extra.get(e.key) || [];
    for (const st of e.stories) {
      if (!st || !inView(st)) continue;
      const k = storyUrlKey(st);
      if (k && feedUrls.has(k)) continue;
      if (k) feedUrls.add(k);
      list.push(st);
    }
    extra.set(e.key, list);
  }
  return feed.map((e) => (extra.get(e.key)?.length ? { key: e.key, stories: [...e.stories, ...extra.get(e.key)] } : e));
}

function visibleEditions() {
  const all = mergedFeedEditions();
  if (state.category === "All") return all;
  return all
    .map((e) => ({ key: e.key, stories: e.stories.filter((s) => s.category === state.category) }))
    .filter((e) => e.stories.length);
}

// ---------- Archived editions ----------
// The feed says how many archived editions exist (data.archive), so Load more
// can show before the archive file is fetched. A sample feed has no archive.
function hasArchive(data = state.data) {
  return Boolean(data && !data.is_sample && data.archive && Number(data.archive.editions) > 0);
}

// Story dedupe at render (10 Dec 2026, PM): under "Earlier editions", hide an
// archived story whose URL (the card link, storyHref) is already in the main
// feed, in the same Articles/Videos view. An archived edition left with no
// stories is hidden; one with some stories left keeps its header and counts
// the remaining stories. If every archived edition is empty, the "Earlier
// editions" divider is not shown (archiveHtml). Render only: no data changes.
function storyUrlKey(story) {
  const href = storyHref(story);
  if (!href) return "";
  try {
    const u = new URL(href);
    u.hash = "";
    return `${u.hostname.toLowerCase().replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return href;
  }
}

function feedStoryUrls() {
  const urls = new Set();
  for (const story of state.data?.stories || []) {
    if (!story || !inView(story)) continue;
    const k = storyUrlKey(story);
    if (k) urls.add(k);
  }
  return urls;
}

function archiveEditions() {
  const feedUrls = feedStoryUrls();
  const feedKeys = new Set(buildEditions(state.data).map((e) => e.key));
  const all = (state.archive?.editions || [])
    .filter((e) => e && DAY_KEY.test(String(e.key || "")) && Array.isArray(e.stories))
    .filter((e) => !feedKeys.has(e.key))
    .map((e) => ({
      key: e.key,
      stories: e.stories
        .filter((s) => s && inView(s) && !feedUrls.has(storyUrlKey(s)))
        .slice(0, EDITION_CAP),
    }))
    .filter((e) => e.stories.length);
  if (state.category === "All") return all;
  return all
    .map((e) => ({ key: e.key, stories: e.stories.filter((s) => s.category === state.category) }))
    .filter((e) => e.stories.length);
}

// More archive to show: unknown until fetched (then it is counted).
function archiveRemaining() {
  if (!hasArchive()) return false;
  if (!state.archive) return true;
  return state.archiveShown < archiveEditions().length;
}

function archiveHeadingId(key) {
  return `archive-${slug(key) || "edition"}`;
}

// "Sunday 22 November" / "3 stories" (two lines, 10 Dec 2026). Facts only: no checked/passed wording.
function archiveSectionHtml(edition) {
  const id = archiveHeadingId(edition.key);
  const n = edition.stories.length;
  return (
    `<section class="edition-block is-older is-archive" data-edition="${escapeHtml(edition.key)}" data-archive="true" aria-labelledby="${id}">` +
    `<h2 class="edition-heading" id="${id}" tabindex="-1">${editionHeaderHtml(edition.key, n)}</h2>` +
    layoutHtml(edition.stories, { lead: false, signup: false, key: `archive-${edition.key}` }) +
    `</section>`
  );
}

function archiveHtml() {
  if (!state.archiveShown) return "";
  const shown = archiveEditions().slice(0, state.archiveShown);
  if (!shown.length) return "";
  return (
    `<div class="archive-divider" id="archive-divider" data-testid="archive-divider" tabindex="-1"><h2 class="archive-divider-text">${ARCHIVE_DIVIDER}</h2></div>` +
    shown.map(archiveSectionHtml).join("")
  );
}

async function fetchArchive() {
  const res = await fetch(ARCHIVE_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load archived editions");
  const data = await res.json();
  return data && Array.isArray(data.editions) ? data : { editions: [] };
}

function renderLoadMore(editions, shownCount) {
  const wrap = $("more-wrap");
  const btn = $("load-more");
  if (!wrap || !btn) return;
  const next = editions[shownCount];
  if (next) {
    wrap.hidden = false;
    const date = editionDate(next.key);
    const name = editionName(next.key);
    btn.textContent = keepDots(`Load more · ${name}${date ? `, ${date}` : ""}`);
    return;
  }
  if (state.archiveError) {
    wrap.hidden = false;
    btn.textContent = keepDots("Load more · Earlier editions (try again)");
    return;
  }
  wrap.hidden = !archiveRemaining();
  if (wrap.hidden) return;
  const nextArchived = state.archive ? archiveEditions()[state.archiveShown] : null;
  btn.textContent = keepDots(nextArchived
    ? `Load more · Edition, ${editionDate(nextArchived.key)}`
    : `Load more · ${ARCHIVE_DIVIDER}`);
}

// Is there another edition to load? For auto-load a failed archive fetch
// does not count (the button offers "try again"; no retry loop on scroll).
function nextEditionAvailable(forAuto = false) {
  if (!state.data) return false;
  if (state.editionsShown < visibleEditions().length) return true;
  if (state.archiveError) return !forAuto;
  return archiveRemaining();
}

function setLoadingState(on) {
  state.loading = on;
  const status = $("load-status");
  if (status) status.textContent = on ? LOADING_TEXT : "";
  const btn = $("load-more");
  if (btn && typeof btn.setAttribute === "function") btn.setAttribute("aria-busy", on ? "true" : "false");
}

// Marks the freshly added edition so CSS may fade it in (auto-load only; a
// keyboard-initiated Load more never animates).
function markNew(html) {
  return html.replace(/<section class="edition-block|<div class="archive-divider/g, (m) => `${m} is-new`);
}

// The one path for Load more and auto-load: the next edition in the 72-hour
// feed, then the archive. opts.auto = triggered by the sentinel: it never
// moves focus and adds the new edition without rebuilding the feed, so a
// reader tabbing through cards keeps their place. The button path keeps the
// full render and moves focus to the heading it added.
// Returns true when an edition was added. A load already in flight is ignored.
async function loadNextEdition(opts = {}) {
  const auto = Boolean(opts.auto);
  if (state.loading) return false;
  if (auto && !nextEditionAvailable(true)) return false;
  setLoadingState(true);
  try {
    const editions = visibleEditions();
    if (state.editionsShown < editions.length) {
      state.editionsShown += 1;
      const added = editions[state.editionsShown - 1];
      renderFeed(auto ? markNew(editionSectionHtml(added, state.editionsShown - 1, editions.length)) : undefined);
      if (!auto) focusHeading($(`edition-${slug(added.key) || "latest"}`));
      return true;
    }
    if (!archiveRemaining() && !state.archiveError) return false;
    if (!state.archive) {
      try {
        state.archive = await fetchArchiveOnce();
        state.archiveError = false;
      } catch {
        state.archiveError = true;
        renderFeed();
        return false;
      }
    }
    const archived = archiveEditions();
    if (state.archiveShown >= archived.length) {
      renderFeed();
      return false;
    }
    state.archiveShown += 1;
    const added = archived[state.archiveShown - 1];
    let fragment;
    if (auto) {
      fragment = archiveSectionHtml(added);
      if (state.archiveShown === 1) {
        fragment = archiveHtml().split('<section class="edition-block')[0] + fragment;
      }
      fragment = markNew(fragment);
    }
    renderFeed(fragment);
    if (!auto) focusHeading($(archiveHeadingId(added.key)));
    return true;
  } finally {
    setLoadingState(false);
  }
}

function focusHeading(heading) {
  if (heading && typeof heading.focus === "function") heading.focus();
}

// ---------- Articles / Videos switch ----------
function renderViewSwitch() {
  const group = $("view-switch");
  if (!group || typeof group.querySelectorAll !== "function") return;
  group.querySelectorAll("button").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.view === state.view ? "true" : "false");
  });
}

// The Videos view opens every archived edition, so the archive file is fetched
// first. A failed fetch is left to the usual "try again" Load more.
// Articles view (10 Dec 2026, PM): fetch the archive in the background after
// the first render, so archived editions dated like a main-feed edition are
// merged into it without waiting for Load more. A full re-render follows.
// Load more / auto-load share the same in-flight fetch (archiveFetch).
let archiveFetch = null;
function fetchArchiveOnce() {
  if (!archiveFetch) {
    archiveFetch = fetchArchive().finally(() => { archiveFetch = null; });
  }
  return archiveFetch;
}

async function prefetchArchiveForMerge(reload = false) {
  if (state.view !== "articles" || !hasArchive()) return;
  if (state.archive && !reload) return;
  try {
    const data = await fetchArchiveOnce();
    state.archive = data;
    state.archiveError = false;
  } catch {
    if (!state.archive) state.archiveError = true;
  }
  renderFilters();
  renderFeed();
}

async function ensureArchiveForVideos() {
  if (state.view !== "videos" || !hasArchive() || state.archive) return;
  try {
    state.archive = await fetchArchiveOnce();
    state.archiveError = false;
  } catch {
    state.archiveError = true;
  }
}

async function setView(view) {
  if (!VIEWS.includes(view) || view === state.view) return;
  state.view = view;
  try {
    window.localStorage.setItem(VIEW_KEY, view);
  } catch {
    /* storage blocked: the choice just is not remembered */
  }
  state.visible = PAGE_SIZE;
  state.editionsShown = OPEN_EDITIONS;
  state.archiveShown = 0;
  renderViewSwitch();
  if (!state.data) return;
  await ensureArchiveForVideos();
  if (state.view !== view) return; // switched again while the archive loaded
  renderFilters();
  renderFeed();
  window.scrollTo(0, 0);
}

// Tap on a YouTube tile (event delegation: cards are re-rendered often).
function bindVideoTiles() {
  const feed = $("feed");
  if (!feed) return;
  feed.addEventListener("click", (event) => {
    const btn = event.target.closest && event.target.closest("button.video-tile[data-yt]");
    if (btn) loadYouTubePlayer(btn);
  });
}

function bindViewSwitch() {
  const group = $("view-switch");
  if (!group) return;
  group.addEventListener("click", (event) => {
    const btn = event.target.closest && event.target.closest("button[data-view]");
    if (btn) setView(btn.dataset.view);
  });
  // Arrow keys move between the two options and select, like a radio group.
  group.addEventListener("keydown", (event) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    const buttons = [...group.querySelectorAll("button")];
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : event.key === "ArrowRight" ? (i + 1) % buttons.length : (i - 1 + buttons.length) % buttons.length;
    buttons[next].focus();
    setView(buttons[next].dataset.view);
  });
  const empty = $("video-empty-back");
  if (empty) empty.addEventListener("click", () => setView("articles"));
}

// Load more button.
function loadMore() {
  return loadNextEdition({ auto: false });
}

function disconnectAutoLoad() {
  if (state.autoObserver) {
    state.autoObserver.disconnect();
    state.autoObserver = null;
  }
}

function onSentinel(entries) {
  if (entries.some((e) => e.isIntersecting)) loadNextEdition({ auto: true });
}

// Arm the sentinel while there is more to load; disconnect at the end.
// Re-observing makes the observer report the current state again, so a
// short page keeps loading until the sentinel is far enough away.
function syncAutoLoad() {
  const sentinel = $("feed-sentinel");
  if (typeof IntersectionObserver !== "function" || !sentinel) return; // button only
  if (!state.data || state.data.is_sample || !nextEditionAvailable(true)) {
    disconnectAutoLoad();
    return;
  }
  if (!state.autoObserver) {
    state.autoObserver = new IntersectionObserver(onSentinel, { rootMargin: AUTOLOAD_MARGIN });
  }
  state.autoObserver.unobserve(sentinel);
  state.autoObserver.observe(sentinel);
}

function visibleStories() {
  const all = state.data?.stories || [];
  if (state.category === "All") return all;
  return all.filter((s) => s.category === state.category);
}

function renderFeed(appendHtml) {
  const feed = $("feed");
  const empty = $("empty");
  const status = $("status");
  const banner = $("sample-banner");
  const data = state.data;
  if (!data) return;

  if (ensureNonEmptyCategory()) renderFilters();
  const editions = visibleEditions();
  // Videos view: every edition that has a video is open (there are few), so
  // nothing hides behind auto-load. Articles view keeps the 2 + auto-load.
  if (state.view === "videos" && !appendHtml) {
    state.editionsShown = editions.length;
    if (state.archive) state.archiveShown = archiveEditions().length;
  }
  state.editionsShown = Math.max(Math.min(OPEN_EDITIONS, editions.length || 1), Math.min(state.editionsShown, editions.length || 1));
  const shownEditions = editions.slice(0, state.editionsShown);
  const archivedShown = state.archiveShown ? archiveEditions().slice(0, state.archiveShown) : [];
  const shownCount = shownEditions.reduce((n, e) => n + e.stories.length, 0) +
    archivedShown.reduce((n, e) => n + e.stories.length, 0);
  banner.hidden = !data.is_sample;

  if (!editions.length) {
    feed.innerHTML = "";
    empty.hidden = false;
    const cat = state.category === "All" ? "today" : state.category;
    empty.textContent =
      state.view === "videos"
        ? state.category === "All"
          ? "No new videos in the last 72 hours."
          : `No new ${state.category} videos in the last 72 hours.`
        : state.category === "All"
        ? "Nothing new in the feed yet today. Check back this afternoon."
        : `Nothing new in ${cat} yet today. Check back this afternoon.`;
    // With archived editions open, the note moves above them (same text).
    const older = archiveHtml();
    if (older) {
      feed.innerHTML = `<p class="empty empty-inline">${escapeHtml(empty.textContent)}</p>` + older;
      empty.hidden = true;
    }
  } else {
    empty.hidden = true;
    if (appendHtml && typeof feed.insertAdjacentHTML === "function") {
      // Auto-load: add only the new edition; the cards already on the page
      // (and any focused link) are left untouched.
      feed.insertAdjacentHTML("beforeend", appendHtml);
    } else {
      feed.innerHTML = shownEditions.map((e, i) => editionSectionHtml(e, i, editions.length)).join("") + archiveHtml();
    }
  }
  // Videos view with nothing to show anywhere: a calm empty state instead.
  const videoEmpty = $("video-empty");
  const noVideos = state.view === "videos" && shownCount === 0;
  if (videoEmpty) {
    videoEmpty.hidden = !noVideos;
    const line = $("video-empty-line");
    if (line) {
      line.textContent = state.category === "All"
        ? "No video stories right now."
        : `No ${state.category} video stories right now.`;
    }
  }
  if (noVideos) empty.hidden = true;
  // The email signup also sits in the Videos view: when no card carries its
  // slot, it goes at the end of the feed.
  if (state.view === "videos" && feed.querySelector && !feed.querySelector('[data-signup-slot="mid"]') &&
      typeof feed.insertAdjacentHTML === "function") {
    feed.insertAdjacentHTML("beforeend", '<div data-signup-slot="mid"></div>');
  }
  renderEditionBar(data);
  renderLoadMore(editions, shownEditions.length);
  placeSignups(feed, shownCount > 0, shownEditions.length >= editions.length && !archiveRemaining());

  // Screen-reader status only; the visible count lives in the edition bar.
  const noun = state.view === "videos"
    ? (shownCount === 1 ? "video" : "videos")
    : (shownCount === 1 ? "story" : "stories");
  status.textContent = `Showing ${shownCount} ${noun} · ${
    state.category === "All" ? "all categories" : state.category
  }`;
  bindThumbFallbacks(feed);
  syncAutoLoad();
}

// "Today's edition · updated 3:30 PM", in the reader's own time zone.
// An older feed says "Latest edition" and keeps its date.
function editionLabel(iso) {
  if (!iso) return "Today's edition";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Today's edition";
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(d);
  if (isToday(iso)) return `Today's edition · updated ${time}`;
  return `Latest edition · updated ${formatExact(iso)}`;
}

// D4 edition bar: "Today's edition · N stories · updated 8:55 AM GMT".
// Facts only. It never claims that stories were checked or passed: no such
// wording exists in this file's output (20 Nov 2026, PM / Roast Room).
// London time; the zone is "GMT" or "BST" for that date (25 Nov 2026, PM).
function siteParts(date) {
  const fmt = (opts) => new Intl.DateTimeFormat("en-US", { timeZone: SITE_TZ, ...opts }).format(date);
  return {
    day: fmt({ year: "numeric", month: "2-digit", day: "2-digit" }),
    time: fmt({ hour: "numeric", minute: "2-digit" }),
    date: fmt({ weekday: "short", day: "numeric", month: "short" }),
    zone: siteZone(date),
  };
}

// "GMT" in winter, "BST" in summer, from the date itself.
function siteZone(date) {
  const part = new Intl.DateTimeFormat("en-GB", { timeZone: SITE_TZ, timeZoneName: "short" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName");
  const z = part ? part.value : "";
  if (z === "GMT" || z === "BST") return z;
  // Engines without the BST abbreviation say "GMT+1".
  return /^(GMT|UTC)\+0?1(:00)?$/.test(z) ? "BST" : "GMT";
}

function latestEditionCount(data) {
  const first = buildEditions(data)[0];
  return first ? first.stories.length : 0;
}

// The top edition's name, count and the feed's update time, as parts:
// { head: "Today's edition · 3 stories · updated ", time: "8:55 AM GMT", tail: "" }.
function editionBarParts(data, now = new Date()) {
  const n = latestEditionCount(data);
  const count = `${n} ${n === 1 ? "story" : "stories"}`;
  const d = new Date(data && data.generated_at);
  if (!data || Number.isNaN(d.getTime())) return { head: `Latest edition · ${count}`, time: "", tail: "" };
  const latest = buildEditions(data)[0];
  // No stories: no edition to name, so never "Today's" (25 Nov 2026, PM).
  if (!latest) {
    const p = siteParts(d);
    const when = p.day === siteParts(now).day ? "" : `${p.date}, `;
    return { head: `Latest edition · ${count} · updated ${when}`, time: `${p.time} ${p.zone}`, tail: "" };
  }
  const key = latest.key;
  const name = editionName(key, now);
  const label = name === "Today's edition" ? name : `${name}${DAY_KEY.test(key) ? ` · ${editionDate(key)}` : ""}`;
  const p = siteParts(d);
  const when = p.day === siteParts(now).day ? "" : `${p.date}, `;
  return { head: `${label} · ${count} · updated ${when}`, time: `${p.time} ${p.zone}`, tail: "" };
}

// Plain text (screen readers, tests).
function editionBarText(data, now = new Date()) {
  const p = editionBarParts(data, now);
  return `${p.head}${p.time}${p.tail}`;
}

// The time and its zone sit in one no-wrap span, so "AM GMT" never breaks
// onto a line of its own. No copy change.
function editionBarHtml(data, now = new Date()) {
  const p = editionBarParts(data, now);
  const time = p.time ? `<span class="nowrap">${escapeHtml(p.time)}</span>` : "";
  return `${escapeHtml(keepDots(p.head))}${time}${escapeHtml(keepDots(p.tail))}`;
}

function editionNote(data) {
  const n = latestEditionCount(data);
  return n > 0 && n < SHORT_EDITION_UNDER ? SHORT_EDITION_NOTE : "";
}

// Videos view: facts only. Every video story the page can reach, in all editions.
function videosBarText() {
  const n = visibleEditions().reduce((t, e) => t + e.stories.length, 0) +
    (state.archive ? archiveEditions().reduce((t, e) => t + e.stories.length, 0) : 0);
  return n === 0
    ? "Video stories · none right now"
    : `Video stories · ${n} ${n === 1 ? "video" : "videos"} · each opens at the publisher`;
}

function renderEditionBar(data) {
  const bar = $("edition-bar");
  const note = $("edition-note");
  if (bar) {
    if (data && data.is_sample) bar.textContent = "Sample feed, not live news.";
    else if (state.view === "videos") bar.textContent = videosBarText();
    else bar.innerHTML = editionBarHtml(data);
  }
  if (note) {
    const t = data && !data.is_sample && state.view === "articles" ? editionNote(data) : "";
    note.textContent = t;
    note.hidden = !t;
  }
}

// Signup copies are built once from <template id="signup-template"> and moved
// into place after every render, so typed input and the confirmation message
// survive filter changes. Ids get a per-copy suffix and stay unique.
const signups = { mid: null };

function buildSignup(slot, suffix) {
  const tpl = $("signup-template");
  if (!tpl || typeof tpl.innerHTML !== "string" || !tpl.innerHTML.includes("__S__")) return null;
  if (typeof document.createElement !== "function") return null;
  const holder = document.createElement("div");
  holder.innerHTML = tpl.innerHTML.replaceAll("__S__", suffix).replaceAll("__SLOT__", slot).trim();
  return holder.firstElementChild || null;
}

function placeSignups(feed, hasStories, atEnd) {
  // One form only, id "signup-end" (the masthead and footer link to it).
  if (!signups.mid) signups.mid = buildSignup("end", "-end");
  const midSlot = feed.querySelector ? feed.querySelector('[data-signup-slot="mid"]') : null;
  if (signups.mid && midSlot && midSlot.replaceWith) midSlot.replaceWith(signups.mid);
  const end = $("feed-end");
  if (end) end.hidden = !hasStories;
  const note = $("feed-end-note");
  if (note) note.hidden = !(hasStories && atEnd);
  // End-of-archive line (8 Dec 2026, PM): only when archived editions were
  // shown. With no archive (or none for this category) the note keeps
  // "Next edition tomorrow."
  const line = $("feed-end-line");
  if (line) {
    line.textContent = state.archiveShown > 0
      ? "You've reached the start of the archive. New stories arrive through the day."
      : "Next edition tomorrow.";
  }
}

function bindThumbFallbacks(root) {
  if (!root || typeof root.querySelectorAll !== "function") return;
  root.querySelectorAll("img.thumb-img").forEach((img) => {
    // A missing or broken image is removed so the card falls back to its
    // text layout with no empty box.
    const fail = () => {
      const thumb = img.closest(".thumb");
      const card = img.closest(".card");
      if (thumb) thumb.classList.add("is-fallback");
      const credit = card && card.querySelector(".credit");
      if (credit) credit.remove();
      if (card) card.dataset.image = "false";
    };
    img.addEventListener("error", fail);
    if (img.complete && img.naturalWidth === 0) fail();
  });
}

function setDateline() {
  const el = $("dateline");
  // Reader's local date (no fixed time zone).
  el.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

// ---- Pull to refresh (preview, installed app only, 10 Dec 2026) ----
// Runs only when the page is opened as the installed app (display-mode:
// standalone, or navigator.standalone on iOS). In a normal browser tab the
// browser's own pull-to-refresh is left alone and none of this is attached.
// A pull counts only when it starts with the page scrolled to the very top,
// is one finger, and is mostly vertical. Past PTR.threshold the release
// fetches the feed again (no-store, cache-busting query; the service worker
// passes that request straight to the network) and re-renders in place: the
// Articles/Videos view, the chosen category and the page position stay put.
const PTR = { threshold: 70, max: 110, resistance: 0.65, lock: 10, noteMs: 3500, restY: 52 };

function isStandaloneApp() {
  try {
    if (window.navigator.standalone === true) return true;
    return Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  } catch (err) {
    return false;
  }
}

function clockTime(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

function pageScrollTop() {
  return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
}

// Fetches the feed again and re-renders in place. Resolves "ok", "fail" or
// "busy" (a refresh is already running). A failed or malformed answer leaves
// the page as it was.
async function refreshFeed() {
  if (state.refreshing) return "busy";
  state.refreshing = true;
  try {
    const res = await fetch(`${STORIES_URL}?refresh=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("refresh failed");
    const data = await res.json();
    if (!data || !Array.isArray(data.stories)) throw new Error("refresh: unexpected data");
    const unchanged = JSON.stringify(data) === JSON.stringify(state.data);
    // A playing video is not torn down when nothing new arrived.
    const playing = Boolean(document.querySelector("#feed iframe.video-frame"));
    state.data = data;
    if (!(unchanged && playing)) {
      if (data.is_sample) $("edition-label").textContent = "Sample feed, not live news.";
      await ensureArchiveForVideos();
      ensureNonEmptyCategory();
      renderFilters();
      renderFeed();
    }
    return "ok";
  } catch (err) {
    return "fail";
  } finally {
    state.refreshing = false;
  }
}

function initPullToRefresh() {
  if (!isStandaloneApp()) return null;
  const root = document.documentElement;
  root.classList.add("ptr-on"); // CSS: overscroll-behavior-y: contain
  const el = document.createElement("div");
  el.className = "ptr";
  el.innerHTML =
    '<div class="ptr-pill">' +
    '<svg class="ptr-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 5v13M6 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<svg class="ptr-spin" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 4a8 8 0 1 1-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
    '<span class="ptr-hint" aria-hidden="true"></span>' +
    '<span class="ptr-live" role="status" aria-live="polite"></span>' +
    "</div>";
  document.body.appendChild(el);
  const hint = el.querySelector(".ptr-hint");
  const live = el.querySelector(".ptr-live");
  const g = { phase: "idle", x: 0, y: 0, dist: 0, hideTimer: 0 };

  function paint(dist) {
    g.dist = dist;
    const progress = Math.min(1, dist / PTR.threshold);
    el.style.setProperty("--ptr-y", `${Math.round(dist)}px`);
    el.style.setProperty("--ptr-o", String(Math.min(1, progress * 1.4)));
    el.style.setProperty("--ptr-r", `${Math.round(progress * 180)}deg`);
    el.classList.toggle("is-ready", dist >= PTR.threshold);
    hint.textContent = dist >= PTR.threshold ? "Release to refresh" : "Pull to refresh";
  }
  function show(cls) {
    clearTimeout(g.hideTimer);
    el.classList.remove("is-pulling", "is-ready", "is-refreshing", "is-note", "is-error");
    if (cls) el.classList.add(...cls.split(" "));
  }
  function rest() {
    // Slide away; the text stays until the slide is done.
    el.classList.remove("is-pulling", "is-ready", "is-refreshing", "is-note", "is-error");
    el.style.setProperty("--ptr-y", "0px");
    el.style.setProperty("--ptr-o", "0");
    g.dist = 0;
    g.hideTimer = setTimeout(() => { hint.textContent = ""; live.textContent = ""; }, 450);
  }
  function note(text, error) {
    show("is-note" + (error ? " is-error" : ""));
    hint.textContent = "";
    live.textContent = text;
    el.style.setProperty("--ptr-y", `${PTR.restY}px`);
    el.style.setProperty("--ptr-o", "1");
    g.hideTimer = setTimeout(rest, PTR.noteMs);
  }
  async function run() {
    g.phase = "refreshing";
    show("is-refreshing");
    hint.textContent = "";
    live.textContent = "Refreshing";
    el.style.setProperty("--ptr-y", `${PTR.restY}px`);
    el.style.setProperty("--ptr-o", "1");
    const result = await refreshFeed();
    g.phase = "idle";
    if (result === "ok") note(`Updated ${clockTime(new Date())}`, false);
    else if (result === "fail") note("Couldn't refresh", true);
    else rest();
  }
  function cancel() {
    if (g.phase === "pull") rest();
  }

  function onStart(e) {
    if (g.phase === "refreshing" || state.refreshing) { g.phase = "ignored"; return; }
    if (e.touches.length !== 1 || pageScrollTop() > 0) { cancel(); g.phase = "ignored"; return; }
    g.phase = "pending";
    g.x = e.touches[0].clientX;
    g.y = e.touches[0].clientY;
  }
  function onMove(e) {
    if (g.phase !== "pending" && g.phase !== "pull") return;
    if (e.touches.length !== 1 || pageScrollTop() > 0) { cancel(); g.phase = "ignored"; return; }
    const dx = e.touches[0].clientX - g.x;
    const dy = e.touches[0].clientY - g.y;
    if (g.phase === "pending") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < PTR.lock) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) { g.phase = "ignored"; return; } // scroll or horizontal swipe
      g.phase = "pull";
      show("is-pulling");
    }
    if (e.cancelable) e.preventDefault(); // stops the rubber-band while pulling
    paint(dy <= 0 ? 0 : Math.min(PTR.max, dy * PTR.resistance));
  }
  function onEnd(e) {
    if (g.phase === "pull") {
      if (g.dist >= PTR.threshold) run();
      else { g.phase = "idle"; rest(); }
      return;
    }
    if (g.phase === "pending" || (g.phase === "ignored" && e.touches.length === 0)) g.phase = "idle";
  }
  function onCancel() {
    if (g.phase === "pull") { g.phase = "idle"; rest(); } else if (g.phase !== "refreshing") g.phase = "idle";
  }
  document.addEventListener("touchstart", onStart, { passive: true });
  // The one non-passive listener: it must be able to stop the bounce, and it
  // cancels the default only once a downward pull from the top is under way.
  document.addEventListener("touchmove", onMove, { passive: false });
  document.addEventListener("touchend", onEnd, { passive: true });
  document.addEventListener("touchcancel", onCancel, { passive: true });
  return { el, g };
}
// ---- end pull to refresh ----

async function init() {
  setDateline();
  initPullToRefresh();
  state.category = currentCategoryFromUrl();
  renderViewSwitch();
  bindViewSwitch();
  bindVideoTiles();
  bindShareButtons();
  renderFilters();
  $("filters").addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const buttons = [...$("filters").querySelectorAll("button:not(:disabled)")];
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % buttons.length
        : (index - 1 + buttons.length) % buttons.length;
    buttons[next].focus();
  });
  const more = $("load-more");
  if (more && typeof more.addEventListener === "function") more.addEventListener("click", loadMore);
  try {
    const res = await fetch(STORIES_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load data/stories.json");
    state.data = await res.json();
    // The masthead keeps its static label; the count lives in the edition bar.
    if (state.data.is_sample) $("edition-label").textContent = "Sample feed, not live news.";
    await ensureArchiveForVideos();
    ensureNonEmptyCategory();
    renderFilters();
    renderFeed();
    prefetchArchiveForMerge();
  } catch (err) {
    $("status").textContent = "The feed is temporarily unavailable. Please try again soon.";
    $("empty").hidden = false;
    $("empty").textContent = "Stories could not be loaded just now.";
  }
}

window.addEventListener("popstate", () => {
  state.category = currentCategoryFromUrl();
  state.visible = PAGE_SIZE;
  state.editionsShown = OPEN_EDITIONS;
  state.archiveShown = 0;
  ensureNonEmptyCategory();
  renderFilters();
  renderFeed();
});

init();
