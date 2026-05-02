import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

/* =========================
   SUPABASE SETUP
========================= */
const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

console.log("ALBUMS USER:", user, userError);

if (userError || !user) {
  window.location.replace("login.html");
}

/* =========================
   DOM
========================= */
const albumsGrid = document.getElementById("albumsGrid");
const searchInput = document.getElementById("searchInput");
const genreFilter1 = document.getElementById("genreFilter1");
const genreFilter2 = document.getElementById("genreFilter2");
const matchMode = document.getElementById("matchMode");
const resetFiltersButton = document.getElementById("resetFiltersButton");
const resultsCount = document.getElementById("resultsCount");
const emptyState = document.getElementById("emptyState");

const addAlbumButton = document.getElementById("addAlbumButton");
const addAlbumModal = document.getElementById("addAlbumModal");
const addAlbumForm = document.getElementById("addAlbumForm");
const closeAddAlbumBtn = document.getElementById("closeAddAlbumBtn");
const cancelAddAlbumBtn = document.getElementById("cancelAddAlbumBtn");
const albumModalTitle = document.getElementById("albumModalTitle");
const saveAlbumBtn = document.getElementById("saveAlbumBtn");

const addGenreButton = document.getElementById("addGenreButton");
const addGenreModal = document.getElementById("addGenreModal");
const addGenreForm = document.getElementById("addGenreForm");
const closeAddGenreBtn = document.getElementById("closeAddGenreBtn");
const cancelAddGenreBtn = document.getElementById("cancelAddGenreBtn");
const genreNameInput = document.getElementById("genreName");

const albumInput = document.getElementById("album");
const artistInput = document.getElementById("artist");
const nationalityInput = document.getElementById("nationality");
const yearInput = document.getElementById("year");
const infoInput = document.getElementById("info");
const ratingInput = document.getElementById("rating");
const genre1Select = document.getElementById("genre_1");
const genre2Select = document.getElementById("genre_2");
const genre3Select = document.getElementById("genre_3");

let albums = [];
let genres = [];
let editingAlbumId = null;

/* =========================
   HELPERS
========================= */
function toTitleCase(text) {
  if (!text) return "";

  return String(text)
    .toLowerCase()
    .replace(/(^|[\s([{"/-])([a-z])/g, (match, prefix, char) => {
      return prefix + char.toUpperCase();
    });
}

function toUpperCaseText(text) {
  if (!text) return "";
  return String(text).toUpperCase();
}

function normaliseText(value) {
  return String(value ?? "").trim();
}

function normaliseArtistKey(value) {
  return normaliseText(value).toUpperCase();
}

function parseNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;

  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function buildUmbrellaLookup(rows) {
  const lookup = new Map();

  (rows || []).forEach((row) => {
    const albumId = Number(row.album_id);
    const umbrellaName = normaliseText(row.umbrella_name);

    if (!Number.isFinite(albumId) || !umbrellaName) return;

    if (!lookup.has(albumId)) {
      lookup.set(albumId, []);
    }

    if (!lookup.get(albumId).includes(umbrellaName)) {
      lookup.get(albumId).push(umbrellaName);
    }
  });

  return lookup;
}

async function fetchUmbrellas() {
  const { data, error } = await supabase
    .from("umbrella_artists")
    .select("album_id, umbrella_name")
    .eq("user_id", user.id);

  if (error) {
    console.error("Error loading umbrella artists:", error);
    return new Map();
  }

  return buildUmbrellaLookup(data);
}

function getAlbumFormData() {
  const ratingValue = ratingInput?.value.trim() ?? "";
  const yearValue = yearInput?.value.trim() ?? "";

  return {
    album: normaliseText(albumInput?.value),
    artist: toUpperCaseText(artistInput?.value),
    nationality: normaliseText(nationalityInput?.value) || null,
    year: yearValue === "" ? null : Number(yearValue),
    info: normaliseText(infoInput?.value) || null,
    genre_1: normaliseText(genre1Select?.value) || null,
    genre_2: normaliseText(genre2Select?.value) || null,
    genre_3: normaliseText(genre3Select?.value) || null,
    rating: ratingValue === "" ? null : Number(ratingValue)
  };
}

function getAlbumRatingKey(album) {
  if (album.id !== undefined && album.id !== null && album.id !== "") {
    return `album-rating-${user.id}-${album.id}`;
  }

  const artistPart = String(album.artist || "unknown").trim().toLowerCase();
  const albumPart = String(album.album || "unknown").trim().toLowerCase();

  return `album-rating-${user.id}-${artistPart}-${albumPart}`;
}

function getSavedRating(album) {
  const stored = localStorage.getItem(getAlbumRatingKey(album));
  const parsed = parseNumberOrNull(stored);

  return parsed ?? 0;
}

function saveRatingLocally(album, rating) {
  localStorage.setItem(getAlbumRatingKey(album), String(rating));
}

function normaliseAlbum(row) {
  const genre1 = normaliseText(row.genre_1);
  const genre2 = normaliseText(row.genre_2);
  const genre3 = normaliseText(row.genre_3);

  return {
    id: row.id,
    album: toTitleCase(row.album ?? ""),
    artist: toUpperCaseText(row.artist ?? ""),
    year: row.year ?? "",
    nationality: row.nationality ?? "",
    info: row.info ?? "",
    rating: row.rating ?? null,
    genre_1: genre1,
    genre_2: genre2,
    genre_3: genre3,
    genres: [genre1, genre2, genre3].filter((genre) => genre !== ""),
    umbrellas: Array.isArray(row.umbrellas) ? row.umbrellas : []
  };
}

/* =========================
   FILTERS / MODALS
========================= */
function resetFilters() {
  if (searchInput) searchInput.value = "";
  if (genreFilter1) genreFilter1.value = "all";
  if (genreFilter2) genreFilter2.value = "none";
  if (matchMode) matchMode.value = "or";

  updateAlbumsView();
}

function resetModalToAddMode() {
  editingAlbumId = null;

  if (albumModalTitle) albumModalTitle.textContent = "Add Album";
  if (saveAlbumBtn) saveAlbumBtn.textContent = "Save Album";
}

function openAddAlbumModal() {
  resetModalToAddMode();
  addAlbumForm?.reset();
  addAlbumModal?.classList.remove("hidden");
}

function closeAddAlbumModal() {
  addAlbumModal?.classList.add("hidden");
  addAlbumForm?.reset();
  resetModalToAddMode();
}

function openEditAlbumModal(albumId) {
  const album = albums.find((item) => String(item.id) === String(albumId));
  if (!album) return;

  editingAlbumId = album.id;

  if (albumModalTitle) albumModalTitle.textContent = "Edit Album";
  if (saveAlbumBtn) saveAlbumBtn.textContent = "Update Album";

  if (albumInput) albumInput.value = album.album || "";
  if (artistInput) artistInput.value = album.artist || "";
  if (nationalityInput) nationalityInput.value = album.nationality || "";
  if (yearInput) yearInput.value = album.year || "";
  if (infoInput) infoInput.value = album.info || "";
  if (ratingInput) ratingInput.value = album.rating ?? "";
  if (genre1Select) genre1Select.value = album.genre_1 || "";
  if (genre2Select) genre2Select.value = album.genre_2 || "";
  if (genre3Select) genre3Select.value = album.genre_3 || "";

  addAlbumModal?.classList.remove("hidden");
}

function openAddGenreModal() {
  addGenreForm?.reset();
  addGenreModal?.classList.remove("hidden");
}

function closeAddGenreModal() {
  addGenreModal?.classList.add("hidden");
  addGenreForm?.reset();
}

/* =========================
   GENRES
========================= */
function populateGenreFilter() {
  if (!genreFilter1 || !genreFilter2) return;

  genreFilter1.innerHTML = `<option value="all">All genres</option>`;
  genreFilter2.innerHTML = `<option value="none">None</option>`;

  genres.forEach((genre) => {
    const option1 = document.createElement("option");
    option1.value = genre.name;
    option1.textContent = genre.name;

    const option2 = document.createElement("option");
    option2.value = genre.name;
    option2.textContent = genre.name;

    genreFilter1.appendChild(option1);
    genreFilter2.appendChild(option2);
  });
}

function populateGenreDropdowns() {
  [genre1Select, genre2Select, genre3Select].forEach((select) => {
    if (!select) return;

    const currentValue = select.value;
    select.innerHTML = `<option value="">Select genre</option>`;

    genres.forEach((genre) => {
      const option = document.createElement("option");
      option.value = genre.name;
      option.textContent = genre.name;
      select.appendChild(option);
    });

    select.value = currentValue || "";
  });
}

async function fetchGenres() {
  const { data, error } = await supabase
    .from("genres")
    .select("id, name")
    .order("name", { ascending: true });

  if (error) {
    console.error("Error loading genres:", error);
    return;
  }

  genres = (data || []).map((row) => ({
    id: row.id,
    name: toTitleCase(row.name)
  }));

  populateGenreFilter();
  populateGenreDropdowns();
}

async function saveGenreFromModal() {
  const genreName = toTitleCase(normaliseText(genreNameInput?.value));

  if (!genreName) {
    alert("Please enter a genre name.");
    return;
  }

  const { error } = await supabase
    .from("genres")
    .insert([{ name: genreName }]);

  if (error) {
    console.error("Error adding genre:", error);
    alert(`There was an error adding the genre: ${error.message}`);
    return;
  }

  closeAddGenreModal();
  await fetchGenres();
}

/* =========================
   RENDERING
========================= */
function createRatingHTML(album) {
  const effectiveRating = parseNumberOrNull(album.rating) ?? getSavedRating(album);

  let starsHTML = "";

  for (let i = 1; i <= 5; i += 1) {
    starsHTML += `
      <button
        class="rating-star ${i <= effectiveRating ? "active" : ""}"
        type="button"
        data-rating="${i}"
        aria-label="Rate ${i} star${i > 1 ? "s" : ""}"
      >
        ★
      </button>
    `;
  }

  return `
    <div class="album-rating">
      ${starsHTML}
      <span class="rating-label">${effectiveRating ? `${effectiveRating}/5` : "Not rated"}</span>
    </div>
  `;
}

function renderAlbums(albumList) {
  if (!albumsGrid) return;

  albumsGrid.innerHTML = "";

  if (albumList.length === 0) {
    emptyState?.classList.remove("hidden");

    if (resultsCount) {
      resultsCount.textContent = "0 albums found";
    }

    return;
  }

  emptyState?.classList.add("hidden");

  if (resultsCount) {
    resultsCount.textContent = `${albumList.length} album${albumList.length === 1 ? "" : "s"} found`;
  }

  albumList.forEach((album) => {
    const card = document.createElement("article");
    card.className = "album-card";
    card.dataset.id = album.id ?? "";
    card.dataset.album = album.album ?? "";
    card.dataset.artist = album.artist ?? "";

    card.innerHTML = `
      <div class="album-card-top">
        <div class="album-menu-wrapper">
          <button
            class="album-menu-button"
            type="button"
            data-menu-toggle="${album.id}"
            aria-label="Album actions"
          >
            ⋯
          </button>
          <div class="album-menu" id="album-menu-${album.id}">
            <button class="album-menu-item" type="button" data-edit-id="${album.id}">Edit</button>
            <button class="album-menu-item" type="button" data-delete-id="${album.id}">Delete</button>
          </div>
        </div>
      </div>

      <div class="album-content">
        <h2 class="album-title">${album.album}</h2>
        <p class="album-artist">${album.artist}${album.year ? ` (${album.year})` : ""}</p>

        <div class="album-meta">
          ${album.genres.map((genre) => `<span class="album-pill">${genre}</span>`).join("")}
        </div>

        ${
          album.umbrellas.length
            ? `<p class="album-umbrella"><strong>Umbrella artist:</strong> ${album.umbrellas.join(", ")}</p>`
            : ""
        }

        ${album.nationality ? `<p class="album-nationality"><strong>Nationality:</strong> ${album.nationality}</p>` : ""}
        ${album.info ? `<p class="album-info">${album.info}</p>` : ""}

        ${createRatingHTML(album)}
      </div>
    `;

    albumsGrid.appendChild(card);
  });
}

function getFilteredAlbums() {
  const searchTerm = normaliseText(searchInput?.value).toLowerCase();
  const g1 = genreFilter1?.value ?? "all";
  const g2 = genreFilter2?.value ?? "none";
  const mode = matchMode?.value ?? "or";

  return albums.filter((album) => {
    const searchableText = [
      album.album,
      album.artist,
      album.year,
      album.nationality,
      album.info,
      ...album.genres,
      ...album.umbrellas
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(searchTerm);

    let matchesGenre = true;

    if (g1 !== "all") {
      if (g2 === "none") {
        matchesGenre = album.genres.includes(g1);
      } else if (mode === "or") {
        matchesGenre = album.genres.includes(g1) || album.genres.includes(g2);
      } else {
        matchesGenre = album.genres.includes(g1) && album.genres.includes(g2);
      }
    }

    return matchesSearch && matchesGenre;
  });
}

function updateAlbumsView() {
  renderAlbums(getFilteredAlbums());
}

function closeAllMenus() {
  document.querySelectorAll(".album-menu.open").forEach((menu) => {
    menu.classList.remove("open");
  });
}

/* =========================
   ALBUM DATA
========================= */

function numberToWords(num) {
  const ones = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen"
  ];

  const tens = [
    "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"
  ];

  if (num < 20) return ones[num];

  if (num < 100) {
    return tens[Math.floor(num / 10)] + (num % 10 ? ` ${ones[num % 10]}` : "");
  }

  if (num < 1000) {
    const hundred = Math.floor(num / 100);
    const remainder = num % 100;

    return `${ones[hundred]} hundred${remainder ? ` ${numberToWords(remainder)}` : ""}`;
  }

  if (num < 1000000) {
    const thousand = Math.floor(num / 1000);
    const remainder = num % 1000;

    return `${numberToWords(thousand)} thousand${remainder ? ` ${numberToWords(remainder)}` : ""}`;
  }

  return String(num);
}

function getAlphabeticalSortKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/^\s*the\s+/i, "")
    .replace(/\d+/g, (match) => numberToWords(Number(match)))
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

async function fetchAlbums() {
  if (resultsCount) resultsCount.textContent = "Loading albums...";

  const umbrellaLookup = await fetchUmbrellas();

  let allRows = [];
  let from = 0;
  const batchSize = 1000;
  let keepGoing = true;

  while (keepGoing) {
    const to = from + batchSize - 1;

    const { data, error } = await supabase
      .from("albums")
      .select("*")
      .eq("user_id", user.id)
      .order("album", { ascending: true })
      .range(from, to);

    if (error) {
      console.error("Error loading albums:", error);

      if (resultsCount) {
        resultsCount.textContent = "Could not load albums";
      }

      if (emptyState) {
        emptyState.classList.remove("hidden");
        emptyState.innerHTML = `
          <h2>Could not load albums</h2>
          <p>Check your Supabase table name, key, and permissions.</p>
        `;
      }

      return;
    }

    if (!data || data.length === 0) {
      keepGoing = false;
    } else {
      const enrichedRows = data.map((row) => {
  const albumId = Number(row.id);

  return {
    ...row,
    umbrellas: umbrellaLookup.get(albumId) || []
  };
});

      allRows = allRows.concat(enrichedRows);

      if (data.length < batchSize) {
        keepGoing = false;
      } else {
        from += batchSize;
      }
    }
  }

  albums = allRows
  .map(normaliseAlbum)
  .sort((a, b) =>
    getAlphabeticalSortKey(a.album).localeCompare(getAlphabeticalSortKey(b.album))
  );

updateAlbumsView();
}

async function saveAlbumFromModal() {
  const albumPayload = getAlbumFormData();

  if (!albumPayload.album || !albumPayload.artist) {
    alert("Album and artist are required.");
    return;
  }

  let result;

  if (editingAlbumId !== null) {
    result = await supabase
      .from("albums")
      .update(albumPayload)
      .eq("id", editingAlbumId)
      .eq("user_id", user.id)
      .select();
  } else {
    result = await supabase
      .from("albums")
      .insert([{ ...albumPayload, user_id: user.id }])
      .select();
  }

  if (result.error) {
    console.error("Error saving album:", result.error);
    alert(`There was an error saving the album: ${result.error.message}`);
    return;
  }

  closeAddAlbumModal();
  await fetchAlbums();
}

async function deleteAlbum(albumId) {
  const album = albums.find((item) => String(item.id) === String(albumId));
  const label = album ? `${album.artist} - ${album.album}` : `album ${albumId}`;

  const confirmed = window.confirm(`Delete ${label}?`);

  if (!confirmed) return;

  const { error } = await supabase
    .from("albums")
    .delete()
    .eq("id", Number(albumId))
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting album:", error);
    alert(`There was an error deleting the album: ${error.message}`);
    return;
  }

  await fetchAlbums();
}

async function updateAlbumRating(albumId, rating) {
  const numericRating = Number(rating);

  if (!Number.isFinite(numericRating)) {
    console.error("Invalid rating value:", rating);
    return false;
  }

  const { error } = await supabase
    .from("albums")
    .update({ rating: numericRating })
    .eq("id", Number(albumId))
    .eq("user_id", user.id)
    .select();

  if (error) {
    console.error("Error updating rating:", error);
    alert(`Could not update rating: ${error.message}`);
    return false;
  }

  const albumIndex = albums.findIndex((item) => String(item.id) === String(albumId));

  if (albumIndex !== -1) {
    albums[albumIndex].rating = numericRating;
  }

  return true;
}

/* =========================
   EVENTS
========================= */
addAlbumButton?.addEventListener("click", openAddAlbumModal);
closeAddAlbumBtn?.addEventListener("click", closeAddAlbumModal);
cancelAddAlbumBtn?.addEventListener("click", closeAddAlbumModal);

addGenreButton?.addEventListener("click", openAddGenreModal);
closeAddGenreBtn?.addEventListener("click", closeAddGenreModal);
cancelAddGenreBtn?.addEventListener("click", closeAddGenreModal);

resetFiltersButton?.addEventListener("click", resetFilters);
genreFilter1?.addEventListener("change", updateAlbumsView);
genreFilter2?.addEventListener("change", updateAlbumsView);
matchMode?.addEventListener("change", updateAlbumsView);
searchInput?.addEventListener("input", updateAlbumsView);

addAlbumModal?.addEventListener("click", (event) => {
  if (event.target === addAlbumModal) {
    closeAddAlbumModal();
  }
});

addGenreModal?.addEventListener("click", (event) => {
  if (event.target === addGenreModal) {
    closeAddGenreModal();
  }
});

addAlbumForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveAlbumFromModal();
});

addGenreForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveGenreFromModal();
});

albumsGrid?.addEventListener("click", async (event) => {
  const ratingStar = event.target.closest(".rating-star");
  const toggleButton = event.target.closest("[data-menu-toggle]");
  const editButton = event.target.closest("[data-edit-id]");
  const deleteButton = event.target.closest("[data-delete-id]");

  if (ratingStar) {
    const ratingBlock = ratingStar.closest(".album-rating");
    const card = ratingStar.closest(".album-card");
    const label = ratingBlock?.querySelector(".rating-label");
    const stars = ratingBlock?.querySelectorAll(".rating-star");

    if (!card || !label || !stars) return;

    const selectedRating = Number(ratingStar.dataset.rating);
    const albumId = card.dataset.id;

    const album = {
      id: albumId,
      album: card.dataset.album,
      artist: card.dataset.artist
    };

    const saved = await updateAlbumRating(albumId, selectedRating);

    if (!saved) return;

    saveRatingLocally(album, selectedRating);

    stars.forEach((star) => {
      star.classList.toggle("active", Number(star.dataset.rating) <= selectedRating);
    });

    label.textContent = `${selectedRating}/5`;
    return;
  }

  if (toggleButton) {
    const menuId = toggleButton.getAttribute("data-menu-toggle");
    const menu = document.getElementById(`album-menu-${menuId}`);

    if (!menu) return;

    const wasOpen = menu.classList.contains("open");
    closeAllMenus();

    if (!wasOpen) {
      menu.classList.add("open");
    }

    return;
  }

  if (editButton) {
    const albumId = editButton.getAttribute("data-edit-id");
    closeAllMenus();
    openEditAlbumModal(albumId);
    return;
  }

  if (deleteButton) {
    const albumId = deleteButton.getAttribute("data-delete-id");
    closeAllMenus();
    await deleteAlbum(albumId);
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".album-menu-wrapper")) {
    closeAllMenus();
  }
});

/* =========================
   INIT
========================= */
async function init() {
  try {
    await fetchGenres();
    await fetchAlbums();
  } catch (error) {
    console.error("Page failed to initialise:", error);
  }
}

init();