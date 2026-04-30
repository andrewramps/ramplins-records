import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const tableBody = document.getElementById("nowListeningTableBody");
const tableSummary = document.getElementById("tableSummary");

const statTotalListens = document.getElementById("statTotalListens");
const statUniqueArtists = document.getElementById("statUniqueArtists");
const statUniqueAlbums = document.getElementById("statUniqueAlbums");
const statUniqueGenres = document.getElementById("statUniqueGenres");

const statTopArtistLabel = document.getElementById("statTopArtistLabel");
const statTopArtistCount = document.getElementById("statTopArtistCount");
const statTopGenreLabel = document.getElementById("statTopGenreLabel");
const statTopGenreCount = document.getElementById("statTopGenreCount");
const statTopDayLabel = document.getElementById("statTopDayLabel");
const statTopDayCount = document.getElementById("statTopDayCount");
const statListeningDays = document.getElementById("statListeningDays");

const statTopNationality = document.getElementById("statTopNationality");
const statTopYear = document.getElementById("statTopYear");
const statAverageYear = document.getElementById("statAverageYear");
const statArtistsOnce = document.getElementById("statArtistsOnce");
const statTopUmbrella = document.getElementById("statTopUmbrella");
const statLatestListen = document.getElementById("statLatestListen");
const statEarliestListen = document.getElementById("statEarliestListen");
const statAlbumsLogged = document.getElementById("statAlbumsLogged");
const statAverageRating = document.getElementById("statAverageRating");
const statTopDecade = document.getElementById("statTopDecade");

const statLongestStreak = document.getElementById("statLongestStreak");
const statAvgListensPerDay = document.getElementById("statAvgListensPerDay");
const statTopAlbum = document.getElementById("statTopAlbum");

const topArtistsList = document.getElementById("topArtistsList");
const topGenresList = document.getElementById("topGenresList");
const topUmbrellasList = document.getElementById("topUmbrellasList");
const weekdayList = document.getElementById("weekdayList");

const rowsPerPageSelect = document.getElementById("rowsPerPageSelect");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const currentPageLabel = document.getElementById("currentPageLabel");
const paginationInfo = document.getElementById("paginationInfo");

const clearListeningLogBtn = document.getElementById("clearListeningLogBtn");

let allListeningRows = [];
let currentPage = 1;
let rowsPerPage = Number(rowsPerPageSelect?.value || 25);

function escapeHtml(value) {
  if (value === null || value === undefined || value === "") return "";

  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeText(value) {
  return String(value || "").trim();
}

function normalizeKey(value) {
  return normalizeText(value).toLowerCase();
}

function formatDate(dateString) {
  if (!dateString) return "—";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB");
}

function formatDateLong(dateString) {
  if (!dateString) return "—";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function safeCell(value) {
  if (value === null || value === undefined || value === "") {
    return `<span class="nl-empty-value">—</span>`;
  }

  return escapeHtml(value);
}

function countValues(values) {
  const counts = {};

  values.forEach((value) => {
    const cleaned = normalizeText(value);
    if (!cleaned) return;

    counts[cleaned] = (counts[cleaned] || 0) + 1;
  });

  return counts;
}

function getTopEntry(counts) {
  let topKey = "";
  let topCount = 0;

  for (const [key, count] of Object.entries(counts)) {
    if (count > topCount) {
      topKey = key;
      topCount = count;
    }
  }

  return { key: topKey, count: topCount };
}

function getSortedEntries(counts, limit = 5) {
  return Object.entries(counts)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .slice(0, limit)
    .map(([key, count]) => ({ key, count }));
}

function getUniqueAlbums(rows) {
  const set = new Set();

  rows.forEach((row) => {
    const artist = normalizeKey(row.artist);
    const album = normalizeKey(row.album);

    if (!artist && !album) return;

    set.add(`${artist}|||${album}`);
  });

  return set.size;
}

function formatListenText(row) {
  const album = normalizeText(row.album) || "Unknown album";
  const artist = normalizeText(row.artist) || "Unknown artist";

  return `${album} — ${artist}`;
}

function parseRating(value) {
  if (value === null || value === undefined || value === "") return null;

  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatRatingDisplay(value) {
  const rating = parseRating(value);

  if (rating === null) {
    return `<span class="nl-empty-value">—</span>`;
  }

  const rounded = Math.round(rating);
  return `${"★".repeat(rounded)}${rounded ? ` (${rounded}/5)` : ""}`;
}

function getDecade(year) {
  const num = Number(year);
  if (!Number.isFinite(num)) return "";

  const decade = Math.floor(num / 10) * 10;
  return `${decade}s`;
}

function getWeekdayName(dateString) {
  if (!dateString) return "";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-GB", { weekday: "long" });
}

function getDateKey(dateString) {
  if (!dateString) return "";

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function calculateLongestStreak(rows) {
  const uniqueDays = [...new Set(
    rows
      .map((row) => getDateKey(row.date_listened))
      .filter(Boolean)
  )].sort();

  if (!uniqueDays.length) return 0;

  let longest = 1;
  let current = 1;

  for (let i = 1; i < uniqueDays.length; i += 1) {
    const prev = new Date(uniqueDays[i - 1]);
    const curr = new Date(uniqueDays[i]);
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }

  return longest;
}

function calculateAverageListensPerDay(rows) {
  const uniqueDays = new Set(
    rows
      .map((row) => getDateKey(row.date_listened))
      .filter(Boolean)
  );

  if (!uniqueDays.size) return "0.0";

  return (rows.length / uniqueDays.size).toFixed(1);
}

function renderRankingList(targetEl, entries, subLabel) {
  if (!targetEl) return;

  if (!entries.length) {
    targetEl.innerHTML = `<div class="nl-ranking-empty">No data available.</div>`;
    return;
  }

  targetEl.innerHTML = entries.map((entry, index) => `
    <div class="nl-ranking-item">
      <span class="nl-ranking-rank">${index + 1}</span>
      <div class="nl-ranking-meta">
        <div class="nl-ranking-name">${escapeHtml(entry.key)}</div>
        <div class="nl-ranking-sub">${escapeHtml(subLabel)}</div>
      </div>
      <div class="nl-ranking-count">${entry.count}</div>
    </div>
  `).join("");
}

function renderWeekdayList(rows) {
  if (!weekdayList) return;

  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
  ];

  const counts = {
    Monday: 0,
    Tuesday: 0,
    Wednesday: 0,
    Thursday: 0,
    Friday: 0,
    Saturday: 0,
    Sunday: 0
  };

  rows.forEach((row) => {
    const day = getWeekdayName(row.date_listened);

    if (day && counts[day] !== undefined) {
      counts[day] += 1;
    }
  });

  const maxCount = Math.max(...Object.values(counts), 1);

  weekdayList.innerHTML = days.map((day) => {
    const count = counts[day];
    const percent = count === 0 ? 0 : (count / maxCount) * 100;

    return `
      <div class="nl-weekday-bar-row">
        <div class="nl-weekday-bar-label">${day}</div>
        <div class="nl-weekday-bar-track">
          <div class="nl-weekday-bar-fill" style="width: ${percent}%"></div>
        </div>
        <div class="nl-weekday-bar-value">${count}</div>
      </div>
    `;
  }).join("");
}

function setText(el, value) {
  if (el) el.textContent = value;
}

function setLoadingState() {
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="10" class="nl-table-message">Loading listening log...</td>
      </tr>
    `;
  }

  if (tableSummary) tableSummary.textContent = "Loading...";
  if (paginationInfo) paginationInfo.textContent = "Page 1 of 1";
  if (currentPageLabel) currentPageLabel.textContent = "Page 1";
  if (prevPageBtn) prevPageBtn.disabled = true;
  if (nextPageBtn) nextPageBtn.disabled = true;

  if (topArtistsList) topArtistsList.innerHTML = `<div class="nl-ranking-empty">Loading...</div>`;
  if (topGenresList) topGenresList.innerHTML = `<div class="nl-ranking-empty">Loading...</div>`;
  if (topUmbrellasList) topUmbrellasList.innerHTML = `<div class="nl-ranking-empty">Loading...</div>`;
  if (weekdayList) weekdayList.innerHTML = `<div class="nl-ranking-empty">Loading...</div>`;
}

function setEmptyState() {
  allListeningRows = [];
  currentPage = 1;

  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="10" class="nl-table-message">No listens logged yet.</td>
      </tr>
    `;
  }

  if (tableSummary) tableSummary.textContent = "0 logged albums";
  if (paginationInfo) paginationInfo.textContent = "Page 1 of 1";
  if (currentPageLabel) currentPageLabel.textContent = "Page 1";
  if (prevPageBtn) prevPageBtn.disabled = true;
  if (nextPageBtn) nextPageBtn.disabled = true;

  setText(statTotalListens, "0");
  setText(statUniqueArtists, "0");
  setText(statUniqueAlbums, "0");
  setText(statUniqueGenres, "0");

  setText(statTopArtistLabel, "—");
  setText(statTopArtistCount, "—");
  setText(statTopGenreLabel, "—");
  setText(statTopGenreCount, "—");
  setText(statTopDayLabel, "—");
  setText(statTopDayCount, "—");
  setText(statListeningDays, "0");

  setText(statTopNationality, "—");
  setText(statTopYear, "—");
  setText(statAverageYear, "—");
  setText(statArtistsOnce, "0");
  setText(statTopUmbrella, "—");
  setText(statLatestListen, "—");
  setText(statEarliestListen, "—");
  setText(statAlbumsLogged, "0");
  setText(statAverageRating, "—");
  setText(statTopDecade, "—");

  setText(statLongestStreak, "0 days");
  setText(statAvgListensPerDay, "0.0");
  setText(statTopAlbum, "—");

  if (topArtistsList) topArtistsList.innerHTML = `<div class="nl-ranking-empty">No artists yet.</div>`;
  if (topGenresList) topGenresList.innerHTML = `<div class="nl-ranking-empty">No genres yet.</div>`;
  if (topUmbrellasList) topUmbrellasList.innerHTML = `<div class="nl-ranking-empty">No umbrellas yet.</div>`;
  if (weekdayList) weekdayList.innerHTML = `<div class="nl-ranking-empty">No weekday data yet.</div>`;
}

function createAlbumLookup(albums) {
  const lookup = new Map();

  albums.forEach((album) => {
    const albumName = normalizeKey(album.album);
    const artistName = normalizeKey(album.artist);

    if (!albumName && !artistName) return;

    lookup.set(`${artistName}|||${albumName}`, album);
  });

  return lookup;
}

function createUmbrellaLookup(umbrellaRows) {
  const lookup = new Map();

  umbrellaRows.forEach((row) => {
    const artistKey = normalizeKey(row.artist);
    const umbrellaName = normalizeText(row.umbrella_name);

    if (!artistKey || !umbrellaName) return;

    if (!lookup.has(artistKey)) {
      lookup.set(artistKey, []);
    }

    if (!lookup.get(artistKey).includes(umbrellaName)) {
      lookup.get(artistKey).push(umbrellaName);
    }
  });

  return lookup;
}

function enrichLogRows(logRows, albums, umbrellaRows) {
  const albumLookup = createAlbumLookup(albums);
  const umbrellaLookup = createUmbrellaLookup(umbrellaRows);

  return logRows.map((logRow) => {
    const key = `${normalizeKey(logRow.artist)}|||${normalizeKey(logRow.album)}`;
    const match = albumLookup.get(key);

    const artist = normalizeText(match?.artist) || normalizeText(logRow.artist) || "";
    const artistKey = normalizeKey(artist);
    const umbrellas = umbrellaLookup.get(artistKey) || [];

    return {
      ...logRow,
      artist,
      album: normalizeText(match?.album) || normalizeText(logRow.album) || "",
      year: match?.year ?? logRow.year ?? "",
      rating: match?.rating ?? logRow.rating ?? "",
      genre_1: normalizeText(match?.genre_1) || normalizeText(logRow.genre_1) || "",
      genre_2: normalizeText(match?.genre_2) || normalizeText(logRow.genre_2) || "",
      genre_3: normalizeText(match?.genre_3) || normalizeText(logRow.genre_3) || "",
      umbrella_artist: umbrellas.join(", "),
      nationality: normalizeText(match?.nationality) || normalizeText(logRow.nationality) || ""
    };
  });
}

function renderStats(rows) {
  const totalListens = rows.length;
  const totalAlbums = rows.length;

  const artistCounts = countValues(rows.map((row) => row.artist));
  const genreCounts = countValues(
    rows.flatMap((row) => [row.genre_1, row.genre_2, row.genre_3])
  );
  const nationalityCounts = countValues(rows.map((row) => row.nationality));
  const yearCounts = countValues(rows.map((row) => row.year ? String(row.year) : ""));
  const dateCounts = countValues(rows.map((row) => row.date_listened));
  const decadeCounts = countValues(rows.map((row) => getDecade(row.year)));
  const albumCounts = countValues(rows.map((row) => row.album));
  const umbrellaCounts = countValues(
    rows.flatMap((row) =>
      normalizeText(row.umbrella_artist)
        .split(/\s*,\s*/)
        .map((part) => normalizeText(part))
        .filter(Boolean)
    )
  );

  const uniqueArtists = Object.keys(artistCounts).length;
  const uniqueGenres = Object.keys(genreCounts).length;
  const uniqueAlbums = getUniqueAlbums(rows);
  const listeningDays = Object.keys(dateCounts).length;

  const topArtist = getTopEntry(artistCounts);
  const topGenre = getTopEntry(genreCounts);
  const topNationality = getTopEntry(nationalityCounts);
  const topYear = getTopEntry(yearCounts);
  const topDay = getTopEntry(dateCounts);
  const topDecade = getTopEntry(decadeCounts);
  const topAlbum = getTopEntry(albumCounts);
  const topUmbrella = getTopEntry(umbrellaCounts);

  const artistsOnce = Object.values(artistCounts).filter((count) => count === 1).length;

  const yearValues = rows
    .map((row) => Number(row.year))
    .filter((year) => Number.isFinite(year));

  const averageYear = yearValues.length
    ? Math.round(yearValues.reduce((sum, year) => sum + year, 0) / yearValues.length)
    : null;

  const ratingValues = rows
    .map((row) => parseRating(row.rating))
    .filter((rating) => rating !== null);

  const averageRating = ratingValues.length
    ? (ratingValues.reduce((sum, rating) => sum + rating, 0) / ratingValues.length).toFixed(1)
    : null;

  const latest = rows[0];
  const earliest = rows[rows.length - 1];
  const longestStreak = calculateLongestStreak(rows);
  const avgListensPerDay = calculateAverageListensPerDay(rows);

  setText(statTotalListens, String(totalListens));
  setText(statUniqueArtists, String(uniqueArtists));
  setText(statUniqueAlbums, String(uniqueAlbums));
  setText(statUniqueGenres, String(uniqueGenres));

  setText(statTopArtistLabel, topArtist.count ? topArtist.key : "—");
  setText(statTopArtistCount, topArtist.count ? String(topArtist.count) : "—");

  setText(statTopGenreLabel, topGenre.count ? topGenre.key : "—");
  setText(statTopGenreCount, topGenre.count ? String(topGenre.count) : "—");

  setText(statTopDayLabel, topDay.count ? formatDateLong(topDay.key) : "—");
  setText(statTopDayCount, topDay.count ? String(topDay.count) : "—");

  setText(statListeningDays, String(listeningDays));

  setText(statTopNationality, topNationality.count ? `${topNationality.key} (${topNationality.count})` : "—");
  setText(statTopYear, topYear.count ? `${topYear.key} (${topYear.count})` : "—");
  setText(statAverageYear, averageYear ? String(averageYear) : "—");
  setText(statArtistsOnce, String(artistsOnce));
  setText(statTopUmbrella, topUmbrella.count ? `${topUmbrella.key} (${topUmbrella.count})` : "—");
  setText(statLatestListen, latest ? formatListenText(latest) : "—");
  setText(statEarliestListen, earliest ? formatListenText(earliest) : "—");
  setText(statAlbumsLogged, String(totalAlbums));
  setText(statAverageRating, averageRating ? `${averageRating}★` : "—");
  setText(statTopDecade, topDecade.count ? `${topDecade.key} (${topDecade.count})` : "—");

  setText(statLongestStreak, `${longestStreak} day${longestStreak === 1 ? "" : "s"}`);
  setText(statAvgListensPerDay, avgListensPerDay);
  setText(statTopAlbum, topAlbum.count ? `${topAlbum.key} (${topAlbum.count})` : "—");

  renderRankingList(topArtistsList, getSortedEntries(artistCounts, 5), "logged listens");
  renderRankingList(topGenresList, getSortedEntries(genreCounts, 5), "genre appearances");
  renderRankingList(topUmbrellasList, getSortedEntries(umbrellaCounts, 5), "umbrella listens");
  renderWeekdayList(rows);
  renderDailyTimeline(rows);

  if (tableSummary) {
    tableSummary.textContent = `${totalAlbums} logged ${totalAlbums === 1 ? "album" : "albums"}`;
  }
}

function renderDailyTimeline(rows) {
  const graph = document.getElementById("dailyTimelineGraph");
  if (!graph) return;

  const dayCounts = {};

  rows.forEach((row) => {
    const key = getDateKey(row.date_listened);
    if (!key) return;

    dayCounts[key] = (dayCounts[key] || 0) + 1;
  });

  const entries = Object.entries(dayCounts).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  if (!entries.length) {
    graph.innerHTML = `<div class="nl-ranking-empty">No daily listening data yet.</div>`;
    return;
  }

  const maxCount = Math.max(...entries.map((entry) => entry[1]), 1);

  graph.innerHTML = entries
    .map(([date, count]) => {
      const height = Math.max((count / maxCount) * 100, 8);

      return `
        <div class="daily-bar-wrap" title="${formatDateLong(date)} · ${count} listen${count === 1 ? "" : "s"}">
          <div class="daily-bar" style="height: ${height}%"></div>
          <span>${new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short"
          })}</span>
        </div>
      `;
    })
    .join("");
}

function renderTable(rows) {
  if (!tableBody) return;

  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));

  if (currentPage > totalPages) {
    currentPage = totalPages;
  }

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const pageRows = rows.slice(startIndex, endIndex);

  if (!pageRows.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="10" class="nl-table-message">No listens logged yet.</td>
      </tr>
    `;
  } else {
    tableBody.innerHTML = pageRows.map((row) => `
      <tr>
        <td>${safeCell(formatDate(row.date_listened))}</td>
        <td>${safeCell(row.album)}</td>
        <td>${safeCell(row.artist)}</td>
        <td>${safeCell(row.year)}</td>
        <td>${formatRatingDisplay(row.rating)}</td>
        <td>${safeCell(row.genre_1)}</td>
        <td>${safeCell(row.genre_2)}</td>
        <td>${safeCell(row.genre_3)}</td>
        <td>${safeCell(row.umbrella_artist)}</td>
        <td>${safeCell(row.nationality)}</td>
      </tr>
    `).join("");
  }

  if (currentPageLabel) {
    currentPageLabel.textContent = `Page ${currentPage}`;
  }

  if (paginationInfo) {
    paginationInfo.textContent = `Page ${currentPage} of ${totalPages}`;
  }

  if (prevPageBtn) {
    prevPageBtn.disabled = currentPage === 1;
  }

  if (nextPageBtn) {
    nextPageBtn.disabled = currentPage === totalPages;
  }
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

  if (boardError || !board) {
    console.error("No active bingo board found:", boardError);
    return;
  }

  const { data: squares, error: squaresError } = await supabase
    .from("monthly_bingo_squares")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_id", board.id)
    .eq("completed", false);

  if (squaresError) {
    console.error("Could not load bingo squares:", squaresError);
    return;
  }

  const matchingSquares = (squares || []).filter((square) =>
    albumMatchesBingoRule(listenedAlbum, square)
  );

  if (!matchingSquares.length) return;

  const matchingIds = matchingSquares.map((square) => square.id);

  const { error: updateError } = await supabase
    .from("monthly_bingo_squares")
    .update({
      completed: true,
      completed_at: new Date().toISOString(),
      completed_by_album_id: listenedAlbum.id,
      completed_by_album: listenedAlbum.album,
      completed_by_artist: listenedAlbum.artist
    })
    .eq("user_id", user.id)
    .in("id", matchingIds);

  if (updateError) {
    console.error("Could not auto-complete bingo squares:", updateError);
    return;
  }

  await updateBingoBoardStatus(board.id);
}


async function loadNowListeningPage() {
  setLoadingState();

  const [logResult, albumsResult, umbrellaResult] = await Promise.all([
    supabase
      .from("now_listening_log")
      .select("*")
      .eq("user_id", user.id)
      .order("date_listened", { ascending: false })
      .order("id", { ascending: false }),

    supabase
      .from("albums")
      .select("id, album, artist, year, rating, genre_1, genre_2, genre_3, nationality")
      .eq("user_id", user.id),

    supabase
      .from("umbrella_artists")
      .select("artist, umbrella_name")
      .eq("user_id", user.id)
  ]);

  if (logResult.error) {
    console.error("Error loading now listening log:", logResult.error);

    if (tableBody) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="10" class="nl-table-message">Could not load listening log.</td>
        </tr>
      `;
    }

    if (tableSummary) tableSummary.textContent = "Load failed";
    return;
  }

  if (albumsResult.error) {
    console.error("Error loading albums metadata:", albumsResult.error);
  }

  if (umbrellaResult.error) {
    console.error("Error loading umbrella artists:", umbrellaResult.error);
  }

  const logRows = Array.isArray(logResult.data) ? logResult.data : [];
  const albumRows = Array.isArray(albumsResult.data) ? albumsResult.data : [];
  const umbrellaRows = Array.isArray(umbrellaResult.data) ? umbrellaResult.data : [];

  if (!logRows.length) {
    setEmptyState();
    return;
  }

  const enrichedRows = enrichLogRows(logRows, albumRows, umbrellaRows);

  allListeningRows = enrichedRows;
  currentPage = 1;

  renderStats(allListeningRows);
  renderTable(allListeningRows);
}

function albumMatchesBingoRule(album, square) {
  const ruleType = square.rule_type;
  const ruleValue = square.rule_value;
  const ruleValue2 = square.rule_value_2;

  const albumGenres = [
    album.genre_1,
    album.genre_2,
    album.genre_3
  ]
    .filter(Boolean)
    .map((genre) => String(genre).toLowerCase());

  if (ruleType === "year") {
    return String(album.year) === String(ruleValue);
  }

  if (ruleType === "decade") {
    const year = Number(album.year);
    return year >= Number(ruleValue) && year <= Number(ruleValue2);
  }

  if (ruleType === "genre") {
    return albumGenres.includes(String(ruleValue).toLowerCase());
  }

  if (ruleType === "nationality") {
    return String(album.nationality).toLowerCase() === String(ruleValue).toLowerCase();
  }

  if (ruleType === "artist") {
    return String(album.artist).toLowerCase() === String(ruleValue).toLowerCase();
  }

  if (ruleType === "umbrella_artist") {
    return String(album.umbrella_artist).toLowerCase() === String(ruleValue).toLowerCase();
  }

  if (ruleType === "rating") {
    return String(album.rating) === String(ruleValue);
  }

  if (ruleType === "any_album") {
    return true;
  }

  if (ruleType === "missing_genre_3") {
    return !album.genre_3;
  }

  if (ruleType === "has_umbrella") {
    return !!album.umbrella_artist;
  }

  if (ruleType === "no_umbrella") {
    return !album.umbrella_artist;
  }

  return false;
}

async function updateBingoBoardStatus(boardId) {
  const { data: squares, error } = await supabase
    .from("monthly_bingo_squares")
    .select("*")
    .eq("user_id", user.id)
    .eq("board_id", boardId);

  if (error) {
    console.error("Could not reload bingo squares:", error);
    return;
  }

  const completedCount = (squares || []).filter((square) => square.completed).length;
  const bingoAchieved = checkForBingo(squares || []);
  const boardCompleted = completedCount === 25;

  const { error: updateError } = await supabase
    .from("monthly_bingo_boards")
    .update({
      completed_count: completedCount,
      bingo_achieved: bingoAchieved,
      status: boardCompleted ? "completed" : "active",
      completed_at: boardCompleted ? new Date().toISOString() : null
    })
    .eq("user_id", user.id)
    .eq("id", boardId);

  if (updateError) {
    console.error("Could not update bingo board:", updateError);
  }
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


clearListeningLogBtn?.addEventListener("click", async () => {
  const confirmed = window.confirm(
    "Are you sure you want to clear the entire listening log? This will also reset the stats."
  );

  if (!confirmed) return;

  clearListeningLogBtn.disabled = true;
  clearListeningLogBtn.textContent = "Clearing...";

  try {
    const { error } = await supabase
      .from("now_listening_log")
      .delete()
      .eq("user_id", user.id);

    if (error) throw error;

    allListeningRows = [];
    currentPage = 1;
    await loadNowListeningPage();
    alert("Listening log cleared.");
  } catch (err) {
    console.error("Error clearing listening log:", err);
    alert(`Could not clear listening log: ${err.message}`);
  } finally {
    clearListeningLogBtn.disabled = false;
    clearListeningLogBtn.textContent = "Clear listening log";
  }
});

rowsPerPageSelect?.addEventListener("change", () => {
  rowsPerPage = Number(rowsPerPageSelect.value) || 25;
  currentPage = 1;
  renderTable(allListeningRows);
});

prevPageBtn?.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderTable(allListeningRows);
  }
});

nextPageBtn?.addEventListener("click", () => {
  const totalPages = Math.max(1, Math.ceil(allListeningRows.length / rowsPerPage));

  if (currentPage < totalPages) {
    currentPage += 1;
    renderTable(allListeningRows);
  }
});

loadNowListeningPage();