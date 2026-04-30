import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const $ = (id) => document.getElementById(id);

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function percent(wins, played) {
  return played ? `${Math.round((wins / played) * 100)}%` : "0%";
}

function average(numbers) {
  const clean = numbers.map(Number).filter(Number.isFinite);
  if (!clean.length) return 0;
  return (clean.reduce((sum, value) => sum + value, 0) / clean.length).toFixed(1);
}

function renderDistribution(targetId, values, labels) {
  const target = $(targetId);
  if (!target) return;

  const max = Math.max(...values, 1);

  target.innerHTML = values
    .map((count, index) => {
      const width = count === 0 ? 6 : Math.max((count / max) * 100, 10);

      return `
        <div class="distribution-row">
          <span>${labels[index]}</span>
          <div class="distribution-track">
            <div class="distribution-fill" style="width: ${width}%">
              ${count}
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

async function fetchTable(tableName, columns = "*") {
  const { data, error } = await supabase.from(tableName).select(columns);

  if (error) {
    console.warn(`Could not load ${tableName}:`, error.message);
    return [];
  }

  return data || [];
}

function calculateWins(rows) {
  return rows.filter((row) => {
    const result = String(row.result || row.status || "").toLowerCase();
    return result === "win" || result === "won" || result === "completed";
  });
}

async function loadAlbumleStats() {
  const rows = await fetchTable(
    "albumle_results",
    "won, guess_count, points_earned"
  );

  const { data: statsData, error: statsError } = await supabase
    .from("albumle_stats")
    .select("max_streak")
    .eq("user_id", user.id)
    .eq("player_name", "paul")
    .maybeSingle();

  if (statsError) {
    console.warn("Could not load Albumle max streak:", statsError.message);
  }

  const wins = rows.filter((row) => row.won === true);
  const totalPoints = rows.reduce((sum, row) => {
    return sum + Number(row.points_earned || 0);
  }, 0);

  setText("albumlePlayed", rows.length);
  setText("albumleWins", wins.length);
  setText("albumleWinRate", percent(wins.length, rows.length));
  setText("albumlePoints", totalPoints);
  setText("albumleMaxStreak", statsData?.max_streak || 0);
  setText("albumleStatus", rows.length ? "Live" : "No data");

  const distribution = [0, 0, 0, 0, 0, 0, 0];

  wins.forEach((row) => {
    const index = Number(row.guess_count) - 1;
    if (index >= 0 && index < 7) {
      distribution[index] += 1;
    }
  });

  renderDistribution(
    "albumleDistribution",
    distribution,
    ["1", "2", "3", "4", "5", "6", "7"]
  );

  return {
    played: rows.length,
    wins: wins.length,
    points: totalPoints,
    label: "Albumle"
  };
}

async function loadGuessYearStats() {
  const rows = await fetchTable(
    "guess_year_results",
    "result, mode, guesses_taken, points_earned"
  );

  const wins = rows.filter((row) => String(row.result).toLowerCase() === "win");
  const hardWins = wins.filter((row) => String(row.mode).toLowerCase() === "hard").length;

  setText("guessYearPlayed", rows.length);
  setText("guessYearWins", wins.length);
  setText("guessYearWinRate", percent(wins.length, rows.length));
  setText("guessYearHardWins", hardWins);
  setText("guessYearStatus", rows.length ? "Live" : "No data");

  return {
    played: rows.length,
    wins: wins.length,
    points: rows.reduce((sum, row) => sum + Number(row.points_earned || 0), 0),
    label: "Guess the Year"
  };
}

async function loadEarlierLaterStats() {
  const rows = await fetchTable(
    "higher_lower_results",
    "final_score, points_earned, total_correct, total_wrong"
  );

  const scores = rows.map((row) => Number(row.final_score || 0));
  const bestScore = scores.length ? Math.max(...scores) : 0;

  const totalCorrect = rows.reduce(
    (sum, row) => sum + Number(row.total_correct || 0),
    0
  );

  const totalPoints = rows.reduce(
    (sum, row) => sum + Number(row.points_earned || 0),
    0
  );

  setText("higherLowerPlayed", rows.length);
  setText("higherLowerBestScore", bestScore);
  setText("higherLowerAverageScore", average(scores));
  setText("higherLowerTotalCorrect", totalCorrect);
  setText("higherLowerStatus", rows.length ? "Live" : "No data");

  return {
    played: rows.length,
    wins: 0,
    points: totalPoints,
    label: "Earlier or Later"
  };
}

async function loadBingoStats() {
  const boards = await fetchTable(
    "monthly_bingo_boards",
    "status, completed_count, bingo_achieved"
  );

  const completed = boards.filter((board) => board.status === "completed").length;
  const failed = boards.filter((board) => board.status === "failed").length;
  const bingoAchieved = boards.filter((board) => board.bingo_achieved).length;
  const squares = boards.reduce((sum, board) => sum + Number(board.completed_count || 0), 0);

  setText("bingoBoards", boards.length);
  setText("bingoCompleted", completed);
  setText("bingoFailed", failed);
  setText("bingoAchieved", bingoAchieved);
  setText("bingoSquares", squares);
  setText("bingoStatus", boards.length ? "Live" : "No data");

  return {
    played: boards.length,
    wins: completed,
    points: squares,
    label: "Monthly Bingo"
  };
}

function calculateTrioModeStats(rows, targetMode) {
  const modeRows = rows.filter((row) => row.mode === targetMode);
  const wins = modeRows.filter((row) => row.result === "Win");

  return {
    played: modeRows.length,
    wins: wins.length,
    winRate: percent(wins.length, modeRows.length),
    points: modeRows.reduce((sum, row) => sum + Number(row.points_earned || 0), 0)
  };
}

async function loadPerfectTrioStats() {
  const rows = await fetchTable(
    "perfect_trio_results",
    "mode, result, points_earned, albums_used"
  );

  const medium = calculateTrioModeStats(rows, "medium");
  const hard = calculateTrioModeStats(rows, "hard");

  setText("trioMediumPlayed", medium.played);
  setText("trioMediumWinRate", medium.winRate);
  setText("trioMediumPoints", medium.points);

  setText("trioHardPlayed", hard.played);
  setText("trioHardWinRate", hard.winRate);
  setText("trioHardPoints", hard.points);

  const wins = rows.filter((row) => row.result === "Win");
  const distribution = [1, 2, 3, 4].map((count) =>
    wins.filter((row) => Number(row.albums_used) === count).length
  );

  renderDistribution(
    "trioAlbumDistribution",
    distribution,
    ["1 album", "2 albums", "3 albums", "4 albums"]
  );

  setText("perfectTrioStatus", rows.length ? "Live" : "No data");

  return {
    played: rows.length,
    wins: wins.length,
    points: rows.reduce((sum, row) => sum + Number(row.points_earned || 0), 0),
    label: "Perfect Trio"
  };
}

function renderOverallSummary(results) {
  const totalGames = results.reduce((sum, item) => sum + item.played, 0);
  const totalWins = results.reduce((sum, item) => sum + item.wins, 0);
  const totalPoints = results.reduce((sum, item) => sum + item.points, 0);

  const bestGame = [...results]
    .sort((a, b) => b.points - a.points)[0];

  setText("totalGamesPlayed", totalGames);
  setText("totalWins", totalWins);
  setText("totalPoints", totalPoints);
  setText("bestGame", bestGame && bestGame.points > 0 ? bestGame.label : "—");
}

async function loadGameStats() {
  setText("gameStatsMessage", "Loading live game stats...");

  const results = await Promise.all([
    loadAlbumleStats(),
    loadGuessYearStats(),
    loadEarlierLaterStats(),
    loadBingoStats(),
    loadPerfectTrioStats()
  ]);

  renderOverallSummary(results);
  setText("gameStatsMessage", "Stats loaded.");
}

loadGameStats();