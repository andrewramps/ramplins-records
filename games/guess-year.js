import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

const albumTitle = document.getElementById("albumTitle");
const artistName = document.getElementById("artistName");
const yearGuess = document.getElementById("yearGuess");
const submitGuessButton = document.getElementById("submitGuessButton");
const newRoundButton = document.getElementById("newRoundButton");
const statsButton = document.getElementById("statsButton");
const hardModeToggle = document.getElementById("hardModeToggle");

const pointsDisplay = document.getElementById("pointsDisplay");
const directionHint = document.getElementById("directionHint");
const resultMessage = document.getElementById("resultMessage");

const wrongMarks = [
  document.getElementById("wrongOne"),
  document.getElementById("wrongTwo"),
  document.getElementById("wrongThree")
];

const resultModal = document.getElementById("resultModal");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalButton = document.getElementById("modalButton");

let albums = [];
let currentAlbum = null;
let wrongGuesses = 0;

const maxWrongGuesses = 3;
const maxPoints = 4;

function safeValue(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

async function fetchAlbums() {
  albumTitle.textContent = "Loading...";

  const { data, error } = await supabase
    .from("albums")
    .select("id, album, artist, year")
    .not("album", "is", null)
    .not("year", "is", null)
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    albumTitle.textContent = "Could not load albums.";
    return;
  }

  albums = data || [];

  if (!albums.length) {
    albumTitle.textContent = "No albums found for this account.";
    return;
  }

  startNewRound();
}

function startNewRound() {
  currentAlbum = albums[Math.floor(Math.random() * albums.length)];
  wrongGuesses = 0;

  albumTitle.textContent = safeValue(currentAlbum.album);
  artistName.textContent = safeValue(currentAlbum.artist);

  yearGuess.value = "";
  directionHint.textContent = "";
  directionHint.className = "direction-hint";
  resultMessage.textContent = "";
  resultMessage.className = "result-message";

  submitGuessButton.disabled = false;

  closeModal();
  updateWrongMarks();
  updatePoints();
  yearGuess.focus();
}

function getMode() {
  return hardModeToggle.checked ? "Hard" : "Normal";
}

function getAvailablePoints() {
  return Math.max(maxPoints - wrongGuesses, 1);
}

function updatePoints() {
  pointsDisplay.textContent = getAvailablePoints();
}

function updateWrongMarks() {
  wrongMarks.forEach((mark, index) => {
    mark.classList.toggle("is-active", index < wrongGuesses);
  });
}

async function saveGuessYearResult(isWin, guessesTaken, pointsEarned) {
  const { error } = await supabase
    .from("guess_year_results")
    .insert({
      user_id: user.id,
      mode: getMode(),
      result: isWin ? "Win" : "Loss",
      album_id: currentAlbum.id,
      album: currentAlbum.album,
      artist: currentAlbum.artist,
      actual_year: currentAlbum.year,
      guesses_taken: guessesTaken,
      points_earned: pointsEarned
    });

  if (error) {
    console.error("Could not save Guess the Year result:", error);
  }
}

async function getStats(mode) {
  const { data, error } = await supabase
    .from("guess_year_results")
    .select("result, guesses_taken, points_earned, mode")
    .eq("user_id", user.id)
    .eq("mode", mode);

  if (error) {
    console.error("Could not load stats:", error);
    return {
      played: 0,
      wins: 0,
      winPercent: 0,
      totalPoints: 0,
      distribution: [0, 0, 0, 0]
    };
  }

  const rows = data || [];
  const played = rows.length;
  const wins = rows.filter((row) => row.result === "Win").length;
  const winPercent = played ? Math.round((wins / played) * 100) : 0;
  const totalPoints = rows.reduce((total, row) => total + Number(row.points_earned || 0), 0);

  const distribution = [0, 0, 0, 0];

  rows.forEach((row) => {
    if (row.result === "Win") {
      const index = Number(row.guesses_taken) - 1;
      if (index >= 0 && index < 4) distribution[index] += 1;
    }
  });

  return {
    played,
    wins,
    winPercent,
    totalPoints,
    distribution
  };
}

async function showEndModal(isWin, pointsEarned) {
  const guessesTaken = isWin ? wrongGuesses + 1 : maxWrongGuesses + 1;

  await saveGuessYearResult(isWin, guessesTaken, pointsEarned);

  const stats = await getStats(getMode());
  const maxValue = Math.max(...stats.distribution, 1);

  resultModal.classList.remove("hidden");

  modalTitle.textContent = isWin
    ? "Congratulations!"
    : "Better luck next time";

  modalMessage.innerHTML = `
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
        <span>Total points</span>
      </div>
    </div>

    <div class="guess-distribution">
      <h3>${getMode()} mode distribution</h3>

      ${stats.distribution
        .map((count, index) => {
          const width = count === 0 ? 8 : Math.max((count / maxValue) * 100, 12);
          const isCurrent = isWin && guessesTaken === index + 1;

          return `
            <div class="distribution-row">
              <span class="distribution-number">${index + 1}</span>
              <div class="distribution-bar-wrap">
                <div
                  class="distribution-bar ${isCurrent ? "current" : ""}"
                  style="width: ${width}%"
                >
                  ${count}
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>

    <p class="modal-answer">
      ${safeValue(currentAlbum.album)} by ${safeValue(currentAlbum.artist)} was released in <strong>${safeValue(currentAlbum.year)}</strong>.
    </p>
  `;

  modalButton.textContent = "Play again";
  modalButton.onclick = startNewRound;
}

async function showStatsModal() {
  const mode = getMode();
  const stats = await getStats(mode);
  const maxValue = Math.max(...stats.distribution, 1);

  resultModal.classList.remove("hidden");
  modalTitle.textContent = `${mode} Mode Stats`;

  modalMessage.innerHTML = `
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
        <span>Total points</span>
      </div>
    </div>

    <div class="guess-distribution">
      <h3>Guess distribution</h3>

      ${stats.distribution
        .map((count, index) => {
          const width = count === 0 ? 8 : Math.max((count / maxValue) * 100, 12);

          return `
            <div class="distribution-row">
              <span class="distribution-number">${index + 1}</span>
              <div class="distribution-bar-wrap">
                <div
                  class="distribution-bar"
                  style="width: ${width}%"
                >
                  ${count}
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;

  modalButton.textContent = "Back";
  modalButton.onclick = closeModal;
}

function closeModal() {
  resultModal.classList.add("hidden");
}

function submitGuess() {
  if (!currentAlbum) return;

  const guess = Number(yearGuess.value);
  const actualYear = Number(currentAlbum.year);

  if (!guess) {
    resultMessage.textContent = "Enter a year first.";
    return;
  }

  if (guess === actualYear) {
    const basePoints = getAvailablePoints();
    const pointsEarned = hardModeToggle.checked ? basePoints * 2 : basePoints;

    resultMessage.textContent = "";
    submitGuessButton.disabled = true;
    showEndModal(true, pointsEarned);
    return;
  }

  wrongGuesses += 1;
  updateWrongMarks();
  updatePoints();

  if (wrongGuesses >= maxWrongGuesses) {
    submitGuessButton.disabled = true;
    directionHint.textContent = "";
    showEndModal(false, 0);
    return;
  }

  if (hardModeToggle.checked) {
    directionHint.textContent = "Wrong.";
    directionHint.className = "direction-hint neutral";
  } else {
    const needsHigher = guess < actualYear;
    directionHint.textContent = needsHigher ? "↑ Higher" : "↓ Lower";
    directionHint.className = needsHigher
      ? "direction-hint higher"
      : "direction-hint lower";
  }

  resultMessage.textContent = "";
  yearGuess.value = "";
  yearGuess.focus();
}

submitGuessButton.addEventListener("click", submitGuess);

yearGuess.addEventListener("keydown", (event) => {
  if (event.key === "Enter") submitGuess();
});

newRoundButton.addEventListener("click", startNewRound);
statsButton.addEventListener("click", showStatsModal);

resultModal.addEventListener("click", (event) => {
  if (event.target === resultModal) {
    closeModal();
  }
});

fetchAlbums();