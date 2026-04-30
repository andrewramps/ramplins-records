import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

console.log("Ramplins' Records loaded");

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

/* -------------------- */
/* Dropdown navigation  */
/* -------------------- */

const dropdownToggles = document.querySelectorAll(".dropdown-toggle");
const dropdownMenus = document.querySelectorAll(".dropdown-menu");

dropdownToggles.forEach((toggle) => {
  toggle.addEventListener("click", (event) => {
    event.stopPropagation();

    const menu = toggle.nextElementSibling;
    if (!menu) return;

    const isOpen = menu.style.display === "flex";

    dropdownMenus.forEach((dropdownMenu) => {
      dropdownMenu.style.display = "none";
    });

    menu.style.display = isOpen ? "none" : "flex";
  });
});

document.addEventListener("click", () => {
  dropdownMenus.forEach((menu) => {
    menu.style.display = "none";
  });
});

/* -------------------- */
/* Now Listening        */
/* -------------------- */

const nowListeningSearch = document.getElementById("nowListeningSearch");
const nowListeningResults = document.getElementById("nowListeningResults");
const currentNowListening = document.getElementById("currentNowListening");

let searchTimeout = null;
let latestSearchId = 0;

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showEmptyCurrentState() {
  currentNowListening.innerHTML = `<p class="now-listening-empty">Nothing logged yet.</p>`;
}

function renderCurrentNowListening(entry) {
  currentNowListening.innerHTML = `
    <p class="now-listening-current-title">${escapeHtml(entry.album)} — ${escapeHtml(entry.artist)}</p>
    <p class="now-listening-current-meta">
      ${entry.year ? escapeHtml(entry.year) : ""}
      ${entry.genre_1 ? `${entry.year ? " • " : ""}${escapeHtml(entry.genre_1)}` : ""}
      ${entry.genre_2 ? ` • ${escapeHtml(entry.genre_2)}` : ""}
      ${entry.genre_3 ? ` • ${escapeHtml(entry.genre_3)}` : ""}
    </p>
  `;
}

function clearResults() {
  nowListeningResults.innerHTML = "";
  nowListeningResults.classList.remove("active");
}

function renderMessage(title, text) {
  nowListeningResults.innerHTML = `
    <div class="now-listening-message">
      <span class="now-listening-result-title">${escapeHtml(title)}</span>
      <span class="now-listening-result-meta">${escapeHtml(text)}</span>
    </div>
  `;
  nowListeningResults.classList.add("active");
}

function renderSearchResults(albums) {
  if (!albums || albums.length === 0) {
    renderMessage("No matches found", "Try a different album or artist.");
    return;
  }

  nowListeningResults.innerHTML = albums
    .map(
      (album) => `
        <button
  class="now-listening-result"
  type="button"
  data-id="${album.id}"
  data-album="${escapeHtml(album.album)}"
  data-artist="${escapeHtml(album.artist)}"
  data-year="${album.year ?? ""}"
  data-rating="${album.rating ?? ""}"
  data-genre1="${escapeHtml(album.genre_1 || "")}"
  data-genre2="${escapeHtml(album.genre_2 || "")}"
  data-genre3="${escapeHtml(album.genre_3 || "")}"
  data-nationality="${escapeHtml(album.nationality || "")}"
  data-umbrella="${escapeHtml(album.umbrella_artist || "")}"
>
          <span class="now-listening-result-title">${escapeHtml(album.album)}</span>
          <span class="now-listening-result-meta">
            ${escapeHtml(album.artist)}${album.year ? ` • ${escapeHtml(album.year)}` : ""}
          </span>
        </button>
      `
    )
    .join("");

  nowListeningResults.classList.add("active");
}

async function searchAlbums(searchTerm, searchId) {
  const { data, error } = await supabase
  .from("albums")
  .select("id, album, artist, year, rating, genre_1, genre_2, genre_3, nationality, umbrella_artist")
  .eq("user_id", user.id)
  .or(`album.ilike.%${searchTerm}%,artist.ilike.%${searchTerm}%`)
  .order("artist", { ascending: true })
  .limit(8);

  if (searchId !== latestSearchId) return;

  if (error) {
    console.error("Album search error:", error);
    renderMessage("Search failed", "Check your Supabase connection and column names.");
    return;
  }

  renderSearchResults(data);
}

async function logNowListening(albumData) {
  const payload = {
  user_id: user.id,
  date_listened: new Date().toISOString().split("T")[0],
  album: albumData.album,
  artist: albumData.artist,
  year: albumData.year ? Number(albumData.year) : null,
  rating: null,
  genre_1: albumData.genre1 || null,
  genre_2: albumData.genre2 || null,
  genre_3: albumData.genre3 || null,
  nationality: albumData.nationality || null
};

const { error } = await supabase
  .from("now_listening_log")
  .insert([payload]);

  if (error) {
    console.error("Insert error:", error);
    alert(`Could not log this album: ${error.message}`);
    return;
  }

await autoCompleteBingoSquares({
  id: albumData.id,
  album: albumData.album,
  artist: albumData.artist,
  year: albumData.year,
  rating: albumData.rating,
  genre_1: albumData.genre1,
  genre_2: albumData.genre2,
  genre_3: albumData.genre3,
  nationality: albumData.nationality,
  umbrella_artist: albumData.umbrella
});

renderCurrentNowListening(payload);
nowListeningSearch.value = "";
clearResults();
}

async function autoCompleteBingoSquares(listenedAlbum) {
  if (!listenedAlbum) return;

  const { data: board, error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (boardError || !board) return;

  const { data: squares, error: squaresError } = await supabase
    .from("monthly_bingo_squares")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_id", board.id)
    .eq("completed", false);

  if (squaresError) return;

  const matchingSquares = (squares || []).filter((square) =>
    albumMatchesBingoRule(listenedAlbum, square)
  );

  if (!matchingSquares.length) return;

  await supabase
  .from("monthly_bingo_squares")
  .update({
    completed: true,
    completed_at: new Date().toISOString(),
    completed_by_album_id: listenedAlbum.id,
    completed_by_album: listenedAlbum.album,
    completed_by_artist: listenedAlbum.artist
  })
  .eq("user_id", user.id)
  .in("id", matchingSquares.map((square) => square.id));

  await updateBingoBoardStatus(board.id);
}

function albumMatchesBingoRule(album, square) {
  const albumGenres = [album.genre_1, album.genre_2, album.genre_3]
    .filter(Boolean)
    .map((genre) => String(genre).toLowerCase());

  if (square.rule_type === "year") return String(album.year) === String(square.rule_value);

  if (square.rule_type === "decade") {
    const year = Number(album.year);
    return year >= Number(square.rule_value) && year <= Number(square.rule_value_2);
  }

  if (square.rule_type === "genre") {
    return albumGenres.includes(String(square.rule_value).toLowerCase());
  }

  if (square.rule_type === "nationality") {
    return String(album.nationality).toLowerCase() === String(square.rule_value).toLowerCase();
  }

  if (square.rule_type === "artist") {
    return String(album.artist).toLowerCase() === String(square.rule_value).toLowerCase();
  }

  if (square.rule_type === "umbrella_artist") {
    return String(album.umbrella_artist).toLowerCase() === String(square.rule_value).toLowerCase();
  }

  if (square.rule_type === "rating") return String(album.rating) === String(square.rule_value);
  if (square.rule_type === "any_album") return true;
  if (square.rule_type === "missing_genre_3") return !album.genre_3;
  if (square.rule_type === "has_umbrella") return !!album.umbrella_artist;
  if (square.rule_type === "no_umbrella") return !album.umbrella_artist;

  return false;
}

async function updateBingoBoardStatus(boardId) {
  const { data: squares, error } = await supabase
    .from("monthly_bingo_squares")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_id", boardId);

  if (error) {
    console.error("Could not load bingo squares:", error);
    return;
  }

  const completedCount = (squares || []).filter((square) => square.completed).length;
  const bingoAchieved = checkForBingo(squares || []);
  const boardCompleted = completedCount === 25;

  const pointsEarned =
    completedCount * 3 +
    (bingoAchieved ? 25 : 0) +
    (boardCompleted ? 75 : 0);

  const { error: updateError } = await supabase
    .from("monthly_bingo_boards")
    .update({
      completed_count: completedCount,
      bingo_achieved: bingoAchieved,
      status: boardCompleted ? "completed" : "active",
      completed_at: boardCompleted ? new Date().toISOString() : null,
      points_earned: pointsEarned
    })
    .eq("id", boardId);

  if (updateError) {
    console.error("Could not update bingo board:", updateError);
  }
}

function checkForBingo(squares) {
  const completedIndexes = new Set(
    squares.filter((square) => square.completed).map((square) => Number(square.square_index))
  );

  const winningLines = [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24],
    [0, 5, 10, 15, 20],
    [1, 6, 11, 16, 21],
    [2, 7, 12, 17, 22],
    [3, 8, 13, 18, 23],
    [4, 9, 14, 19, 24],
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20]
  ];

  return winningLines.some((line) =>
    line.every((index) => completedIndexes.has(index))
  );
}

async function loadLatestNowListening() {
  const { data, error } = await supabase
    .from("now_listening_log")
    .select("*")
    .eq("user_id", user.id)
    .order("date_listened", { ascending: false })
    .order("album", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Load latest log error:", error);
    showEmptyCurrentState();
    return;
  }

  if (!data) {
    showEmptyCurrentState();
    return;
  }

  renderCurrentNowListening(data);
}

if (nowListeningSearch && nowListeningResults && currentNowListening) {
  nowListeningSearch.addEventListener("input", () => {
    const searchTerm = nowListeningSearch.value.trim();

    clearTimeout(searchTimeout);

    if (searchTerm.length < 2) {
      clearResults();
      return;
    }

    latestSearchId += 1;
    const thisSearchId = latestSearchId;

    searchTimeout = setTimeout(() => {
      searchAlbums(searchTerm, thisSearchId);
    }, 300);
  });

  nowListeningResults.addEventListener("click", (event) => {
    const button = event.target.closest(".now-listening-result");
    if (!button) return;

    logNowListening({
  id: button.dataset.id,
  album: button.dataset.album,
  artist: button.dataset.artist,
  year: button.dataset.year,
  rating: button.dataset.rating,
  genre1: button.dataset.genre1,
  genre2: button.dataset.genre2,
  genre3: button.dataset.genre3,
  nationality: button.dataset.nationality,
  umbrella: button.dataset.umbrella
});
  });

  document.addEventListener("click", (event) => {
    const insideComponent = event.target.closest(".now-listening-box");

    if (!insideComponent) {
      clearResults();
    }
  });

  loadLatestNowListening();
}

document.addEventListener("DOMContentLoaded", () => {
  const popup = document.getElementById("albumleHomePopup");
  const closeButton = document.getElementById("closeAlbumleHomePopup");

  const today = new Date().toISOString().slice(0, 10);
  const dismissedKey = `albumle_popup_dismissed_${today}`;

  if (!localStorage.getItem(dismissedKey)) {
    popup?.classList.remove("hidden");
  }

  closeButton?.addEventListener("click", () => {
    localStorage.setItem(dismissedKey, "true");
    popup?.classList.add("hidden");
  });
});

const PLAYER_NAME = "paul";

async function showAlbumleHomePopupIfNeeded() {
  const popup = document.getElementById("albumleHomePopup");
  const closeButton = document.getElementById("closeAlbumleHomePopup");

  if (!popup) return;

  const today = getTodayKey();
  const dismissedKey = `albumle_popup_dismissed_${today}`;

  if (localStorage.getItem(dismissedKey)) {
    return;
  }

  const { data, error } = await supabase
    .from("albumle_games")
    .select("game_over")
    .eq("user_id", user.id)
    .eq("player_name", PLAYER_NAME)
    .eq("game_date", today)
    .maybeSingle();

  if (error) {
    console.error("Could not check Albumle completion:", error);
    popup.classList.remove("hidden");
    return;
  }

  const completedToday = data?.game_over === true;

  if (!completedToday) {
    popup.classList.remove("hidden");
  }

  closeButton?.addEventListener("click", () => {
    localStorage.setItem(dismissedKey, "true");
    popup.classList.add("hidden");
  });
}

function getTodayKey() {
  const today = new Date();

  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}
document.addEventListener("DOMContentLoaded", async () => {
  await showAlbumleHomePopupIfNeeded();
});