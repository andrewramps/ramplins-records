import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

const MAX_GUESSES = 7;
const PLAYER_NAME = "paul";
const ALBUMLE_START_DATE = "2026-05-08";

let albums = [];
let mysteryAlbum = null;
let guesses = [];
let gameOver = false;

const guessTableBody = document.getElementById("guessTableBody");
const albumSearch = document.getElementById("albumSearch");
const searchResults = document.getElementById("searchResults");
const gameMessage = document.getElementById("gameMessage");

const resultModal = document.getElementById("resultModal");
const resultClose = document.getElementById("resultClose");
const resultX = document.getElementById("resultX");
const resultTitle = document.getElementById("resultTitle");
const resultSubtitle = document.getElementById("resultSubtitle");
const resultIcon = document.getElementById("resultIcon");

const statPlayed = document.getElementById("statPlayed");
const statWins = document.getElementById("statWins");
const statWinPercent = document.getElementById("statWinPercent");
const statStreak = document.getElementById("statStreak");
const statMaxStreak = document.getElementById("statMaxStreak");
const guessDistribution = document.getElementById("guessDistribution");
const nextGameTimer = document.getElementById("nextGameTimer");

const helpButton = document.getElementById("helpButton");
const helpPopup = document.getElementById("helpPopup");
const statsButton = document.getElementById("statsButton");



const scoreMap = {
  1: 20,
  2: 15,
  3: 12,
  4: 9,
  5: 6,
  6: 4,
  7: 2
};

setupPage();
loadAlbums();

albumSearch?.addEventListener("input", handleSearch);
resultClose?.addEventListener("click", closeResultModal);
resultX?.addEventListener("click", closeResultModal);

if (statsButton) {
  statsButton.addEventListener("click", async () => {
    console.log("Stats button clicked");
    await showResultModal(null, null);
  });
} else {
  console.error("statsButton not found. Check your HTML id='statsButton'.");
}
helpButton.addEventListener("click", (event) => {
  event.stopPropagation();
  helpPopup.classList.toggle("show");
});

document.addEventListener("click", (event) => {
  if (!helpButton.contains(event.target) && !helpPopup.contains(event.target)) {
    helpPopup.classList.remove("show");
  }
});

function closeResultModal() {
  resultModal.classList.remove("show");
}

async function setupPage() {
  const today = new Date();
  const startDate = new Date(ALBUMLE_START_DATE);
  const dayNumber = Math.floor((today - startDate) / 86400000) + 1;

  document.getElementById("dayNumber").textContent = `#${String(dayNumber).padStart(3, "0")}`;

  document.getElementById("todayDate").textContent = today.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

  const stats = await loadStatsFromDB();

  if (stats) {
    document.getElementById("streakCount").textContent = `${stats.streak || 0} 🔥`;
  }
}

async function loadAlbums() {
  const { data, error } = await supabase
    .from("albums")
    .select("*")
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    gameMessage.textContent = "Could not load albums from Supabase.";
    return;
  }

  albums = (data || []).map((album) => ({
    album: album.album,
    artist: album.artist,
    year: Number(album.year),
    nationality: album.nationality,
    umbrellaArtist: album.umbrella_artist,
    genres: [album.genre_1, album.genre_2, album.genre_3].filter(Boolean)
  }));

  if (!albums.length) {
    gameMessage.textContent = "No albums found for this account.";
    return;
  }

  mysteryAlbum = getDailyAlbum(albums);

  await loadTodayGame();
  renderGuessTable();
}

function getDailyAlbum(albumList) {
  const today = new Date();
  const daySeed = today.getFullYear() * 1000 + getDayOfYear(today);
  return albumList[daySeed % albumList.length];
}

function getDayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date - start) / 86400000);
}

async function loadStatsFromDB() {
  const { data, error } = await supabase
    .from("albumle_stats")
    .select("*")
    .eq("user_id", user.id)
    .eq("player_name", PLAYER_NAME)
    .maybeSingle();

  if (error) {
    console.error("Stats load failed:", error);
    return null;
  }

  if (data) return data;

  const { data: newStats, error: insertError } = await supabase
    .from("albumle_stats")
    .insert({
      user_id: user.id,
      player_name: PLAYER_NAME,
      played: 0,
      wins: 0,
      streak: 0,
      max_streak: 0,
      guess_1: 0,
      guess_2: 0,
      guess_3: 0,
      guess_4: 0,
      guess_5: 0,
      guess_6: 0,
      guess_7: 0,
      failed: 0
    })
    .select()
    .single();

  if (insertError) {
    console.error("Stats create failed:", insertError);
    return null;
  }

  return newStats;
}

async function loadTodayGame() {
  const today = getTodayKey();

  const { data, error } = await supabase
    .from("albumle_games")
    .select("*")
    .eq("user_id", user.id)
    .eq("player_name", PLAYER_NAME)
    .eq("game_date", today)
    .maybeSingle();

  if (error) {
    console.error("Today game load failed:", error);
    return;
  }

  if (!data) return;

  guesses = data.guesses || [];
  gameOver = data.game_over || false;

  if (gameOver) {
    lockGame();
    gameMessage.textContent = "You have already completed today's Albumle.";
  }
}

async function saveGameState(won = null) {
  const today = getTodayKey();

  const { data, error } = await supabase
    .from("albumle_games")
    .upsert({
      user_id: user.id,
      player_name: PLAYER_NAME,
      game_date: today,
      mystery_album: mysteryAlbum.album,
      guesses,
      game_over: gameOver,
      won,
      guess_count: guesses.length
    }, {
      onConflict: "user_id,player_name,game_date"
    })
    .select();

  console.log("GAME SAVE:", data, error);

  if (error) {
    console.error("Game save failed:", error);
  }
}

async function saveGameResult(won, guessNumber = null) {
  const stats = await loadStatsFromDB();
  if (!stats) return;

  let played = stats.played || 0;
  let wins = stats.wins || 0;
  let streak = stats.streak || 0;
  let max_streak = stats.max_streak || 0;
  let guess_1 = stats.guess_1 || 0;
  let guess_2 = stats.guess_2 || 0;
  let guess_3 = stats.guess_3 || 0;
  let guess_4 = stats.guess_4 || 0;
  let guess_5 = stats.guess_5 || 0;
  let guess_6 = stats.guess_6 || 0;
  let guess_7 = stats.guess_7 || 0;
  let failed = stats.failed || 0;

  played += 1;

  if (won) {
    wins += 1;
    streak += 1;
    max_streak = Math.max(max_streak, streak);

    if (guessNumber === 1) guess_1 += 1;
    if (guessNumber === 2) guess_2 += 1;
    if (guessNumber === 3) guess_3 += 1;
    if (guessNumber === 4) guess_4 += 1;
    if (guessNumber === 5) guess_5 += 1;
    if (guessNumber === 6) guess_6 += 1;
    if (guessNumber === 7) guess_7 += 1;
  } else {
    streak = 0;
    failed += 1;
  }

  const { error } = await supabase
    .from("albumle_stats")
    .update({
      played,
      wins,
      streak,
      max_streak,
      guess_1,
      guess_2,
      guess_3,
      guess_4,
      guess_5,
      guess_6,
      guess_7,
      failed,
      last_played_date: getTodayKey(),
      last_game_won: won,
      last_guess_count: guessNumber
    })
    .eq("user_id", user.id)
    .eq("player_name", PLAYER_NAME);

  if (error) {
    console.error("Stats save failed:", error);
    return;
  }

  document.getElementById("streakCount").textContent = `${streak} 🔥`;
}

function renderGuessTable() {
  guessTableBody.innerHTML = "";

  for (let i = 0; i < MAX_GUESSES; i++) {
    const guess = guesses[i];
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><span class="guess-number">${i + 1}</span></td>
      ${renderCell(guess, "album")}
      ${renderCell(guess, "artist")}
      ${renderCell(guess, "year")}
      ${renderCell(guess, "nationality")}
      ${renderCell(guess, "umbrellaArtist")}
      ${renderCell(guess, "genre1")}
      ${renderCell(guess, "genre2")}
      ${renderCell(guess, "genre3")}
    `;

    guessTableBody.appendChild(row);
  }
}

function renderCell(guess, field) {
  if (!guess) {
    return `<td><div class="cell-inner empty">—</div></td>`;
  }

  const result = compareField(guess, field);
  return `<td><div class="cell-inner ${result.status}">${result.value}</div></td>`;
}

function compareField(guess, field) {
  if (field === "album") {
    return {
      value: escapeHtml(guess.album),
      status: sameText(guess.album, mysteryAlbum.album) ? "correct" : "wrong"
    };
  }

  if (field === "artist") {
    if (sameText(guess.artist, mysteryAlbum.artist)) {
      return { value: escapeHtml(guess.artist), status: "correct" };
    }

    return {
      value: escapeHtml(guess.artist),
      status: firstLetter(guess.artist) === firstLetter(mysteryAlbum.artist) ? "close" : "wrong"
    };
  }

  if (field === "year") {
    const arrow = guess.year < mysteryAlbum.year
      ? `<span class="arrow">↑</span>`
      : guess.year > mysteryAlbum.year
        ? `<span class="arrow">↓</span>`
        : "";

    if (guess.year === mysteryAlbum.year) {
      return { value: String(guess.year), status: "correct" };
    }

    return {
      value: `${guess.year}${arrow}`,
      status: Math.abs(guess.year - mysteryAlbum.year) <= 5 ? "close" : "wrong"
    };
  }

  if (field === "nationality") {
    if (sameText(guess.nationality, mysteryAlbum.nationality)) {
      return { value: escapeHtml(guess.nationality), status: "correct" };
    }

    const guessContinent = getContinent(guess.nationality);
    const correctContinent = getContinent(mysteryAlbum.nationality);

    return {
      value: escapeHtml(guess.nationality),
      status:
        guessContinent !== "Unknown" &&
        guessContinent === correctContinent
          ? "close"
          : "wrong"
    };
  }

  if (field === "umbrellaArtist") {
    return {
      value: escapeHtml(guess.umbrellaArtist || "—"),
      status: sameText(guess.umbrellaArtist, mysteryAlbum.umbrellaArtist) ? "correct" : "wrong"
    };
  }

  if (field.startsWith("genre")) {
    const index = Number(field.replace("genre", "")) - 1;
    const guessedGenre = guess.genres[index] || "—";
    const correctGenre = mysteryAlbum.genres[index] || "—";

    if (sameText(guessedGenre, correctGenre)) {
      return { value: escapeHtml(guessedGenre), status: "correct" };
    }

    const appearsElsewhere = mysteryAlbum.genres.some((genre, genreIndex) => {
      return genreIndex !== index && sameText(genre, guessedGenre);
    });

    return {
      value: escapeHtml(guessedGenre),
      status: appearsElsewhere ? "close" : "wrong"
    };
  }

  return { value: "—", status: "wrong" };
}

function handleSearch() {
  if (gameOver) return;

  const query = albumSearch.value.trim().toLowerCase();
  searchResults.innerHTML = "";

  if (!query) return;

  const matches = albums
    .filter((album) =>
      album.album.toLowerCase().includes(query) ||
      album.artist.toLowerCase().includes(query)
    )
    .slice(0, 8);

  matches.forEach((album) => {
    const button = document.createElement("button");
    button.className = "search-result";
    button.type = "button";

    button.innerHTML = `
      ${escapeHtml(album.album)}
      <small>${escapeHtml(album.artist)} · ${album.year}</small>
    `;

    button.addEventListener("click", () => submitGuess(album));
    searchResults.appendChild(button);
  });
}

async function submitGuess(album) {
  if (gameOver || guesses.length >= MAX_GUESSES) return;

  const alreadyGuessed = guesses.some((guess) => sameText(guess.album, album.album));

  if (alreadyGuessed) {
    gameMessage.textContent = "You have already guessed that album.";
    return;
  }

  guesses.push(album);

  albumSearch.value = "";
  searchResults.innerHTML = "";
  gameMessage.textContent = "";

  renderGuessTable();

  if (sameText(album.album, mysteryAlbum.album)) {
    gameOver = true;

    const points = scoreMap[guesses.length] || 0;

    const { error: pointsError } = await supabase
      .from("albumle_results")
      .upsert({
        user_id: user.id,
        player_name: PLAYER_NAME,
        game_date: getTodayKey(),
        guess_count: guesses.length,
        won: true,
        points_earned: points
      }, {
        onConflict: "user_id,player_name,game_date"
      });

    if (pointsError) {
      console.error("Points save failed:", pointsError);
    }

    await saveGameState(true);
    await saveGameResult(true, guesses.length);
    await showResultModal(true, guesses.length);
    lockGame();
    return;
  }

  if (guesses.length === MAX_GUESSES) {
    gameOver = true;

    const { error: pointsError } = await supabase
      .from("albumle_results")
      .upsert({
        user_id: user.id,
        player_name: PLAYER_NAME,
        game_date: getTodayKey(),
        guess_count: MAX_GUESSES,
        won: false,
        points_earned: 0
      }, {
        onConflict: "user_id,player_name,game_date"
      });

    if (pointsError) {
      console.error("Points save failed:", pointsError);
    }

    await saveGameState(false);
    await saveGameResult(false, null);
    await showResultModal(false, null);
    lockGame();
    return;
  }

  await saveGameState(null);
}

async function showResultModal(won, guessNumber) {
  const stats = await loadStatsFromDB();

  if (!stats) {
    gameMessage.textContent = "Could not load stats.";
    return;
  }

  const winPercent = stats.played
    ? Math.round((stats.wins / stats.played) * 100)
    : 0;

  if (won === true) {
    resultIcon.textContent = "★";
    resultTitle.textContent = "Thanks for playing today!";
    resultSubtitle.textContent = `You got it in ${guessNumber}/7.`;
  } else if (won === false) {
    resultIcon.textContent = "×";
    resultTitle.textContent = "Unlucky!";
    resultSubtitle.textContent = `The album was ${mysteryAlbum.album} by ${mysteryAlbum.artist}.`;
  } else {
    resultIcon.textContent = "📊";
    resultTitle.textContent = "Your Albumle Stats";
    resultSubtitle.textContent = "";
  }

  statPlayed.textContent = stats.played || 0;
  statWins.textContent = stats.wins || 0;
  statWinPercent.textContent = winPercent;
  statStreak.textContent = stats.streak || 0;
  statMaxStreak.textContent = stats.max_streak || 0;

  renderGuessDistribution({
    1: stats.guess_1 || 0,
    2: stats.guess_2 || 0,
    3: stats.guess_3 || 0,
    4: stats.guess_4 || 0,
    5: stats.guess_5 || 0,
    6: stats.guess_6 || 0,
    7: stats.guess_7 || 0,
    fail: stats.failed || 0
  });

  updateNextGameTimer();
  resultModal.classList.add("show");
}

function renderGuessDistribution(distribution) {
  const values = [1, 2, 3, 4, 5, 6, 7, "fail"];
  const maxValue = Math.max(...values.map((key) => distribution[key] || 0), 1);

  guessDistribution.innerHTML = "";

  values.forEach((key) => {
    const value = distribution[key] || 0;
    const width = value === 0 ? 0 : Math.max((value / maxValue) * 100, 12);

    const row = document.createElement("div");
    row.className = "distribution-row";

    row.innerHTML = `
      <span>${key === "fail" ? "X" : key}</span>
      <div class="distribution-track">
        <div class="distribution-bar" style="width: ${width}%">
          ${value}
        </div>
      </div>
    `;

    guessDistribution.appendChild(row);
  });
}

function updateNextGameTimer() {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);

  const difference = tomorrow - now;

  const hours = Math.floor(difference / 1000 / 60 / 60);
  const minutes = Math.floor((difference / 1000 / 60) % 60);
  const seconds = Math.floor((difference / 1000) % 60);

  nextGameTimer.textContent =
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:` +
    `${String(seconds).padStart(2, "0")}`;
}

setInterval(() => {
  if (resultModal.classList.contains("show")) {
    updateNextGameTimer();
  }
}, 1000);

function lockGame() {
  albumSearch.disabled = true;
  albumSearch.placeholder = "You have already played today's Albumle.";
}

function getTodayKey() {
  const today = new Date();

  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function sameText(a, b) {
  return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
}

function firstLetter(text) {
  return String(text || "").trim().charAt(0).toLowerCase();
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getContinent(country) {
  if (!country) return "Unknown";

  const normalisedCountry = String(country).trim().toLowerCase();

  const map = {
    "england": "Europe",
    "scotland": "Europe",
    "wales": "Europe",
    "northern ireland": "Europe",
    "ireland": "Europe",
    "uk": "Europe",
    "united kingdom": "Europe",
    "france": "Europe",
    "germany": "Europe",
    "spain": "Europe",
    "italy": "Europe",
    "sweden": "Europe",
    "norway": "Europe",
    "denmark": "Europe",
    "finland": "Europe",
    "netherlands": "Europe",
    "belgium": "Europe",
    "austria": "Europe",
    "switzerland": "Europe",
    "poland": "Europe",
    "portugal": "Europe",
    "greece": "Europe",
    "russia": "Europe",
    "iceland": "Europe",
    "usa": "North America",
    "united states": "North America",
    "united states of america": "North America",
    "canada": "North America",
    "mexico": "North America",
    "jamaica": "North America",
    "australia": "Oceania",
    "new zealand": "Oceania",
    "japan": "Asia",
    "china": "Asia",
    "south korea": "Asia",
    "india": "Asia",
    "taiwan": "Asia",
    "south africa": "Africa",
    "nigeria": "Africa",
    "ghana": "Africa",
    "morocco": "Africa",
    "egypt": "Africa",
    "brazil": "South America",
    "argentina": "South America",
    "chile": "South America",
    "colombia": "South America"
  };

  return map[normalisedCountry] || "Unknown";
}