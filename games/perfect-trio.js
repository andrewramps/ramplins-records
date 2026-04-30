import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

const modeLabel = document.getElementById("modeLabel");
const pointsLabel = document.getElementById("pointsLabel");
const streakLabel = document.getElementById("streakLabel");

const mediumButton = document.getElementById("mediumButton");
const hardButton = document.getElementById("hardButton");
const newPuzzleButton = document.getElementById("newPuzzleButton");
const statsButton = document.getElementById("statsButton");

const criteriaList = document.getElementById("criteriaList");
const selectedAlbums = document.getElementById("selectedAlbums");
const albumSearch = document.getElementById("albumSearch");
const albumSuggestions = document.getElementById("albumSuggestions");
const gameMessage = document.getElementById("gameMessage");
const submitButton = document.getElementById("submitButton");

const resultModal = document.getElementById("resultModal");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalButton = document.getElementById("modalButton");
const showGeneratedButton = document.getElementById("showgeneratedButton");

let albums = [];
let mode = "medium";
let criteria = [];
let selected = [];
let generatedSolution = [];
let currentStreak = Number(localStorage.getItem(`perfect_trio_current_streak_${user.id}`)) || 0;
let puzzleStarted = false;

const mediumPoints = { 1: 10, 2: 7, 3: 4 };
const hardPoints = { 1: 25, 2: 18, 3: 12, 4: 7 };

function getMaxAlbumsAllowed() {
  return mode === "hard" ? 4 : 3;
}

function getTargetSolutionSize() {
  return mode === "hard" ? 3 : 2;
}

function getCriterionCount() {
  return mode === "hard" ? 7 : 5;
}

function safeValue(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function normalise(value) {
  return String(value || "").toLowerCase().trim();
}

function shuffle(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function getGenres(album) {
  return [album.genre_1, album.genre_2, album.genre_3].filter(Boolean).map(normalise);
}

function getDecade(year) {
  const num = Number(year);
  if (!Number.isFinite(num)) return "";
  return `${Math.floor(num / 10) * 10}s`;
}

async function fetchAlbums() {
  const { data, error } = await supabase
    .from("albums")
    .select("id, album, artist, year, rating, genre_1, genre_2, genre_3, nationality, umbrella_artist")
    .not("album", "is", null)
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    gameMessage.textContent = "Could not load albums.";
    return;
  }

  albums = (data || []).filter((album) => album.album && album.artist);

  if (!albums.length) {
    gameMessage.textContent = "No albums found for this account.";
    return;
  }

  createPuzzle();
}

function albumMatchesCriterion(album, criterion) {
  const value = normalise(criterion.value);

  if (criterion.type === "artist") return normalise(album.artist) === value;
  if (criterion.type === "year") return String(album.year) === String(criterion.value);
  if (criterion.type === "decade") return getDecade(album.year) === criterion.value;
  if (criterion.type === "genre") return getGenres(album).includes(value);
  if (criterion.type === "nationality") return normalise(album.nationality) === value;
  if (criterion.type === "rating") return String(album.rating) === String(criterion.value);
  if (criterion.type === "umbrella") return normalise(album.umbrella_artist) === value;
  if (criterion.type === "has_umbrella") return !!album.umbrella_artist;
  if (criterion.type === "missing_genre_3") return !album.genre_3;

  return false;
}

function getSatisfiedCriteria(albumSet) {
  return criteria.map((criterion) => ({
    ...criterion,
    satisfied: albumSet.some((album) => albumMatchesCriterion(album, criterion))
  }));
}

function allCriteriaSatisfied(albumSet) {
  return getSatisfiedCriteria(albumSet).every((criterion) => criterion.satisfied);
}

function buildCriteriaFromAlbum(album) {
  const albumCriteria = [];

  if (album.year) {
    albumCriteria.push({
      type: "year",
      value: String(album.year),
      label: `Include an album from ${album.year}`
    });

    const decade = getDecade(album.year);
    if (decade) {
      albumCriteria.push({
        type: "decade",
        value: decade,
        label: `Include an album from the ${decade}`
      });
    }
  }

  [album.genre_1, album.genre_2, album.genre_3]
    .filter(Boolean)
    .forEach((genre) => {
      albumCriteria.push({
        type: "genre",
        value: String(genre),
        label: `Include ${genre}`
      });
    });

  if (album.nationality) {
    albumCriteria.push({
      type: "nationality",
      value: String(album.nationality),
      label: `Include a nationality: ${album.nationality}`
    });
  }

  if (album.rating) {
    albumCriteria.push({
      type: "rating",
      value: String(album.rating),
      label: `Include a rating of ${album.rating}`
    });
  }

  if (album.umbrella_artist) {
    albumCriteria.push({
      type: "umbrella",
      value: String(album.umbrella_artist),
      label: `Include umbrella artist: ${album.umbrella_artist}`
    });
  }

  if (!album.genre_3) {
    albumCriteria.push({
      type: "missing_genre_3",
      value: "yes",
      label: "Include an album with no Genre 3"
    });
  }

  return albumCriteria;
}

function dedupeCriteria(criteriaPool) {
  const seen = new Set();

  return criteriaPool.filter((criterion) => {
    const key = `${criterion.type}|||${criterion.value}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

function pickCriteriaWithYearLimit(criteriaPool, criterionCount) {
  const picked = [];
  let yearConstraintCount = 0;

  for (const criterion of shuffle(criteriaPool)) {
    const isYearConstraint = criterion.type === "year" || criterion.type === "decade";

    if (isYearConstraint && yearConstraintCount >= 2) continue;

    picked.push(criterion);

    if (isYearConstraint) yearConstraintCount += 1;

    if (picked.length === criterionCount) return picked;
  }

  return picked;
}

function createPuzzle() {
  resultModal.classList.add("hidden");
  showGeneratedButton.classList.add("hidden");

  selected = [];
  puzzleStarted = false;
  criteria = [];
  generatedSolution = [];

  albumSearch.value = "";
  albumSuggestions.classList.add("hidden");
  albumSuggestions.innerHTML = "";
  gameMessage.textContent = "";

  const solutionSize = getTargetSolutionSize();
  const criterionCount = getCriterionCount();

  let attempts = 0;

  while (attempts < 200) {
    attempts += 1;

    const candidateSolution = shuffle(albums).slice(0, solutionSize);
    const criteriaPool = dedupeCriteria(
      candidateSolution.flatMap((album) => buildCriteriaFromAlbum(album))
    );

    const pickedCriteria = pickCriteriaWithYearLimit(criteriaPool, criterionCount);

    if (pickedCriteria.length !== criterionCount) continue;

    const everyAlbumUseful = candidateSolution.every((album) =>
      pickedCriteria.some((criterion) => albumMatchesCriterion(album, criterion))
    );

    if (!everyAlbumUseful) continue;

    criteria = pickedCriteria;
    generatedSolution = candidateSolution;

    renderAll();
    return;
  }

  gameMessage.textContent = "Could not generate a fair puzzle. Try again.";
  renderAll();
}

function getPointsForAlbumCount(count) {
  const table = mode === "medium" ? mediumPoints : hardPoints;
  return table[count] || 0;
}

function renderCriteria() {
  const satisfied = getSatisfiedCriteria(selected);

  criteriaList.innerHTML = satisfied
    .map((criterion) => `
      <div class="criterion-pill ${criterion.satisfied ? "is-complete" : ""}">
        <span>${criterion.satisfied ? "✓" : "×"}</span>
        <strong>${safeValue(criterion.label)}</strong>
      </div>
    `)
    .join("");
}

function renderSelected() {
  if (!selected.length) {
    selectedAlbums.innerHTML = `<div class="empty-selected">No albums selected yet.</div>`;
    return;
  }

  selectedAlbums.innerHTML = selected
    .map((album) => `
      <article class="selected-card">
        <h3>${safeValue(album.album)}</h3>
        <p>${safeValue(album.artist)} · ${safeValue(album.year)}</p>
        <button type="button" data-remove-id="${album.id}">Remove</button>
      </article>
    `)
    .join("");
}

function renderStats() {
  const pointsTable = mode === "medium" ? mediumPoints : hardPoints;

  modeLabel.textContent = mode === "medium" ? "Medium" : "Hard";

  pointsLabel.innerHTML =
    mode === "medium"
      ? `
        <span class="points-breakdown">
          <span>1 album: ${pointsTable[1]}</span>
          <span>2 albums: ${pointsTable[2]}</span>
          <span>3 albums: ${pointsTable[3]}</span>
        </span>
      `
      : `
        <span class="points-breakdown">
          <span>1 album: ${pointsTable[1]}</span>
          <span>2 albums: ${pointsTable[2]}</span>
          <span>3 albums: ${pointsTable[3]}</span>
          <span>4 albums: ${pointsTable[4]}</span>
        </span>
      `;

  streakLabel.textContent = currentStreak;
  mediumButton.classList.toggle("is-active", mode === "medium");
  hardButton.classList.toggle("is-active", mode === "hard");
}

function renderAll() {
  renderCriteria();
  renderSelected();
  renderStats();
}

function renderSuggestions() {
  const query = normalise(albumSearch.value);

  if (query.length < 2) {
    albumSuggestions.classList.add("hidden");
    albumSuggestions.innerHTML = "";
    return;
  }

  const selectedIds = new Set(selected.map((album) => String(album.id)));

  const matches = albums
    .filter((album) => !selectedIds.has(String(album.id)))
    .filter((album) =>
      normalise(album.album).includes(query) ||
      normalise(album.artist).includes(query)
    )
    .slice(0, 12);

  if (!matches.length) {
    albumSuggestions.classList.add("hidden");
    albumSuggestions.innerHTML = "";
    return;
  }

  albumSuggestions.innerHTML = matches
    .map((album) => `
      <button type="button" class="suggestion-item" data-id="${album.id}">
        ${safeValue(album.album)} — ${safeValue(album.artist)}
      </button>
    `)
    .join("");

  albumSuggestions.classList.remove("hidden");
}

function addAlbum(albumId) {
  const maxAlbums = getMaxAlbumsAllowed();

  if (selected.length >= maxAlbums) {
    gameMessage.textContent = `You can only use up to ${maxAlbums} albums.`;
    return;
  }

  const album = albums.find((item) => String(item.id) === String(albumId));

  if (!album) {
    gameMessage.textContent = "Could not find that album.";
    return;
  }

  if (selected.some((item) => String(item.id) === String(album.id))) {
    gameMessage.textContent = "That album is already selected.";
    return;
  }

  selected.push(album);
  puzzleStarted = true;
  albumSearch.value = "";
  albumSuggestions.classList.add("hidden");
  albumSuggestions.innerHTML = "";
  gameMessage.textContent = "";

  renderAll();
}

async function saveResult(result, pointsEarned) {
  const payload = {
    user_id: user.id,
    mode,
    result,
    criteria_count: criteria.length,
    albums_used: selected.length || null,
    generated_albums_used: generatedSolution?.length || null,
    points_earned: pointsEarned,
    max_possible_points: getPointsForAlbumCount(
      generatedSolution?.length || getMaxAlbumsAllowed()
    ),
    selected_albums: selected.map((album) => ({
      album: album.album,
      artist: album.artist,
      year: album.year
    })),
    generated_albums: (generatedSolution || []).map((album) => ({
      album: album.album,
      artist: album.artist,
      year: album.year
    })),
    criteria
  };

  const { data, error } = await supabase
    .from("perfect_trio_results")
    .insert(payload)
    .select();

  if (error) {
    console.error("Perfect Trio save failed:", error);
    gameMessage.textContent = `Save failed: ${error.message}`;
    return;
  }

  console.log("Perfect Trio saved:", data);
}

function formatAlbumList(albumSet) {
  return albumSet
    .map((album) => `<li><strong>${safeValue(album.album)}</strong> — ${safeValue(album.artist)} (${safeValue(album.year)})</li>`)
    .join("");
}

async function submitPuzzle() {
  if (!selected.length) {
    gameMessage.textContent = "Choose at least one album.";
    return;
  }

  const won = allCriteriaSatisfied(selected);
  puzzleStarted = false;

  if (won) {
    currentStreak += 1;
  } else {
    currentStreak = 0;
  }

  localStorage.setItem(`perfect_trio_current_streak_${user.id}`, String(currentStreak));

  const pointsEarned = won ? getPointsForAlbumCount(selected.length) : 0;

  await saveResult(won ? "Win" : "Loss", pointsEarned);

  resultModal.classList.remove("hidden");
  modalTitle.textContent = won ? "Playlist complete" : "Not quite";

  const generatedCount = generatedSolution?.length || getMaxAlbumsAllowed();
  const wasgenerated = won && selected.length === generatedCount;

  modalMessage.innerHTML = `
    <div class="modal-stats">
      <div>
        <strong>${pointsEarned}</strong>
        <span>Points</span>
      </div>
      <div>
        <strong>${selected.length}</strong>
        <span>Albums used</span>
      </div>
      <div>
        <strong>${generatedCount}</strong>
        <span>generated</span>
      </div>
    </div>

    <p class="modal-answer">
      ${
        won
          ? wasgenerated
            ? `Excellent. You found an generated ${selected.length}-album solution.`
            : `You solved it, but there was a more efficient ${generatedCount}-album solution.`
          : `This playlist did not satisfy every criterion.`
      }
    </p>

    <h3>Your playlist</h3>
    <ul class="solution-list">${formatAlbumList(selected)}</ul>

    <div id="generatedSolutionArea" class="generated-area hidden">
      <h3>Generated solution</h3>
      <ul class="solution-list">${formatAlbumList(generatedSolution || [])}</ul>
    </div>
  `;

  showGeneratedButton.classList.toggle("hidden", wasgenerated || !generatedSolution.length);
  modalButton.textContent = "Play again";
  modalButton.onclick = createPuzzle;
}

function calculateModeStats(rows, targetMode) {
  const modeRows = rows.filter((row) => row.mode === targetMode);
  const wins = modeRows.filter((row) => row.result === "Win");

  return {
    played: modeRows.length,
    winPercent: modeRows.length
      ? Math.round((wins.length / modeRows.length) * 100)
      : 0,
    totalPoints: modeRows.reduce(
      (sum, row) => sum + Number(row.points_earned || 0),
      0
    ),
    oneAlbum: wins.filter((row) => Number(row.albums_used) === 1).length,
    twoAlbums: wins.filter((row) => Number(row.albums_used) === 2).length,
    threeAlbums: wins.filter((row) => Number(row.albums_used) === 3).length,
    fourAlbums: wins.filter((row) => Number(row.albums_used) === 4).length
  };
}

async function getTrioStats() {
  const { data, error } = await supabase
    .from("perfect_trio_results")
    .select("mode, result, points_earned, albums_used")
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    return {
      medium: calculateModeStats([], "medium"),
      hard: calculateModeStats([], "hard")
    };
  }

  const rows = data || [];

  return {
    medium: calculateModeStats(rows, "medium"),
    hard: calculateModeStats(rows, "hard")
  };
}

function renderStatsBlock(title, stats) {
  return `
    <div class="stats-mode-block">
      <h3>${title}</h3>

      <div class="modal-stats">
        <div>
          <strong>${stats.played}</strong>
          <span>Played</span>
        </div>

        <div>
          <strong>${stats.winPercent}</strong>
          <span>Win %</span>
        </div>

        <div>
          <strong>${stats.totalPoints}</strong>
          <span>Points</span>
        </div>
      </div>

      <div class="modal-stats">
        <div>
          <strong>${stats.oneAlbum}</strong>
          <span>1 album wins</span>
        </div>

        <div>
          <strong>${stats.twoAlbums}</strong>
          <span>2 album wins</span>
        </div>

        <div>
          <strong>${stats.threeAlbums}</strong>
          <span>3 album wins</span>
        </div>

        <div>
          <strong>${stats.fourAlbums}</strong>
          <span>4 album wins</span>
        </div>
      </div>
    </div>
  `;
}

async function showStats() {
  const stats = await getTrioStats();

  resultModal.classList.remove("hidden");
  modalTitle.textContent = "Perfect Trio Stats";
  showGeneratedButton.classList.add("hidden");

  modalMessage.innerHTML = `
    ${renderStatsBlock("Medium", stats.medium)}
    ${renderStatsBlock("Hard", stats.hard)}
  `;

  modalButton.textContent = "Back";
  modalButton.onclick = () => resultModal.classList.add("hidden");
}

albumSearch.addEventListener("input", renderSuggestions);

albumSuggestions.addEventListener("click", (event) => {
  const button = event.target.closest(".suggestion-item");
  if (!button) return;
  addAlbum(button.dataset.id);
});

selectedAlbums.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-id]");
  if (!button) return;

  selected = selected.filter((album) => String(album.id) !== String(button.dataset.removeId));
  renderAll();
});

mediumButton.addEventListener("click", () => {
  mode = "medium";
  createPuzzle();
});

hardButton.addEventListener("click", () => {
  mode = "hard";
  createPuzzle();
});

newPuzzleButton.addEventListener("click", async () => {
  if (puzzleStarted && selected.length > 0) {
    const confirmed = confirm("Start a new puzzle? This will count as a failed game.");

    if (!confirmed) return;

    currentStreak = 0;
    localStorage.setItem(`perfect_trio_current_streak_${user.id}`, String(currentStreak));

    await saveResult("Loss", 0);
  }

  createPuzzle();
});

submitButton.addEventListener("click", submitPuzzle);
statsButton.addEventListener("click", showStats);

showGeneratedButton.addEventListener("click", () => {
  document.getElementById("generatedSolutionArea")?.classList.remove("hidden");
  showGeneratedButton.classList.add("hidden");
});

resultModal.addEventListener("click", (event) => {
  if (event.target === resultModal) {
    resultModal.classList.add("hidden");
  }
});

document.addEventListener("click", (event) => {
  const insideSearch = event.target.closest(".album-search-wrap");

  if (!insideSearch) {
    albumSuggestions.classList.add("hidden");
  }
});

fetchAlbums();