import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

let albums = [];
let umbrellaRows = [];
let artistToUmbrellas = new Map();

function normalizeText(value) {
  return String(value || "").trim();
}

function normalizeKey(value) {
  return normalizeText(value).toLowerCase();
}

function escapeHtml(value) {
  if (value === null || value === undefined || value === "") return "";

  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getAlbumTitle(row) {
  return normalizeText(row.album || row.album_title || row.title || row.name);
}

function getArtist(row) {
  return normalizeText(row.artist || row.artist_name);
}

function getYear(row) {
  return Number(row.year || row.release_year || row.album_year);
}

function getGenres(row) {
  return [
    row.genre,
    row.genre_1,
    row.genre_2,
    row.genre_3,
    row.genres_1,
    row.genres_2,
    row.genres_3
  ]
    .map(normalizeText)
    .filter(Boolean);
}

function isVariousArtist(artist) {
  return normalizeKey(artist) === "various";
}

function getDecade(year) {
  if (!year) return "";
  return `${Math.floor(year / 10) * 10}s`;
}

function getDecadeNumber(decade) {
  return Number(String(decade).slice(0, 4));
}

function sortDesc(rows, key) {
  return [...rows].sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0));
}

function sortAsc(rows, key) {
  return [...rows].sort((a, b) => Number(a[key] || 0) - Number(b[key] || 0));
}

function buildArtistUmbrellaLookup(rows) {
  const lookup = new Map();

  rows.forEach((row) => {
    const artistKey = normalizeKey(row.artist);
    const umbrellaName = normalizeText(row.umbrella_name);

    if (!artistKey || !umbrellaName) return;

    if (!lookup.has(artistKey)) {
      lookup.set(artistKey, new Set());
    }

    lookup.get(artistKey).add(umbrellaName);
  });

  return lookup;
}

function getYearCounts(years) {
  const counts = new Map();

  years.forEach((year) => {
    const yearNumber = Number(year);
    if (!yearNumber) return;
    counts.set(yearNumber, (counts.get(yearNumber) || 0) + 1);
  });

  return counts;
}

function formatYearsWithCounts(yearCounts) {
  if (!yearCounts) return "";

  return [...yearCounts.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([year, count]) => count > 1 ? `${year} (${count})` : String(year))
    .join(", ");
}

function getTopMapEntry(map) {
  return [...map.entries()].sort((a, b) => b[1] - a[1])[0] || null;
}

function getYearStats(years) {
  const sortedYears = [...new Set(years.map(Number))]
    .filter(Boolean)
    .sort((a, b) => a - b);

  const gaps = [];

  for (let i = 1; i < sortedYears.length; i++) {
    gaps.push(sortedYears[i] - sortedYears[i - 1]);
  }

  let longestStreak = 0;
  let currentStreak = 0;

  sortedYears.forEach((year, index) => {
    if (index === 0 || year === sortedYears[index - 1] + 1) {
      currentStreak++;
    } else {
      currentStreak = 1;
    }

    longestStreak = Math.max(longestStreak, currentStreak);
  });

  return {
    years: sortedYears,
    yearCounts: getYearCounts(years),
    yearCount: sortedYears.length,
    firstYear: sortedYears[0] || null,
    latestYear: sortedYears[sortedYears.length - 1] || null,
    span: sortedYears.length ? sortedYears[sortedYears.length - 1] - sortedYears[0] : 0,
    longestGap: gaps.length ? Math.max(...gaps) : 0,
    longestStreak
  };
}

function getLongestCollectionRun(yearRows) {
  const years = yearRows.map((row) => row.year).sort((a, b) => a - b);

  let best = [];
  let current = [];

  years.forEach((year, index) => {
    if (index === 0 || year === years[index - 1] + 1) {
      current.push(year);
    } else {
      if (current.length > best.length) best = current;
      current = [year];
    }
  });

  if (current.length > best.length) best = current;

  return {
    length: best.length,
    start: best[0] || null,
    end: best[best.length - 1] || null
  };
}

function getLargestYearGap(yearRows) {
  const years = yearRows.map((row) => row.year).sort((a, b) => a - b);

  let biggest = {
    gap: 0,
    from: null,
    to: null
  };

  for (let i = 1; i < years.length; i++) {
    const gap = years[i] - years[i - 1];

    if (gap > biggest.gap) {
      biggest = {
        gap,
        from: years[i - 1],
        to: years[i]
      };
    }
  }

  return biggest;
}

function getYearChanges(yearRows) {
  const rows = [...yearRows].sort((a, b) => a.year - b.year);
  const changes = [];

  for (let i = 1; i < rows.length; i++) {
    changes.push({
      from: rows[i - 1].year,
      to: rows[i].year,
      fromTotal: rows[i - 1].total,
      toTotal: rows[i].total,
      change: rows[i].total - rows[i - 1].total
    });
  }

  return changes;
}

function getFiveYearPeriods(yearRows) {
  const yearMap = new Map(yearRows.map((row) => [row.year, row.total]));
  const years = [...yearMap.keys()].sort((a, b) => a - b);

  if (!years.length) return [];

  const start = years[0];
  const end = years[years.length - 1];
  const periods = [];

  for (let year = start; year <= end - 4; year++) {
    let total = 0;

    for (let offset = 0; offset < 5; offset++) {
      total += yearMap.get(year + offset) || 0;
    }

    periods.push({
      start: year,
      end: year + 4,
      label: `${year}–${year + 4}`,
      total,
      average: (total / 5).toFixed(1)
    });
  }

  return periods;
}

function renderTableRows(tbodyId, rows, renderRow, emptyMessage = "No data available.") {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;

  if (!rows || !rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-row">${emptyMessage}</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = rows.map(renderRow).join("");
}

function renderOverviewCards(stats) {
  const container = document.getElementById("overviewCards");
  if (!container) return;

  container.innerHTML = `
    <article class="stat-tile">
      <span>Total Years</span>
      <strong>${escapeHtml(stats.totalYears)}</strong>
    </article>

    <article class="stat-tile">
      <span>Earliest Year</span>
      <strong>${escapeHtml(stats.earliestYear || "—")}</strong>
    </article>

    <article class="stat-tile">
      <span>Latest Year</span>
      <strong>${escapeHtml(stats.latestYear || "—")}</strong>
    </article>

    <article class="stat-tile">
      <span>Biggest Year</span>
      <strong>${escapeHtml(stats.topYear?.year || "—")}</strong>
      <small>${escapeHtml(stats.topYear?.total || 0)} albums</small>
    </article>

    <article class="stat-tile">
      <span>Biggest Decade</span>
      <strong>${escapeHtml(stats.topDecade?.decade || "—")}</strong>
      <small>${escapeHtml(stats.topDecade?.total || 0)} albums</small>
    </article>

    <article class="stat-tile">
      <span>Average Per Year</span>
      <strong>${escapeHtml(stats.averageAlbumsPerYear)}</strong>
      <small>albums</small>
    </article>

    <article class="stat-tile">
      <span>Longest Run</span>
      <strong>${escapeHtml(stats.longestRun.length)}</strong>
      <small>${escapeHtml(stats.longestRun.start || "—")}–${escapeHtml(stats.longestRun.end || "—")}</small>
    </article>

    <article class="stat-tile">
      <span>Largest Gap</span>
      <strong>${escapeHtml(stats.largestGap.gap)}</strong>
      <small>${escapeHtml(stats.largestGap.from || "—")}–${escapeHtml(stats.largestGap.to || "—")}</small>
    </article>
  `;
}

function renderFacts(stats) {
  const container = document.getElementById("timeFacts");
  if (!container) return;

  const facts = [
    {
      label: "Most Represented Year",
      value: stats.topYear?.year || "—",
      detail: `${stats.topYear?.total || 0} albums`
    },
    {
      label: "Most Represented Decade",
      value: stats.topDecade?.decade || "—",
      detail: `${stats.topDecade?.total || 0} albums`
    },
    {
      label: "Most Diverse Year",
      value: stats.mostDiverseYear?.year || "—",
      detail: `${stats.mostDiverseYear?.genreCount || 0} genres`
    },
    {
      label: "Most Diverse Decade",
      value: stats.mostDiverseDecade?.decade || "—",
      detail: `${stats.mostDiverseDecade?.genreCount || 0} genres`
    },
    {
      label: "Biggest Increase",
      value: `${stats.biggestIncrease?.from || "—"}–${stats.biggestIncrease?.to || "—"}`,
      detail: `+${stats.biggestIncrease?.change || 0} albums`
    },
    {
      label: "Biggest Drop",
      value: `${stats.biggestDrop?.from || "—"}–${stats.biggestDrop?.to || "—"}`,
      detail: `${stats.biggestDrop?.change || 0} albums`
    },
    {
      label: "Strongest 5-Year Period",
      value: stats.bestFiveYearPeriod?.label || "—",
      detail: `${stats.bestFiveYearPeriod?.total || 0} albums`
    },
    {
      label: "Longest Timeline Gap",
      value: `${stats.largestGap.from || "—"}–${stats.largestGap.to || "—"}`,
      detail: `${stats.largestGap.gap || 0} year gap`
    }
  ];

  container.innerHTML = facts.map((fact) => `
    <article class="fact-card">
      <span>${escapeHtml(fact.label)}</span>
      <strong>${escapeHtml(fact.value)}</strong>
      <small>${escapeHtml(fact.detail)}</small>
    </article>
  `).join("");
}

function calculateStats() {
  const years = new Map();
  const decades = new Map();
  const artists = new Map();
  const umbrellas = new Map();
  const genres = new Map();

  albums.forEach((album) => {
    const title = getAlbumTitle(album);
    const artist = getArtist(album);
    const artistKey = normalizeKey(artist);
    const year = getYear(album);
    const decade = getDecade(year);
    const albumGenres = getGenres(album);

    if (!artist || !artistKey || !year) return;
    if (isVariousArtist(artist)) return;

    if (!years.has(year)) {
      years.set(year, {
        year,
        total: 0,
        artists: new Set(),
        genres: new Set(),
        genreCounts: new Map(),
        albums: []
      });
    }

    const yearEntry = years.get(year);
    yearEntry.total++;
    yearEntry.artists.add(artist);
    yearEntry.albums.push(title);

    albumGenres.forEach((genre) => {
      yearEntry.genres.add(genre);
      yearEntry.genreCounts.set(genre, (yearEntry.genreCounts.get(genre) || 0) + 1);
    });

    if (!decades.has(decade)) {
      decades.set(decade, {
        decade,
        total: 0,
        artists: new Set(),
        genres: new Set(),
        genreCounts: new Map()
      });
    }

    const decadeEntry = decades.get(decade);
    decadeEntry.total++;
    decadeEntry.artists.add(artist);

    albumGenres.forEach((genre) => {
      decadeEntry.genres.add(genre);
      decadeEntry.genreCounts.set(genre, (decadeEntry.genreCounts.get(genre) || 0) + 1);
    });

    if (!artists.has(artistKey)) {
      artists.set(artistKey, {
        name: artist,
        total: 0,
        years: [],
        decades: new Set()
      });
    }

    const artistEntry = artists.get(artistKey);
    artistEntry.total++;
    artistEntry.years.push(year);
    artistEntry.decades.add(decade);

    const artistUmbrellas = artistToUmbrellas.get(artistKey) || new Set();

    artistUmbrellas.forEach((umbrellaName) => {
      if (!umbrellas.has(umbrellaName)) {
        umbrellas.set(umbrellaName, {
          name: umbrellaName,
          total: 0,
          years: [],
          decades: new Set(),
          artists: new Set()
        });
      }

      const umbrellaEntry = umbrellas.get(umbrellaName);
      umbrellaEntry.total++;
      umbrellaEntry.years.push(year);
      umbrellaEntry.decades.add(decade);
      umbrellaEntry.artists.add(artist);
    });

    albumGenres.forEach((genre) => {
      if (!genres.has(genre)) {
        genres.set(genre, {
          name: genre,
          total: 0,
          years: [],
          decades: new Set()
        });
      }

      const genreEntry = genres.get(genre);
      genreEntry.total++;
      genreEntry.years.push(year);
      genreEntry.decades.add(decade);
    });
  });

  const yearRows = [...years.values()].map((row) => {
    const topGenre = getTopMapEntry(row.genreCounts);

    return {
      ...row,
      artistCount: row.artists.size,
      genreCount: row.genres.size,
      topGenre: topGenre ? topGenre[0] : "—",
      topGenreCount: topGenre ? topGenre[1] : 0
    };
  });

  const decadeRows = [...decades.values()].map((row) => {
    const topGenre = getTopMapEntry(row.genreCounts);

    return {
      ...row,
      artistCount: row.artists.size,
      genreCount: row.genres.size,
      topGenre: topGenre ? topGenre[0] : "—",
      topGenreCount: topGenre ? topGenre[1] : 0,
      topGenreShare: row.total ? `${Math.round((Number(topGenre?.[1] || 0) / row.total) * 100)}%` : "0%"
    };
  });

  const artistRows = [...artists.values()].map((artist) => {
    const yearStats = getYearStats(artist.years);

    return {
      ...artist,
      ...yearStats,
      decadeCount: artist.decades.size,
      decades: [...artist.decades].sort()
    };
  });

  const umbrellaRowsCalculated = [...umbrellas.values()].map((umbrella) => {
    const yearStats = getYearStats(umbrella.years);

    return {
      ...umbrella,
      ...yearStats,
      decadeCount: umbrella.decades.size,
      decades: [...umbrella.decades].sort(),
      artistCount: umbrella.artists.size,
      artists: [...umbrella.artists].sort()
    };
  });

  const genreRows = [...genres.values()].map((genre) => {
    const yearStats = getYearStats(genre.years);

    return {
      ...genre,
      ...yearStats,
      decadeCount: genre.decades.size,
      decades: [...genre.decades].sort()
    };
  });

  const sortedYears = [...yearRows].sort((a, b) => a.year - b.year);
  const yearChanges = getYearChanges(sortedYears);
  const fiveYearPeriods = getFiveYearPeriods(yearRows);

  const earliestYear = sortedYears[0]?.year || null;
  const latestYear = sortedYears[sortedYears.length - 1]?.year || null;

  return {
    totalYears: yearRows.length,
    earliestYear,
    latestYear,
    topYear: sortDesc(yearRows, "total")[0],
    topDecade: sortDesc(decadeRows, "total")[0],
    averageAlbumsPerYear: yearRows.length
      ? (yearRows.reduce((sum, row) => sum + row.total, 0) / yearRows.length).toFixed(1)
      : "0",
    longestRun: getLongestCollectionRun(yearRows),
    largestGap: getLargestYearGap(yearRows),
    mostDiverseYear: sortDesc(yearRows, "genreCount")[0],
    mostDiverseDecade: sortDesc(decadeRows, "genreCount")[0],
    biggestIncrease: sortDesc(yearChanges, "change")[0],
    biggestDrop: sortAsc(yearChanges, "change")[0],
    bestFiveYearPeriod: sortDesc(fiveYearPeriods, "total")[0],
    weakestFiveYearPeriod: sortAsc(fiveYearPeriods, "total")[0],
    yearRows,
    decadeRows,
    artistRows,
    umbrellaRows: umbrellaRowsCalculated,
    genreRows
  };
}

function renderStats(stats) {
  renderOverviewCards(stats);
  renderFacts(stats);

  renderTableRows("topYearsBody", sortDesc(stats.yearRows, "total").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.year)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(`${row.topGenre} (${row.topGenreCount})`)}</td>
    </tr>
  `);

  renderTableRows("diverseYearsBody", sortDesc(stats.yearRows, "genreCount").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.year)}</td>
      <td>${escapeHtml(row.genreCount)}</td>
      <td>${escapeHtml(row.artistCount)}</td>
    </tr>
  `);

  renderTableRows("allYearsBody", [...stats.yearRows].sort((a, b) => a.year - b.year), (row) => `
    <tr>
      <td>${escapeHtml(row.year)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(row.genreCount)}</td>
      <td>${escapeHtml(`${row.topGenre} (${row.topGenreCount})`)}</td>
    </tr>
  `);

  renderTableRows("decadesBody", [...stats.decadeRows].sort((a, b) => getDecadeNumber(a.decade) - getDecadeNumber(b.decade)), (row) => `
    <tr>
      <td>${escapeHtml(row.decade)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(row.artistCount)}</td>
      <td>${escapeHtml(`${row.topGenre} (${row.topGenreCount})`)}</td>
    </tr>
  `);

  renderTableRows("diverseDecadesBody", [...stats.decadeRows].sort((a, b) => getDecadeNumber(a.decade) - getDecadeNumber(b.decade)), (row) => `
    <tr>
      <td>${escapeHtml(row.decade)}</td>
      <td>${escapeHtml(row.genreCount)}</td>
      <td>${escapeHtml(row.artistCount)}</td>
      <td>${escapeHtml(row.total)}</td>
    </tr>
  `);

  const longestArtistSpan = sortDesc(stats.artistRows, "span")[0];
  const biggestArtistGap = sortDesc(stats.artistRows, "longestGap")[0];
  const mostArtistDecades = sortDesc(stats.artistRows, "decadeCount")[0];
  const mostArtistYears = sortDesc(stats.artistRows, "yearCount")[0];

  renderTableRows("artistTimeRecordsBody", [
    {
      record: "Longest Span",
      name: longestArtistSpan?.name,
      value: `${longestArtistSpan?.span || 0} years`,
      years: `${longestArtistSpan?.firstYear || "—"}–${longestArtistSpan?.latestYear || "—"}`
    },
    {
      record: "Biggest Gap",
      name: biggestArtistGap?.name,
      value: `${biggestArtistGap?.longestGap || 0} years`,
      years: formatYearsWithCounts(biggestArtistGap?.yearCounts)
    },
    {
      record: "Most Decades",
      name: mostArtistDecades?.name,
      value: `${mostArtistDecades?.decadeCount || 0} decades`,
      years: mostArtistDecades?.decades?.join(", ")
    },
    {
      record: "Most Years",
      name: mostArtistYears?.name,
      value: `${mostArtistYears?.yearCount || 0} years`,
      years: formatYearsWithCounts(mostArtistYears?.yearCounts)
    }
  ], (row) => `
    <tr>
      <td>${escapeHtml(row.record)}</td>
      <td>${escapeHtml(row.name || "—")}</td>
      <td>${escapeHtml(row.value)}</td>
      <td>${escapeHtml(row.years || "—")}</td>
    </tr>
  `);

  const longestUmbrellaSpan = sortDesc(stats.umbrellaRows, "span")[0];
  const biggestUmbrellaGap = sortDesc(stats.umbrellaRows, "longestGap")[0];
  const mostUmbrellaDecades = sortDesc(stats.umbrellaRows, "decadeCount")[0];
  const mostUmbrellaYears = sortDesc(stats.umbrellaRows, "yearCount")[0];

  renderTableRows("umbrellaTimeRecordsBody", [
    {
      record: "Longest Span",
      name: longestUmbrellaSpan?.name,
      value: `${longestUmbrellaSpan?.span || 0} years`,
      years: `${longestUmbrellaSpan?.firstYear || "—"}–${longestUmbrellaSpan?.latestYear || "—"}`
    },
    {
      record: "Biggest Gap",
      name: biggestUmbrellaGap?.name,
      value: `${biggestUmbrellaGap?.longestGap || 0} years`,
      years: formatYearsWithCounts(biggestUmbrellaGap?.yearCounts)
    },
    {
      record: "Most Decades",
      name: mostUmbrellaDecades?.name,
      value: `${mostUmbrellaDecades?.decadeCount || 0} decades`,
      years: mostUmbrellaDecades?.decades?.join(", ")
    },
    {
      record: "Most Years",
      name: mostUmbrellaYears?.name,
      value: `${mostUmbrellaYears?.yearCount || 0} years`,
      years: formatYearsWithCounts(mostUmbrellaYears?.yearCounts)
    }
  ], (row) => `
    <tr>
      <td>${escapeHtml(row.record)}</td>
      <td>${escapeHtml(row.name || "—")}</td>
      <td>${escapeHtml(row.value)}</td>
      <td>${escapeHtml(row.years || "—")}</td>
    </tr>
  `);
}

async function loadTimeStats() {
  const [albumsResult, normalUmbrellasResult, cdUmbrellasResult] = await Promise.all([
    supabase
      .from("albums")
      .select("*")
      .eq("user_id", user.id),

    supabase
      .from("umbrella_artists")
      .select("artist, umbrella_name")
      .eq("user_id", user.id),

    supabase
      .from("cd_umbrella_artists")
      .select("artist, umbrella_name")
      .eq("user_id", user.id)
  ]);

  if (albumsResult.error) {
    console.error("Could not load albums:", albumsResult.error);
    return;
  }

  if (normalUmbrellasResult.error) {
    console.error("Could not load umbrella artists:", normalUmbrellasResult.error);
  }

  if (cdUmbrellasResult.error) {
    console.error("Could not load CD umbrella artists:", cdUmbrellasResult.error);
  }

  albums = Array.isArray(albumsResult.data) ? albumsResult.data : [];

  umbrellaRows = [
    ...(Array.isArray(normalUmbrellasResult.data) ? normalUmbrellasResult.data : []),
    ...(Array.isArray(cdUmbrellasResult.data) ? cdUmbrellasResult.data : [])
  ];

  artistToUmbrellas = buildArtistUmbrellaLookup(umbrellaRows);

  const stats = calculateStats();

  console.log("TIME-BASED STATS:", stats);
  renderStats(stats);
}

loadTimeStats();