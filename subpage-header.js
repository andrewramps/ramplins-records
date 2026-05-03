import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

initHeader();

async function initHeader() {
  const currentPage = document.body.dataset.page;

  if (currentPage) {
    const activeLink = document.querySelector(`.site-header [data-page="${currentPage}"]`);
    if (activeLink) activeLink.classList.add("active");

    if (["games", "saved", "randomiser"].includes(currentPage)) {
      const moreButton = document.querySelector(".site-header .dropdown-toggle");
      if (moreButton) moreButton.classList.add("active");
    }
  }

  createLevelBadge();
  setupBingoPopup();
  await loadLevelBadge();
}
function createLevelBadge() {
  const headerInner = document.querySelector(".header-inner");
  if (!headerInner || document.getElementById("globalLevelBadge")) return;

  const badge = document.createElement("div");
  badge.id = "globalLevelBadge";
  badge.className = "global-level-badge";

  badge.innerHTML = `
  <button id="globalLevelButton" class="global-level-button" type="button">
    <svg class="level-ring" viewBox="0 0 64 64">
      <circle class="level-ring-bg" cx="32" cy="32" r="28"></circle>
      <circle id="levelRingProgress" class="level-ring-progress" cx="32" cy="32" r="28"></circle>
    </svg>

    <span class="level-ring-text">
      <small>LVL</small>
      <strong id="globalLevelNumber">1</strong>
    </span>
  </button>

  <div id="bingoChallengePopup" class="bingo-challenge-popup hidden">
    <div class="bingo-popup-xp">
      <span>Level Progress</span>
      <strong id="globalLevelProgress">0/50</strong>
    </div>

    <div class="bingo-popup-header">
      <h3>Monthly Bingo</h3>
      <button id="closeBingoPopup" type="button">×</button>
    </div>

    <div id="bingoChallengeList" class="bingo-challenge-list">
      Loading...
    </div>
  </div>
`;

  headerInner.appendChild(badge);
  console.log("Level badge created");
}

function setupBingoPopup() {
  const levelButton = document.getElementById("globalLevelButton");
  const bingoPopup = document.getElementById("bingoChallengePopup");
  const closeBingoPopup = document.getElementById("closeBingoPopup");

  levelButton?.addEventListener("click", async (event) => {
    event.stopPropagation();

    bingoPopup.classList.toggle("hidden");

    if (!bingoPopup.classList.contains("hidden")) {
      await loadBingoChallengePopup();
    }
  });

  closeBingoPopup?.addEventListener("click", (event) => {
    event.stopPropagation();
    bingoPopup.classList.add("hidden");
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest("#globalLevelBadge")) {
      bingoPopup?.classList.add("hidden");
    }
  });
}

async function loadBingoChallengePopup() {
  const list = document.getElementById("bingoChallengeList");
  if (!list) return;

  list.innerHTML = "Loading...";

  const { data: board, error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (boardError || !board) {
    list.innerHTML = `<p>No active bingo board found.</p>`;
    return;
  }

  const { data: squares, error: squaresError } = await supabase
    .from("monthly_bingo_squares")
    .select("challenge_text, completed, square_index")
    .eq("user_id", user.id)
    .eq("board_id", board.id)
    .eq("completed", false)
    .order("square_index", { ascending: true });

  if (squaresError) {
    list.innerHTML = `<p>Could not load bingo challenges.</p>`;
    return;
  }

  if (!squares.length) {
    list.innerHTML = `<p>All bingo challenges completed 🎉</p>`;
    return;
  }

  list.innerHTML = squares
    .map(
      (square) => `
        <div class="bingo-popup-item">
          <span>${square.square_index + 1}</span>
          <p>${square.challenge_text}</p>
        </div>
      `
    )
    .join("");
}

async function fetchPoints(tableName, columnName) {
  const { data, error } = await supabase
    .from(tableName)
    .select(columnName)
    .eq("user_id", user.id);

  if (error) {
    console.warn(`Could not load ${tableName}:`, error.message);
    return 0;
  }

  return (data || []).reduce((sum, row) => {
    return sum + Number(row[columnName] || 0);
  }, 0);
}

async function loadLevelBadge() {
  const [
    albumlePoints,
    guessYearPoints,
    higherLowerPoints,
    bingoPoints,
    perfectTrioPoints
  ] = await Promise.all([
    fetchPoints("albumle_results", "points_earned"),
    fetchPoints("guess_year_results", "points_earned"),
    fetchPoints("higher_lower_results", "points_earned"),
    fetchPoints("monthly_bingo_boards", "points_earned"),
    fetchPoints("perfect_trio_results", "points_earned")
  ]);

  const totalPoints =
    albumlePoints +
    guessYearPoints +
    higherLowerPoints +
    bingoPoints +
    perfectTrioPoints;

function xpForLevel(level) {
  return Math.round(50 * Math.pow(level, 1.5));
}

function calculateLevel(totalPoints) {
  let level = 1;
  let pointsRemaining = totalPoints;

  while (pointsRemaining >= xpForLevel(level)) {
    pointsRemaining -= xpForLevel(level);
    level++;
  }

  return {
    level,
    progress: pointsRemaining,
    needed: xpForLevel(level)
  };
}

const levelData = calculateLevel(totalPoints);

document.getElementById("globalLevelNumber").textContent = levelData.level;
document.getElementById("globalLevelProgress").textContent =
  `${levelData.progress}/${levelData.needed}`;

const ring = document.getElementById("levelRingProgress");
const radius = 25;
const circumference = 2 * Math.PI * radius;
const percentage = levelData.progress / levelData.needed;

ring.style.strokeDasharray = circumference;
ring.style.strokeDashoffset = circumference - percentage * circumference;

if (ring) {
  ring.style.strokeDasharray = circumference;
  ring.style.strokeDashoffset = circumference - percentage * circumference;
}

} // closes loadLevelBadge()

const backButton = document.querySelector(".back-button");

if (backButton) {
  backButton.addEventListener("click", () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = "index.html";
    }
  });
}