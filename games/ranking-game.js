import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

/* =========================
   SUPABASE SETUP
========================= */
const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

/* =========================
   DOM
========================= */
const yearFilter = document.getElementById("yearFilter");
const genreFilter = document.getElementById("genreFilter");
const artistFilter = document.getElementById("artistFilter");
const nationalityFilter = document.getElementById("nationalityFilter");

const loadPoolButton = document.getElementById("loadPoolButton");
const resetFiltersButton = document.getElementById("resetFiltersButton");
const clearCurrentButton = document.getElementById("clearCurrentButton");
const saveRankingButton = document.getElementById("saveRankingButton");

const poolSummary = document.getElementById("poolSummary");
const filtersPreview = document.getElementById("filtersPreview");
const saveMessage = document.getElementById("saveMessage");

const contendersList = document.getElementById("contendersList");
const rankedList = document.getElementById("rankedList");

const contendersCount = document.getElementById("contendersCount");
const rankedCount = document.getElementById("rankedCount");

const poolSizeStat = document.getElementById("poolSizeStat");
const rankLimitStat = document.getElementById("rankLimitStat");
const rankedCountStat = document.getElementById("rankedCountStat");

const rankingNameInput = document.getElementById("rankingName");
const rankingNotesInput = document.getElementById("rankingNotes");

const toggleSaveFormButton = document.getElementById("toggleSaveFormButton");
const closeSaveFormButton = document.getElementById("closeSaveFormButton");
const savePanel = document.getElementById("savePanel");

/* =========================
   STATE
========================= */
let allAlbums = [];
let currentPool = [];
let ranked = [];
let removed = [];
let rankLimit = 0;
let draggedRankIndex = null;

const LOCAL_STORAGE_KEY = `ramplins_saved_rankings_${user.id}`;

/* =========================
   HELPERS
========================= */
function safeText(value) {
  return value == null || value === "" ? "Unknown" : String(value);
}

function getAlbumTitle(album) {
  return safeText(album.album || album.title || album.name);
}

function getArtistName(album) {
  return safeText(album.artist);
}

function getAlbumYear(album) {
  return safeText(album.year);
}

function getAlbumGenre(album) {
  if (album.genre) return safeText(album.genre);

  const possibleGenres = [album.genre_1, album.genre_2, album.genre_3]
    .filter(Boolean)
    .join(", ");

  return possibleGenres || "Unknown";
}

function getNationality(album) {
  return safeText(album.nationality);
}

function getAlbumId(album) {
  return String(album.id);
}

function getSavedRankings() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)) || [];
  } catch (error) {
    console.error("Could not parse saved rankings.", error);
    return [];
  }
}

function setSavedRankings(rankings) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rankings));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function currentFiltersObject() {
  return {
    year: yearFilter.value,
    genre: genreFilter.value,
    artist: artistFilter.value,
    nationality: nationalityFilter.value
  };
}

function currentFiltersLabel() {
  const parts = [];
  const filters = currentFiltersObject();

  if (filters.year) parts.push(`Year: ${filters.year}`);
  if (filters.genre) parts.push(`Genre: ${filters.genre}`);
  if (filters.artist) parts.push(`Artist: ${filters.artist}`);
  if (filters.nationality) parts.push(`Nationality: ${filters.nationality}`);

  return parts.length ? parts.join(" | ") : "None selected";
}

function uniqueSortedValues(values) {
  return [...new Set(values.filter(Boolean).map(String))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
  );
}

/* =========================
   LOAD ALBUMS
========================= */
async function fetchAlbums() {
  try {
    const { data, error } = await supabase
      .from("albums")
      .select("*")
      .eq("user_id", user.id)
      .order("artist", { ascending: true });

    if (error) throw error;

    allAlbums = data || [];
    populateFilterOptions();
  } catch (error) {
    console.error("Error loading albums:", error);
    poolSummary.textContent =
      "Could not load albums. Check your Supabase key and album field names.";
  }
}

function populateSelect(selectEl, values, defaultLabel) {
  if (!selectEl) return;

  selectEl.innerHTML = `<option value="">${defaultLabel}</option>`;

  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    selectEl.appendChild(option);
  });
}

function populateFilterOptions() {
  const years = uniqueSortedValues(allAlbums.map((album) => album.year));

  const genres = uniqueSortedValues(
    allAlbums.flatMap((album) => {
      const raw = [];
      if (album.genre) raw.push(album.genre);
      if (album.genre_1) raw.push(album.genre_1);
      if (album.genre_2) raw.push(album.genre_2);
      if (album.genre_3) raw.push(album.genre_3);
      return raw;
    })
  );

  const artists = uniqueSortedValues(allAlbums.map((album) => album.artist));
  const nationalities = uniqueSortedValues(allAlbums.map((album) => album.nationality));

  populateSelect(yearFilter, years, "All years");
  populateSelect(genreFilter, genres, "All genres");
  populateSelect(artistFilter, artists, "All artists");
  populateSelect(nationalityFilter, nationalities, "All nationalities");
}

/* =========================
   FILTER LOGIC
========================= */
function albumMatchesGenre(album, selectedGenre) {
  if (!selectedGenre) return true;

  const albumGenres = [album.genre, album.genre_1, album.genre_2, album.genre_3]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());

  return albumGenres.includes(String(selectedGenre).toLowerCase());
}

function filterAlbums() {
  const filters = currentFiltersObject();

  return allAlbums.filter((album) => {
    const yearMatch = !filters.year || String(album.year) === String(filters.year);
    const artistMatch = !filters.artist || String(album.artist) === filters.artist;
    const nationalityMatch =
      !filters.nationality || String(album.nationality) === filters.nationality;
    const genreMatch = albumMatchesGenre(album, filters.genre);

    return yearMatch && artistMatch && nationalityMatch && genreMatch;
  });
}

function loadPool() {
  currentPool = filterAlbums();
  ranked = [];
  removed = [];
  rankLimit = Math.min(currentPool.length, 20);

  filtersPreview.textContent = currentFiltersLabel();

  if (currentPool.length === 0) {
    poolSummary.textContent = "No albums found for those filters.";
  } else if (currentPool.length < 20) {
    poolSummary.textContent = `${currentPool.length} albums found. Rank all available albums.`;
  } else {
    poolSummary.textContent = `${currentPool.length} albums found. Build your Top 20 from this pool.`;
  }

  saveMessage.textContent = "";
  renderAll();
}

/* =========================
   MOVE ALBUMS
========================= */
function addToRanked(albumId) {
  const album = currentPool.find((item) => getAlbumId(item) === albumId);
  if (!album) return;

  if (ranked.some((item) => getAlbumId(item) === albumId)) return;
  if (removed.some((item) => getAlbumId(item) === albumId)) return;

  if (ranked.length >= rankLimit) {
    saveMessage.textContent = `Your ranking is full. This list can contain ${rankLimit} album${rankLimit === 1 ? "" : "s"}.`;
    return;
  }

  ranked.push(album);
  saveMessage.textContent = "";
  renderAll();
}

function removeFromContention(albumId) {
  const album = currentPool.find((item) => getAlbumId(item) === albumId);
  if (!album) return;

  if (removed.some((item) => getAlbumId(item) === albumId)) return;

  removed.push(album);
  renderAll();
}

function restoreAlbum(albumId) {
  removed = removed.filter((item) => getAlbumId(item) !== albumId);
  renderAll();
}

function sendBackToPool(albumId) {
  ranked = ranked.filter((item) => getAlbumId(item) !== albumId);
  renderAll();
}

function moveRankedUp(index) {
  if (index <= 0 || index >= ranked.length) return;
  [ranked[index - 1], ranked[index]] = [ranked[index], ranked[index - 1]];
  renderAll();
}

function moveRankedDown(index) {
  if (index < 0 || index >= ranked.length - 1) return;
  [ranked[index + 1], ranked[index]] = [ranked[index], ranked[index + 1]];
  renderAll();
}

/* =========================
   RENDER
========================= */
function buildAlbumCard(album, options = {}) {
  const {
    rankedPosition = null,
    showAdd = false,
    showRemove = false,
    showRestore = false,
    showSendBack = false,
    showMoveUp = false,
    showMoveDown = false,
    rankedIndex = null,
    removedState = false,
    draggable = false
  } = options;

  const card = document.createElement("article");
  card.className = `album-card${rankedPosition ? " ranked-card" : ""}${removedState ? " is-removed" : ""}`;

  if (draggable) {
    card.setAttribute("draggable", "true");
    card.dataset.index = String(rankedIndex);
  }

  let actionsHtml = "";

  const dragHandleHtml = rankedPosition
    ? `<span class="drag-handle" aria-hidden="true">⋮⋮</span>`
    : "";

  if (showAdd) {
    actionsHtml += `<button class="small-btn-accent" data-action="add" data-id="${getAlbumId(album)}">Add to top list</button>`;
  }

  if (showRemove) {
    actionsHtml += `<button class="small-btn-danger" data-action="remove" data-id="${getAlbumId(album)}">Remove</button>`;
  }

  if (showRestore) {
    actionsHtml += `<button class="small-btn" data-action="restore" data-id="${getAlbumId(album)}">Restore</button>`;
  }

  if (showSendBack) {
    actionsHtml += `<button class="small-btn" data-action="send-back" data-id="${getAlbumId(album)}">Back to pool</button>`;
  }

  if (showMoveUp) {
    actionsHtml += `<button class="small-btn" data-action="up" data-index="${rankedIndex}">↑ Up</button>`;
  }

  if (showMoveDown) {
    actionsHtml += `<button class="small-btn" data-action="down" data-index="${rankedIndex}">↓ Down</button>`;
  }

  card.innerHTML = `
    ${rankedPosition ? `<div class="rank-number">${rankedPosition}</div>` : ""}
    <h4 class="album-title">${escapeHtml(getAlbumTitle(album))}</h4>
    <p class="album-meta">
      <strong>${escapeHtml(getArtistName(album))}</strong><br>
      ${escapeHtml(getAlbumYear(album))} · ${escapeHtml(getAlbumGenre(album))}<br>
      ${escapeHtml(getNationality(album))}
    </p>
    <div class="card-footer">
      ${dragHandleHtml}
      <div class="card-actions">${actionsHtml}</div>
    </div>
  `;

  return card;
}

function renderEmptyState(container, message) {
  container.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function renderContenders() {
  contendersList.innerHTML = "";

  if (!currentPool.length) {
    renderEmptyState(contendersList, "No albums in this pool yet.");
    return;
  }

  const rankedIds = new Set(ranked.map((album) => getAlbumId(album)));
  const removedIds = new Set(removed.map((album) => getAlbumId(album)));

  currentPool.forEach((album) => {
    const albumId = getAlbumId(album);

    if (rankedIds.has(albumId)) return;

    const isRemoved = removedIds.has(albumId);

    contendersList.appendChild(
      buildAlbumCard(album, {
        showAdd: !isRemoved,
        showRemove: !isRemoved,
        showRestore: isRemoved,
        removedState: isRemoved
      })
    );
  });
}

function renderRanked() {
  rankedList.innerHTML = "";

  if (!ranked.length) {
    renderEmptyState(rankedList, "No albums ranked yet.");
    return;
  }

  ranked.forEach((album, index) => {
    rankedList.appendChild(
      buildAlbumCard(album, {
        rankedPosition: index + 1,
        showSendBack: true,
        showMoveUp: index > 0,
        showMoveDown: index < ranked.length - 1,
        rankedIndex: index,
        draggable: true
      })
    );
  });

  attachDragEvents();
}

function renderStats() {
  const availablePoolCount = currentPool.length - ranked.length;

  contendersCount.textContent = availablePoolCount;
  rankedCount.textContent = ranked.length;

  if (poolSizeStat) poolSizeStat.textContent = currentPool.length;
  if (rankLimitStat) rankLimitStat.textContent = rankLimit;
  if (rankedCountStat) rankedCountStat.textContent = ranked.length;

  filtersPreview.textContent = currentFiltersLabel();
}

function openSavePanel() {
  if (savePanel) savePanel.classList.add("is-open");
}

function closeSavePanel() {
  if (savePanel) savePanel.classList.remove("is-open");
}

function toggleSavePanel() {
  if (savePanel) savePanel.classList.toggle("is-open");
}

function renderAll() {
  renderContenders();
  renderRanked();
  renderStats();
}

/* =========================
   DRAG AND DROP
========================= */
function attachDragEvents() {
  const cards = rankedList.querySelectorAll(".album-card[draggable='true']");

  cards.forEach((card) => {
    card.addEventListener("dragstart", (event) => {
      draggedRankIndex = Number(card.dataset.index);
      card.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(draggedRankIndex));
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      draggedRankIndex = null;
    });

    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    });

    card.addEventListener("drop", (event) => {
      event.preventDefault();

      const targetIndex = Number(card.dataset.index);
      const sourceIndex =
        draggedRankIndex !== null
          ? draggedRankIndex
          : Number(event.dataTransfer.getData("text/plain"));

      if (
        Number.isNaN(sourceIndex) ||
        Number.isNaN(targetIndex) ||
        sourceIndex === targetIndex
      ) {
        return;
      }

      const movedAlbum = ranked[sourceIndex];
      ranked.splice(sourceIndex, 1);
      ranked.splice(targetIndex, 0, movedAlbum);

      renderAll();
    });
  });
}

/* =========================
   SAVE
========================= */
function saveCurrentRanking() {
  if (!currentPool.length) {
    saveMessage.textContent = "Load a pool before saving.";
    return;
  }

  if (!rankingNameInput.value.trim()) {
    saveMessage.textContent = "Please enter a ranking name.";
    return;
  }

  if (!ranked.length) {
    saveMessage.textContent = "Rank at least one album before saving.";
    return;
  }

  const rankings = getSavedRankings();

  const payload = {
    id: crypto.randomUUID(),
    userId: user.id,
    name: rankingNameInput.value.trim(),
    notes: rankingNotesInput.value.trim(),
    savedAt: new Date().toLocaleString(),
    filters: currentFiltersObject(),
    filtersLabel: currentFiltersLabel(),
    poolSize: currentPool.length,
    rankLimit,
    ranked: ranked.map((album, index) => ({
      position: index + 1,
      albumId: getAlbumId(album),
      album: getAlbumTitle(album),
      artist: getArtistName(album),
      year: getAlbumYear(album),
      genre: getAlbumGenre(album),
      nationality: getNationality(album)
    })),
    removed: removed.map((album) => ({
      albumId: getAlbumId(album),
      album: getAlbumTitle(album),
      artist: getArtistName(album)
    }))
  };

  rankings.push(payload);
  setSavedRankings(rankings);

  saveMessage.textContent = `Saved "${payload.name}".`;
  closeSavePanel();
}

/* =========================
   CLEAR
========================= */
function clearCurrentRanking() {
  currentPool = [];
  ranked = [];
  removed = [];
  rankLimit = 0;

  rankingNameInput.value = "";
  rankingNotesInput.value = "";
  poolSummary.textContent = "No pool loaded yet.";
  filtersPreview.textContent = "None selected";
  saveMessage.textContent = "";

  renderAll();
}

/* =========================
   EVENTS
========================= */
loadPoolButton?.addEventListener("click", loadPool);

resetFiltersButton?.addEventListener("click", () => {
  yearFilter.value = "";
  genreFilter.value = "";
  artistFilter.value = "";
  nationalityFilter.value = "";
  filtersPreview.textContent = "None selected";
});

clearCurrentButton?.addEventListener("click", clearCurrentRanking);
saveRankingButton?.addEventListener("click", saveCurrentRanking);

contendersList?.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "add") addToRanked(id);
  if (action === "remove") removeFromContention(id);
  if (action === "restore") restoreAlbum(id);
});

rankedList?.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;
  const index = Number(button.dataset.index);

  if (action === "send-back") sendBackToPool(id);
  if (action === "up") moveRankedUp(index);
  if (action === "down") moveRankedDown(index);
});

toggleSaveFormButton?.addEventListener("click", toggleSavePanel);
closeSaveFormButton?.addEventListener("click", closeSavePanel);

/* =========================
   INIT
========================= */
fetchAlbums().then(() => {
  renderAll();
});