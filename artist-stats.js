import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const CONFIG = {
  tableName: "albums",
  columns: {
    album: "album",
    artist: "artist",
    year: "year",
    genre1: "genre_1",
    genre2: "genre_2",
    genre3: "genre_3",
    rating: "rating",
    umbrella: "umbrella_artist",
  }
};

const artistSearchInput = document.getElementById("artistSearchInput");
const artistSuggestions = document.getElementById("artistSuggestions");
const emptyState = document.getElementById("emptyState");
const artistStatsContent = document.getElementById("artistStatsContent");

const artistName = document.getElementById("artistName");
const artistSummary = document.getElementById("artistSummary");
const heroAverageRating = document.getElementById("heroAverageRating");
const keyStatsGrid = document.getElementById("keyStatsGrid");

const highestRatedAlbum = document.getElementById("highestRatedAlbum");
const lowestRatedAlbum = document.getElementById("lowestRatedAlbum");
const ratingDistribution = document.getElementById("ratingDistribution");
const fiveStarAlbums = document.getElementById("fiveStarAlbums");

const decadeDonutGrid = document.getElementById("decadeDonutGrid");
const decadeTotalAlbums = document.getElementById("decadeTotalAlbums");
const decadeActiveSpan = document.getElementById("decadeActiveSpan");

const genreKeyList = document.getElementById("genreKeyList");
const genrePieChart = document.getElementById("genrePieChart");

const umbrellaSection = document.getElementById("umbrellaSection");
const umbrellaStatsGrid = document.getElementById("umbrellaStatsGrid");

const albumTableBody = document.getElementById("albumTableBody");

let allAlbums = [];
let allArtists = [];

init();

async function init() {
  const { data, error } = await supabase
  .from(CONFIG.tableName)
  .select("*")
  .eq("user_id", user.id);

  if (error) {
    console.error(error);
    emptyState.innerHTML = `
      <h2>Could not load artist stats</h2>
      <p>Check your Supabase table and column names.</p>
    `;
    return;
  }

  allAlbums = data || [];
  allArtists = getUniqueArtists(allAlbums);
}

artistSearchInput.addEventListener("input", () => {
  const query = normalise(artistSearchInput.value);
  artistSuggestions.innerHTML = "";

  if (!query) return;

  const matches = allArtists
    .filter((artist) => normalise(artist).includes(query))
    .slice(0, 12);

  if (!matches.length) {
    artistSuggestions.innerHTML = `<div class="artist-suggestion">No artists found</div>`;
    return;
  }

  matches.forEach((artist) => {
    const item = document.createElement("div");
    item.className = "artist-suggestion";
    item.textContent = artist;

    item.addEventListener("click", () => {
      artistSearchInput.value = artist;
      artistSuggestions.innerHTML = "";
      renderArtistStats(artist);
    });

    artistSuggestions.appendChild(item);
  });
});

function renderArtistStats(selectedArtist) {
  const c = CONFIG.columns;

  const artistAlbums = allAlbums.filter(
    (row) => normalise(row[c.artist]) === normalise(selectedArtist)
  );

  if (!artistAlbums.length) return;

  const stats = calculateArtistStats(selectedArtist, artistAlbums);

  emptyState.classList.add("hidden");
  artistStatsContent.classList.remove("hidden");

  artistName.textContent = selectedArtist;
  artistSummary.textContent =
    `${stats.totalAlbums} albums in database · ` +
    `Active span: ${stats.activeSpanText} · ` +
    `Primary genre: ${stats.primaryGenre || "Unknown"}`;

  heroAverageRating.textContent = stats.averageRatingText;

  renderKeyStats(stats);
  renderRatingSection(stats);
  renderDecadeDonuts(stats);
  renderGenreSection(stats);
  renderUmbrellaSection(stats, selectedArtist);
  renderAlbumTable(artistAlbums);
}

function calculateArtistStats(selectedArtist, artistAlbums) {
  const c = CONFIG.columns;

  const years = artistAlbums
    .map((row) => Number(row[c.year]))
    .filter(Number.isFinite);

  const ratings = artistAlbums
    .map((row) => row[c.rating])
    .filter((rating) => rating !== null && rating !== undefined && rating !== "")
    .map(Number)
    .filter(Number.isFinite);

  const firstYear = years.length ? Math.min(...years) : null;
  const latestYear = years.length ? Math.max(...years) : null;

  const albumsByDecadeMap = countBy(artistAlbums, (row) => getDecade(row[c.year]));
  const genres = getAllGenres(artistAlbums);
  const genreMap = countArray(genres);

  const primaryGenre = getTopEntry(genreMap)?.[0] || null;
  const secondaryGenre = getSortedEntries(genreMap)[1]?.[0] || null;

  const highestRated = getHighestRatedAlbums(artistAlbums);
  const lowestRated = getLowestRatedAlbums(artistAlbums);
  const fiveStar = artistAlbums.filter((row) => isRated(row[c.rating]) && Number(row[c.rating]) === 5);

  const umbrellaName = artistAlbums.find((row) => row[c.umbrella])?.[c.umbrella] || null;

  return {
    selectedArtist,
    rows: artistAlbums,
    totalAlbums: artistAlbums.length,
    uniqueAlbums: new Set(artistAlbums.map((row) => row[c.album])).size,

    firstYear,
    latestYear,
    activeYearsCount: new Set(years).size,
    activeSpanText: firstYear && latestYear ? `${firstYear}–${latestYear}` : "Unknown",

    longestGap: getLongestYearGap(years),
    averageGap: getAverageYearGap(years),

    albumsByDecadeMap,

    primaryGenre,
    secondaryGenre,
    genreMap,
    genreDiversity: Object.keys(genreMap).length,
    genreConsistency: calculateGenreConsistency(genreMap),

    ratedAlbumsCount: ratings.length,
    unratedAlbumsCount: artistAlbums.length - ratings.length,
    averageRatingText: ratings.length ? `${average(ratings).toFixed(2)} / 5` : "No ratings",

    highestRated,
    lowestRated,
    fiveStar,
    ratingDistribution: getRatingDistribution(artistAlbums),

    umbrellaName
  };
}

function renderKeyStats(stats) {
  keyStatsGrid.innerHTML = "";

  const cards = [
    ["Total Albums", stats.totalAlbums],
    ["First Year", stats.firstYear || "—"],
    ["Latest Year", stats.latestYear || "—"],
    ["Active Years", stats.activeYearsCount],
    ["Longest Gap", `${stats.longestGap} yrs`],
    ["Average Gap", `${stats.averageGap} yrs`],
    ["Genres", stats.genreDiversity],
    ["Rated Albums", stats.ratedAlbumsCount],
    ["Unrated Albums", stats.unratedAlbumsCount],
    ["5/5 Albums", stats.fiveStar.length],
  ];

  cards.forEach(([label, value]) => {
    keyStatsGrid.appendChild(createStatCard(label, value));
  });
}

function renderRatingSection(stats) {
  highestRatedAlbum.textContent = stats.highestRated.length
    ? stats.highestRated.map(formatRatedAlbum).join(" · ")
    : "No rated albums";

  lowestRatedAlbum.textContent = stats.lowestRated.length
    ? stats.lowestRated.map(formatRatedAlbum).join(" · ")
    : "No rated albums";

  const maxRatingCount = Math.max(...Object.values(stats.ratingDistribution), 1);

ratingDistribution.innerHTML = [5, 4, 3, 2, 1].map((rating) => {
  const count = stats.ratingDistribution[rating] || 0;
  const width = (count / maxRatingCount) * 100;

  return `
    <div class="rating-bar-row">
      <span class="rating-bar-label">${rating}/5</span>
      <div class="rating-bar-track">
        <div class="rating-bar-fill" style="width: ${width}%"></div>
      </div>
      <strong>${count}</strong>
    </div>
  `;
}).join("");

  fiveStarAlbums.innerHTML = "";

  if (!stats.fiveStar.length) {
    fiveStarAlbums.innerHTML = `<span class="pill">No 5/5 albums yet</span>`;
    return;
  }

  stats.fiveStar.forEach((row) => {
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = row[CONFIG.columns.album];
    fiveStarAlbums.appendChild(pill);
  });
}

function renderDecadeDonuts(stats) {
  const entries = Object.entries(stats.albumsByDecadeMap)
    .filter(([decade]) => decade !== "Unknown")
    .sort((a, b) => Number(a[0].replace("s", "")) - Number(b[0].replace("s", "")));

  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  const colors = ["#a2682a", "#d98c28", "#5f9f4a", "#3d73b9", "#7b5ab6", "#2aa1a8"];

  decadeDonutGrid.innerHTML = entries.map(([decade, count], index) => {
    const percent = total ? ((count / total) * 100).toFixed(1) : 0;
    const color = colors[index % colors.length];

    return `
      <article class="decade-donut-item">
        <div class="decade-donut" style="--percent:${percent}; --donut-color:${color};">
          <div class="decade-donut-inner">
            <strong>${count}</strong>
            <span>${count === 1 ? "album" : "albums"}</span>
          </div>
        </div>
        <h4>${escapeHtml(decade)}</h4>
        <p style="color:${color};">${percent}%</p>
      </article>
    `;
  }).join("");

  decadeTotalAlbums.textContent = stats.totalAlbums;
  decadeActiveSpan.textContent = stats.activeSpanText;
}

function renderGenreSection(stats) {
  renderGenreKey(stats.genreMap);
  renderPieChart(genrePieChart, stats.genreMap);
}

function renderGenreKey(genreMap) {
  genreKeyList.innerHTML = "";

  const entries = getSortedEntries(genreMap);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);

  if (!entries.length) {
    genreKeyList.innerHTML = `<p>Not enough genre data.</p>`;
    return;
  }

  entries.forEach(([genre, count], index) => {
    const percent = total ? ((count / total) * 100).toFixed(1) : 0;

    const row = document.createElement("div");
    row.className = "genre-key-row";
    row.innerHTML = `
      <span class="genre-dot genre-dot-${index % 8}"></span>
      <strong>${escapeHtml(genre)}</strong>
      <span>${count}</span>
      <span>${percent}%</span>
    `;
    genreKeyList.appendChild(row);
  });
}

function renderPieChart(canvas, genreMap) {
  const ctx = canvas.getContext("2d");
  const entries = getSortedEntries(genreMap);

  const width = canvas.clientWidth || 360;
  const height = 280;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (!entries.length) return;

  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  const colors = ["#a2682a", "#d98c28", "#5f9f4a", "#3d73b9", "#7b5ab6", "#2aa1a8", "#bf4f4f", "#6f6f6f"];

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.42;

  let startAngle = -Math.PI / 2;

  entries.forEach(([, count], index) => {
    const sliceAngle = (count / total) * Math.PI * 2;
    const endAngle = startAngle + sliceAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = colors[index % colors.length];
    ctx.fill();

    ctx.strokeStyle = "#fffaf4";
    ctx.lineWidth = 2;
    ctx.stroke();

    const percent = ((count / total) * 100).toFixed(1);

    if (percent >= 8) {
      const midAngle = startAngle + sliceAngle / 2;
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 14px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${percent}%`,
        cx + Math.cos(midAngle) * radius * 0.62,
        cy + Math.sin(midAngle) * radius * 0.62
      );
    }

    startAngle = endAngle;
  });
}

function renderUmbrellaSection(stats, selectedArtist) {
  const c = CONFIG.columns;

  if (!stats.umbrellaName) {
    umbrellaSection.classList.add("hidden");
    return;
  }

  const umbrellaRows = allAlbums.filter(
    (row) => normalise(row[c.umbrella]) === normalise(stats.umbrellaName)
  );

  const umbrellaArtists = new Set(umbrellaRows.map((row) => row[c.artist]).filter(Boolean));

  const contribution = umbrellaRows.length
    ? ((stats.totalAlbums / umbrellaRows.length) * 100).toFixed(1)
    : "0";

  umbrellaStatsGrid.innerHTML = "";
  [
    ["Umbrella", stats.umbrellaName],
    ["Umbrella Albums", umbrellaRows.length],
    ["Artists in Umbrella", umbrellaArtists.size],
    [`${selectedArtist} Contribution`, `${contribution}%`],
  ].forEach(([label, value]) => {
    umbrellaStatsGrid.appendChild(createStatCard(label, value));
  });

  umbrellaSection.classList.remove("hidden");
}

function renderAlbumTable(rows) {
  const c = CONFIG.columns;

  albumTableBody.innerHTML = "";

  [...rows]
    .sort((a, b) => Number(a[c.year]) - Number(b[c.year]))
    .forEach((row) => {
      const genres = [row[c.genre1], row[c.genre2], row[c.genre3]].filter(Boolean).join(", ");

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(row[c.album] || "Unknown album")}</td>
        <td>${escapeHtml(row[c.year] || "—")}</td>
        <td>${escapeHtml(genres || "—")}</td>
        <td>${isRated(row[c.rating]) ? `${escapeHtml(row[c.rating])}/5` : "—"}</td>
      `;
      albumTableBody.appendChild(tr);
    });
}

function createStatCard(label, value) {
  const card = document.createElement("article");
  card.className = "stat-card";
  card.innerHTML = `<span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong>`;
  return card;
}

function isRated(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

function getUniqueArtists(rows) {
  return [...new Set(
    rows.map((row) => row[CONFIG.columns.artist]).filter(Boolean).map((artist) => String(artist).trim())
  )].sort((a, b) => a.localeCompare(b));
}

function getAllGenres(rows) {
  const c = CONFIG.columns;
  return rows.flatMap((row) => [row[c.genre1], row[c.genre2], row[c.genre3]].filter(Boolean).map((g) => String(g).trim()));
}

function countBy(rows, getter) {
  return rows.reduce((acc, row) => {
    const key = getter(row);
    if (!key && key !== 0) return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function countArray(items) {
  return items.reduce((acc, item) => {
    if (!item) return acc;
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});
}

function getSortedEntries(map) {
  return Object.entries(map).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return String(a[0]).localeCompare(String(b[0]));
  });
}

function getTopEntry(map) {
  return getSortedEntries(map)[0] || null;
}

function getDecade(year) {
  const numericYear = Number(year);
  if (!Number.isFinite(numericYear)) return "Unknown";
  return `${Math.floor(numericYear / 10) * 10}s`;
}

function average(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
}

function getHighestRatedAlbums(rows) {
  const c = CONFIG.columns;
  const rated = rows.filter((row) => isRated(row[c.rating]));
  if (!rated.length) return [];
  const maxRating = Math.max(...rated.map((row) => Number(row[c.rating])));
  return rated.filter((row) => Number(row[c.rating]) === maxRating);
}

function getLowestRatedAlbums(rows) {
  const c = CONFIG.columns;
  const rated = rows.filter((row) => isRated(row[c.rating]));
  if (!rated.length) return [];
  const minRating = Math.min(...rated.map((row) => Number(row[c.rating])));
  return rated.filter((row) => Number(row[c.rating]) === minRating);
}

function getRatingDistribution(rows) {
  const c = CONFIG.columns;

  return rows.reduce((acc, row) => {
    if (!isRated(row[c.rating])) return acc;
    const rating = Number(row[c.rating]);
    acc[rating] = (acc[rating] || 0) + 1;
    return acc;
  }, {});
}

function getLongestYearGap(years) {
  const uniqueYears = [...new Set(years)].sort((a, b) => a - b);
  if (uniqueYears.length < 2) return 0;

  let longest = 0;
  for (let i = 1; i < uniqueYears.length; i++) {
    longest = Math.max(longest, uniqueYears[i] - uniqueYears[i - 1]);
  }

  return longest;
}

function getAverageYearGap(years) {
  const uniqueYears = [...new Set(years)].sort((a, b) => a - b);
  if (uniqueYears.length < 2) return 0;

  const gaps = [];
  for (let i = 1; i < uniqueYears.length; i++) {
    gaps.push(uniqueYears[i] - uniqueYears[i - 1]);
  }

  return average(gaps).toFixed(1);
}

function calculateGenreConsistency(genreMap) {
  const entries = Object.entries(genreMap);
  if (!entries.length) return 0;

  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  const highest = Math.max(...entries.map(([, value]) => value));

  return ((highest / total) * 100).toFixed(1);
}

function formatRatedAlbum(row) {
  const c = CONFIG.columns;
  return `${row[c.album]} — ${row[c.rating]}/5`;
}

function normalise(value) {
  return String(value || "").trim().toLowerCase();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}