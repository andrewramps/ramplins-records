import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "../login.html";
}

const boardLabel = document.getElementById("boardLabel");
const completedCount = document.getElementById("completedCount");
const boardStatus = document.getElementById("boardStatus");
const bingoGrid = document.getElementById("bingoGrid");
const bingoMessage = document.getElementById("bingoMessage");

const generateMonthlyButton = document.getElementById("generateMonthlyButton");
const generateRandomButton = document.getElementById("generateRandomButton");
const archiveButton = document.getElementById("archiveButton");
const failBoardButton = document.getElementById("failBoardButton");

const archivePanel = document.getElementById("archivePanel");
const archiveList = document.getElementById("archiveList");
const closeArchiveButton = document.getElementById("closeArchiveButton");

let albums = [];
let currentBoard = null;
let currentSquares = [];

function safeValue(value, fallback = "Unknown") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function getCurrentMonthName() {
  return new Date().toLocaleString("default", { month: "long" });
}

function getCurrentYear() {
  return new Date().getFullYear();
}

function shuffleArray(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

async function fetchAlbums() {
  const { data, error } = await supabase
    .from("albums")
    .select("id, album, artist, year, genre_1, genre_2, genre_3, rating, nationality, umbrella_artist, info")
    .not("album", "is", null)
    .eq("user_id", user.id);

  if (error) {
    console.error(error);
    bingoMessage.textContent = "Could not load albums.";
    return;
  }

  albums = data || [];
  bingoMessage.textContent = albums.length ? "" : "No albums found for this account.";
}

function uniqueValues(fieldName) {
  return [...new Set(
    albums
      .map((album) => album[fieldName])
      .filter(Boolean)
      .map(String)
  )];
}

function buildChallengePool() {
  const years = uniqueValues("year");
  const genres = [
    ...new Set(
      albums.flatMap((album) => [
        album.genre_1,
        album.genre_2,
        album.genre_3
      ]).filter(Boolean)
    )
  ];

  const nationalities = uniqueValues("nationality");
  const artists = uniqueValues("artist");
  const umbrellas = uniqueValues("umbrella_artist");
  const ratings = uniqueValues("rating");

  const challenges = [];

  years.forEach((year) => {
    challenges.push({
      challenge_text: `Listen to an album from ${year}`,
      rule_type: "year",
      rule_value: String(year),
      rule_value_2: null
    });
  });

  genres.forEach((genre) => {
    challenges.push({
      challenge_text: `Listen to an album with ${genre} as one of its genres`,
      rule_type: "genre",
      rule_value: String(genre),
      rule_value_2: null
    });
  });

  nationalities.forEach((nationality) => {
    challenges.push({
      challenge_text: `Listen to an album by a ${nationality} artist`,
      rule_type: "nationality",
      rule_value: String(nationality),
      rule_value_2: null
    });
  });

  artists.forEach((artist) => {
    challenges.push({
      challenge_text: `Listen to an album by ${artist}`,
      rule_type: "artist",
      rule_value: String(artist),
      rule_value_2: null
    });
  });

  umbrellas.forEach((umbrella) => {
    challenges.push({
      challenge_text: `Listen to an album from ${umbrella}`,
      rule_type: "umbrella_artist",
      rule_value: String(umbrella),
      rule_value_2: null
    });
  });

  ratings.forEach((rating) => {
    challenges.push({
      challenge_text: `Listen to a ${rating}/5 rated album`,
      rule_type: "rating",
      rule_value: String(rating),
      rule_value_2: null
    });
  });

  const decadeChallenges = [
    { text: "Listen to an album from the 1960s", start: "1960", end: "1969" },
    { text: "Listen to an album from the 1970s", start: "1970", end: "1979" },
    { text: "Listen to an album from the 1980s", start: "1980", end: "1989" },
    { text: "Listen to an album from the 1990s", start: "1990", end: "1999" },
    { text: "Listen to an album from the 2000s", start: "2000", end: "2009" },
    { text: "Listen to an album from the 2010s", start: "2010", end: "2019" },
    { text: "Listen to an album from the 2020s", start: "2020", end: "2029" }
  ];

  decadeChallenges.forEach((decade) => {
    challenges.push({
      challenge_text: decade.text,
      rule_type: "decade",
      rule_value: decade.start,
      rule_value_2: decade.end
    });
  });

  challenges.push(
    {
      challenge_text: "Listen to a random album from your collection",
      rule_type: "any_album",
      rule_value: null,
      rule_value_2: null
    },
    {
      challenge_text: "Listen to an album with no Genre 3 listed",
      rule_type: "missing_genre_3",
      rule_value: null,
      rule_value_2: null
    },
    {
      challenge_text: "Listen to an album with an umbrella artist",
      rule_type: "has_umbrella",
      rule_value: null,
      rule_value_2: null
    },
    {
      challenge_text: "Listen to an album with no umbrella artist",
      rule_type: "no_umbrella",
      rule_value: null,
      rule_value_2: null
    }
  );

  return shuffleArray(challenges).slice(0, 25);
}

async function generateBoard(type = "monthly") {
  if (!albums.length) {
    bingoMessage.textContent = "Albums are still loading.";
    return;
  }

  const boardMonth = type === "monthly" ? getCurrentMonthName() : "Random";
  const boardYear = getCurrentYear();
  const challengePool = buildChallengePool();

  if (challengePool.length < 25) {
    bingoMessage.textContent = "Not enough challenge data to create a board.";
    return;
  }

  const { data: board, error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .insert({
      user_id: user.id,
      board_month: boardMonth,
      board_year: boardYear,
      board_type: type,
      board_name:
        type === "monthly"
          ? `${boardMonth} ${boardYear}`
          : `Random Bingo ${new Date().toLocaleString()}`,
      status: "active",
      completed_count: 0,
      bingo_achieved: false
    })
    .select()
    .single();

  if (boardError) {
    console.error(boardError);
    bingoMessage.textContent = "Could not create board.";
    return;
  }

  const squareRows = challengePool.map((challenge, index) => ({
    user_id: user.id,
    board_id: board.id,
    square_index: index,
    challenge_text: challenge.challenge_text,
    rule_type: challenge.rule_type,
    rule_value: challenge.rule_value,
    rule_value_2: challenge.rule_value_2,
    completed: false
  }));

  const { data: squares, error: squaresError } = await supabase
    .from("monthly_bingo_squares")
    .insert(squareRows)
    .select()
    .order("square_index", { ascending: true });

  if (squaresError) {
    console.error(squaresError);
    bingoMessage.textContent = "Could not create board squares.";
    return;
  }

  currentBoard = board;
  currentSquares = squares || [];

  bingoMessage.textContent = "New bingo board created.";
  renderBoard();
}

async function loadLatestActiveBoard() {
  const { data: board, error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (boardError) {
    console.error(boardError);
    return;
  }

  if (!board) {
    renderEmptyBoard();
    return;
  }

  await loadBoard(board.id);
}

async function loadBoard(boardId) {
  const { data: board, error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .eq("id", boardId)
    .single();

  if (boardError) {
    console.error(boardError);
    bingoMessage.textContent = "Could not load board.";
    return;
  }

  const { data: squares, error: squaresError } = await supabase
    .from("monthly_bingo_squares")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_id", boardId)
    .order("square_index", { ascending: true });

  if (squaresError) {
    console.error(squaresError);
    bingoMessage.textContent = "Could not load board squares.";
    return;
  }

  currentBoard = board;
  currentSquares = squares || [];
  archivePanel.classList.add("hidden");
  renderBoard();
}

function renderEmptyBoard() {
  currentBoard = null;
  currentSquares = [];
  boardLabel.textContent = "None";
  completedCount.textContent = "0/25";
  boardStatus.textContent = "—";

  bingoGrid.innerHTML = `
    <div class="empty-board">
      No active board yet. Generate a monthly board to start.
    </div>
  `;
}

function renderBoard() {
  if (!currentBoard) {
    renderEmptyBoard();
    return;
  }

  boardLabel.textContent =
    currentBoard.board_name || `${currentBoard.board_month} ${currentBoard.board_year}`;

  completedCount.textContent = `${currentSquares.filter((square) => square.completed).length}/25`;

  boardStatus.textContent = currentBoard.bingo_achieved
    ? "Bingo"
    : currentBoard.status;

  bingoGrid.innerHTML = currentSquares
    .map((square) => `
      <button
        class="bingo-square ${square.completed ? "is-complete" : ""}"
        data-square-id="${square.id}"
        type="button"
      >
        <span>${square.square_index + 1}</span>
        <strong>${safeValue(square.challenge_text)}</strong>
        ${
          square.completed_by_album
            ? `<em>${safeValue(square.completed_by_album)} — ${safeValue(square.completed_by_artist)}</em>`
            : ""
        }
      </button>
    `)
    .join("");
}

function checkForBingo(squares) {
  const completedIndexes = new Set(
    squares
      .filter((square) => square.completed)
      .map((square) => Number(square.square_index))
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

async function toggleSquare(squareId) {
  const square = currentSquares.find((item) => String(item.id) === String(squareId));
  if (!square || !currentBoard) return;

  const newCompletedState = !square.completed;

  const { error } = await supabase
    .from("monthly_bingo_squares")
    .update({
      completed: newCompletedState,
      completed_at: newCompletedState ? new Date().toISOString() : null,
      completed_by_album_id: null,
      completed_by_album: null,
      completed_by_artist: null
    })
    .eq("user_id", user.id)
    .eq("id", squareId);

  if (error) {
    console.error(error);
    bingoMessage.textContent = "Could not update square.";
    return;
  }

  square.completed = newCompletedState;
  square.completed_at = newCompletedState ? new Date().toISOString() : null;
  square.completed_by_album = null;
  square.completed_by_artist = null;

  const completed = currentSquares.filter((item) => item.completed).length;
  const bingoAchieved = checkForBingo(currentSquares);
  const boardCompleted = completed === 25;

  const pointsEarned =
    completed * 3 +
    (bingoAchieved ? 25 : 0) +
    (boardCompleted ? 75 : 0);

  const newStatus = boardCompleted
    ? "completed"
    : currentBoard.status === "failed"
      ? "failed"
      : "active";

  const { error: boardError } = await supabase
    .from("monthly_bingo_boards")
    .update({
      completed_count: completed,
      bingo_achieved: bingoAchieved,
      status: newStatus,
      completed_at: boardCompleted ? new Date().toISOString() : null,
      points_earned: pointsEarned
    })
    .eq("user_id", user.id)
    .eq("id", currentBoard.id);

  if (boardError) {
    console.error(boardError);
  }

  currentBoard.completed_count = completed;
  currentBoard.bingo_achieved = bingoAchieved;
  currentBoard.status = newStatus;

  bingoMessage.textContent = bingoAchieved
    ? "Bingo achieved."
    : "Square updated.";

  renderBoard();
}

async function markBoardFailed() {
  if (!currentBoard) {
    bingoMessage.textContent = "No board loaded.";
    return;
  }

  const { error } = await supabase
    .from("monthly_bingo_boards")
    .update({
      status: "failed",
      completed_at: new Date().toISOString()
    })
    .eq("user_id", user.id)
    .eq("id", currentBoard.id);

  if (error) {
    console.error(error);
    bingoMessage.textContent = "Could not mark board as failed.";
    return;
  }

  currentBoard.status = "failed";
  currentBoard.completed_at = new Date().toISOString();

  bingoMessage.textContent = "Board marked as failed.";
  renderBoard();
}

async function showArchive() {
  archivePanel.classList.remove("hidden");
  archiveList.innerHTML = "Loading...";

  const { data, error } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    archiveList.innerHTML = "Could not load archive.";
    return;
  }

  const boards = data || [];

  if (!boards.length) {
    archiveList.innerHTML = "No boards saved yet.";
    return;
  }

  archiveList.innerHTML = boards
    .map((board) => {
      const boardName =
        board.board_name || `${safeValue(board.board_month)} ${safeValue(board.board_year)}`;

      return `
        <div class="archive-item" data-board-id="${board.id}">
          <button class="archive-load-btn" type="button" data-action="load">
            <strong>${boardName}</strong>
            <span>${safeValue(board.status)} · ${safeValue(board.completed_count)}/25 · ${
              board.bingo_achieved ? "Bingo" : "No bingo"
            }</span>
          </button>

          <div class="archive-actions">
            <button type="button" data-action="rename">Rename</button>
            <button type="button" data-action="delete">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

bingoGrid.addEventListener("click", (event) => {
  const square = event.target.closest(".bingo-square");
  if (!square) return;

  toggleSquare(square.dataset.squareId);
});

archiveList.addEventListener("click", async (event) => {
  const item = event.target.closest(".archive-item");
  if (!item) return;

  const boardId = item.dataset.boardId;
  const actionButton = event.target.closest("[data-action]");
  const action = actionButton?.dataset.action;

  if (action === "load") {
    loadBoard(boardId);
    return;
  }

  if (action === "rename") {
    const currentName = item.querySelector("strong")?.textContent || "";
    const newName = prompt("Rename this bingo board:", currentName);

    if (!newName || !newName.trim()) return;

    const { error } = await supabase
      .from("monthly_bingo_boards")
      .update({ board_name: newName.trim() })
      .eq("user_id", user.id)
      .eq("id", boardId);

    if (error) {
      console.error(error);
      bingoMessage.textContent = "Could not rename board.";
      return;
    }

    if (currentBoard && String(currentBoard.id) === String(boardId)) {
      currentBoard.board_name = newName.trim();
      renderBoard();
    }

    showArchive();
    return;
  }

  if (action === "delete") {
    const confirmed = confirm("Delete this bingo board permanently?");

    if (!confirmed) return;

    const { error: squaresDeleteError } = await supabase
      .from("monthly_bingo_squares")
      .delete()
      .eq("user_id", user.id)
      .eq("board_id", boardId);

    if (squaresDeleteError) {
      console.error(squaresDeleteError);
      bingoMessage.textContent = "Could not delete board squares.";
      return;
    }

    const { error } = await supabase
      .from("monthly_bingo_boards")
      .delete()
      .eq("user_id", user.id)
      .eq("id", boardId);

    if (error) {
      console.error(error);
      bingoMessage.textContent = "Could not delete board.";
      return;
    }

    if (currentBoard && String(currentBoard.id) === String(boardId)) {
      renderEmptyBoard();
    }

    showArchive();
  }
});

async function loadOrCreateMonthlyBoard() {
  const month = getCurrentMonthName();
  const year = getCurrentYear();

  const { data: board, error } = await supabase
    .from("monthly_bingo_boards")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_month", month)
    .eq("board_year", year)
    .eq("board_type", "monthly")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error(error);
    renderEmptyBoard();
    return;
  }

  if (board) {
    await loadBoard(board.id);
    return;
  }

  await generateBoard("monthly");
}

generateMonthlyButton.addEventListener("click", () => generateBoard("monthly"));
generateRandomButton.addEventListener("click", () => generateBoard("random"));
archiveButton.addEventListener("click", showArchive);
closeArchiveButton.addEventListener("click", () => archivePanel.classList.add("hidden"));
failBoardButton.addEventListener("click", markBoardFailed);

fetchAlbums().then(loadOrCreateMonthlyBoard);