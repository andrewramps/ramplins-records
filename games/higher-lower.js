import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

const leftAlbum = document.getElementById("leftAlbum");
const leftArtist = document.getElementById("leftArtist");
const leftYear = document.getElementById("leftYear");

const rightAlbum = document.getElementById("rightAlbum");
const rightArtist = document.getElementById("rightArtist");
const rightYear = document.getElementById("rightYear");

const earlierButton = document.getElementById("earlierButton");
const equalButton = document.getElementById("equalButton");
const laterButton = document.getElementById("laterButton");
const resultMessage = document.getElementById("resultMessage");

const currentScore = document.getElementById("currentScore");
const previousScore = document.getElementById("previousScore");
const highScore = document.getElementById("highScore");

const statsButton = document.getElementById("statsButton");
const newGameButton = document.getElementById("newGameButton");

const resultModal = document.getElementById("resultModal");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalButton = document.getElementById("modalButton");

let albums = [];
let leftItem = null;
let rightItem = null;

let score = 0;
let previous = Number(localStorage.getItem(`higher_lower_previous_score_${user.id}`)) || 0;
let high = Number(localStorage.getItem(`higher_lower_high_score_${user.id}`)) || 0;

function safeValue(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function yearNumber(album) {
  return Number(album.year);
}

async function fetchAlbums() {
  const { data, error } = await supabase
    .from("albums")
    .select("id, album, artist, year")
    .not("album", "is", null)
    .not("year", "is", null)
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    leftAlbum.textContent = "Could not load albums.";
    return;
  }

  albums = (data || []).filter((album) => !Number.isNaN(yearNumber(album)));

  if (albums.length < 2) {
    leftAlbum.textContent = "Not enough albums found for this account.";
    return;
  }

  startNewGame();
}

function getRandomAlbum(excludeId = null, excludeYear = null) {
  const pool = albums.filter((album) => {
    if (excludeId && album.id === excludeId) return false;
    if (excludeYear && yearNumber(album) === Number(excludeYear)) return false;
    return true;
  });

  return pool[Math.floor(Math.random() * pool.length)];
}

function startNewGame() {
  score = 0;

  leftItem = getRandomAlbum();
  rightItem = getRandomAlbum(leftItem.id, leftItem.year);

  closeModal();
  resultMessage.textContent = "";
  enableButtons();
  renderGame();
  renderScores();
}

function renderGame() {
  leftAlbum.textContent = safeValue(leftItem.album);
  leftArtist.textContent = safeValue(leftItem.artist);
  leftYear.textContent = safeValue(leftItem.year);

  rightAlbum.textContent = safeValue(rightItem.album);
  rightArtist.textContent = safeValue(rightItem.artist);
  rightYear.textContent = "?";
  rightYear.classList.add("hidden-year");
}

function renderScores() {
  currentScore.textContent = score;
  previousScore.textContent = previous;
  highScore.textContent = high;
}

function disableButtons() {
  earlierButton.disabled = true;
  equalButton.disabled = true;
  laterButton.disabled = true;
}

function enableButtons() {
  earlierButton.disabled = false;
  equalButton.disabled = false;
  laterButton.disabled = false;
}

async function saveResult(finalScore) {
  const newHigh = Math.max(high, finalScore);

  const { error } = await supabase
    .from("higher_lower_results")
    .insert({
      user_id: user.id,
      final_score: finalScore,
      previous_score: previous,
      high_score_after_game: newHigh,
      total_correct: finalScore,
      total_wrong: 1,
      points_earned: finalScore
    });

  if (error) {
    console.error("Could not save Higher or Lower result:", error);
  }
}

async function getStats() {
  const { data, error } = await supabase
    .from("higher_lower_results")
    .select("final_score, total_correct, total_wrong")
    .eq("user_id", user.id);

  if (error) {
    console.error("Could not load Higher or Lower stats:", error);
    return {
      played: 0,
      averageScore: 0,
      bestScore: 0,
      totalCorrect: 0,
      totalWrong: 0,
      distribution: [0, 0, 0, 0, 0]
    };
  }

  const rows = data || [];
  const played = rows.length;

  const totalScore = rows.reduce((sum, row) => sum + Number(row.final_score || 0), 0);
  const bestScore = rows.reduce((max, row) => Math.max(max, Number(row.final_score || 0)), 0);
  const totalCorrect = rows.reduce((sum, row) => sum + Number(row.total_correct || 0), 0);
  const totalWrong = rows.reduce((sum, row) => sum + Number(row.total_wrong || 0), 0);

  const distribution = [0, 0, 0, 0, 0];

  rows.forEach((row) => {
    const finalScore = Number(row.final_score || 0);

    if (finalScore <= 2) distribution[0] += 1;
    else if (finalScore <= 5) distribution[1] += 1;
    else if (finalScore <= 10) distribution[2] += 1;
    else if (finalScore <= 15) distribution[3] += 1;
    else distribution[4] += 1;
  });

  return {
    played,
    averageScore: played ? (totalScore / played).toFixed(1) : 0,
    bestScore,
    totalCorrect,
    totalWrong,
    distribution
  };
}

function getDistributionLabel(index) {
  return ["0-2", "3-5", "6-10", "11-15", "16+"][index];
}

async function endGame() {
  disableButtons();

  rightYear.textContent = safeValue(rightItem.year);
  rightYear.classList.remove("hidden-year");

  await saveResult(score);

  previous = score;
  high = Math.max(high, score);

  localStorage.setItem(`higher_lower_previous_score_${user.id}`, String(previous));
  localStorage.setItem(`higher_lower_high_score_${user.id}`, String(high));

  renderScores();
  showEndModal();
}

async function showEndModal() {
  const stats = await getStats();
  const maxValue = Math.max(...stats.distribution, 1);

  resultModal.classList.remove("hidden");
  modalTitle.textContent = "Game over";

  modalMessage.innerHTML = `
    <div class="modal-stats">
      <div>
        <strong>${score}</strong>
        <span>Final score</span>
      </div>

      <div>
        <strong>${stats.averageScore}</strong>
        <span>Average</span>
      </div>

      <div>
        <strong>${stats.bestScore}</strong>
        <span>Best</span>
      </div>
    </div>

    <div class="guess-distribution">
      <h3>Score distribution</h3>

      ${stats.distribution
        .map((count, index) => {
          const width = count === 0 ? 8 : Math.max((count / maxValue) * 100, 12);

          return `
            <div class="distribution-row">
              <span class="distribution-number">${getDistributionLabel(index)}</span>
              <div class="distribution-bar-wrap">
                <div class="distribution-bar" style="width: ${width}%">
                  ${count}
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>

    <p class="modal-answer">
      ${safeValue(rightItem.album)} by ${safeValue(rightItem.artist)} was released in <strong>${safeValue(rightItem.year)}</strong>.
    </p>
  `;

  modalButton.textContent = "Play again";
  modalButton.onclick = startNewGame;
}

async function showStatsModal() {
  const stats = await getStats();
  const maxValue = Math.max(...stats.distribution, 1);

  resultModal.classList.remove("hidden");
  modalTitle.textContent = "Higher or Lower Stats";

  modalMessage.innerHTML = `
    <div class="modal-stats">
      <div>
        <strong>${stats.played}</strong>
        <span>Played</span>
      </div>

      <div>
        <strong>${stats.averageScore}</strong>
        <span>Average</span>
      </div>

      <div>
        <strong>${stats.bestScore}</strong>
        <span>Best</span>
      </div>
    </div>

    <div class="guess-distribution">
      <h3>Score distribution</h3>

      ${stats.distribution
        .map((count, index) => {
          const width = count === 0 ? 8 : Math.max((count / maxValue) * 100, 12);

          return `
            <div class="distribution-row">
              <span class="distribution-number">${getDistributionLabel(index)}</span>
              <div class="distribution-bar-wrap">
                <div class="distribution-bar" style="width: ${width}%">
                  ${count}
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>

    <div class="modal-stats compact">
      <div>
        <strong>${stats.totalCorrect}</strong>
        <span>Correct</span>
      </div>

      <div>
        <strong>${stats.totalWrong}</strong>
        <span>Wrong</span>
      </div>
    </div>
  `;

  modalButton.textContent = "Back";
  modalButton.onclick = closeModal;
}

function handleChoice(choice) {
  const leftYearNumber = yearNumber(leftItem);
  const rightYearNumber = yearNumber(rightItem);

  const isCorrect =
    choice === "later"
      ? rightYearNumber > leftYearNumber
      : choice === "earlier"
        ? rightYearNumber < leftYearNumber
        : rightYearNumber === leftYearNumber;

  rightYear.textContent = safeValue(rightItem.year);
  rightYear.classList.remove("hidden-year");

  if (!isCorrect) {
    resultMessage.textContent = "Wrong.";
    resultMessage.className = "result-message incorrect";
    endGame();
    return;
  }

  score += 1;
  resultMessage.textContent = "Correct.";
  resultMessage.className = "result-message correct";

  leftItem = rightItem;
  rightItem = getRandomAlbum(leftItem.id);

  renderScores();

  setTimeout(() => {
    resultMessage.textContent = "";
    renderGame();
  }, 650);
}

function closeModal() {
  resultModal.classList.add("hidden");
}

earlierButton.addEventListener("click", () => handleChoice("earlier"));
equalButton.addEventListener("click", () => handleChoice("equal"));
laterButton.addEventListener("click", () => handleChoice("later"));

newGameButton.addEventListener("click", startNewGame);
statsButton.addEventListener("click", showStatsModal);

resultModal.addEventListener("click", (event) => {
  if (event.target === resultModal) closeModal();
});

fetchAlbums();