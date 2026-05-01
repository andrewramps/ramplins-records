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

function isVariousArtist(artist) {
  return normalizeKey(artist) === "various";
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

function getDecade(year) {
  if (!year) return "";
  return `${Math.floor(year / 10) * 10}s`;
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

function countMapToRows(map, labelKey = "name") {
  return [...map.entries()].map(([name, data]) => ({
    [labelKey]: name,
    ...data
  }));
}

function renderTableRows(tbodyId, rows, renderRow, emptyMessage = "No data available.") {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;

  if (!rows || !rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="empty-row">${emptyMessage}</td>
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
      <span>Total Albums</span>
      <strong>${escapeHtml(stats.totalAlbums)}</strong>
    </article>

    <article class="stat-tile">
      <span>Unique Artists</span>
      <strong>${escapeHtml(stats.totalArtists)}</strong>
    </article>

    <article class="stat-tile">
      <span>Unique Genres</span>
      <strong>${escapeHtml(stats.totalGenres)}</strong>
    </article>

    <article class="stat-tile">
      <span>Unique Umbrellas</span>
      <strong>${escapeHtml(stats.totalUmbrellas)}</strong>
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
      <span>Top Artist</span>
      <strong>${escapeHtml(stats.topArtist?.name || "—")}</strong>
      <small>${escapeHtml(stats.topArtist?.total || 0)} albums</small>
    </article>

    <article class="stat-tile">
      <span>Top Genre</span>
      <strong>${escapeHtml(stats.topGenre?.genre || "—")}</strong>
      <small>${escapeHtml(stats.topGenre?.total || 0)} uses</small>
    </article>
  `;
}

function renderFacts(stats) {
  const container = document.getElementById("interestingFacts");
  if (!container) return;

  const facts = [
    {
      label: "Most Dominant Artist",
      value: stats.topArtist?.name || "—",
      detail: `${stats.topArtist?.total || 0} albums`
    },
    {
      label: "Most Dominant Umbrella",
      value: stats.topUmbrella?.name || "—",
      detail: `${stats.topUmbrella?.total || 0} appearances`
    },
    {
      label: "Most Dominant Genre",
      value: stats.topGenre?.genre || "—",
      detail: `${stats.topGenre?.total || 0} uses`
    },
    {
      label: "Biggest Year",
      value: stats.topYear?.year || "—",
      detail: `${stats.topYear?.total || 0} albums`
    },
    {
      label: "Biggest Decade",
      value: stats.topDecade?.decade || "—",
      detail: `${stats.topDecade?.total || 0} albums`
    },
    {
      label: "Longest Artist Span",
      value: stats.longestArtistSpan?.name || "—",
      detail: `${stats.longestArtistSpan?.span || 0} years`
    },
    {
      label: "Biggest Artist Gap",
      value: stats.biggestArtistGap?.name || "—",
      detail: `${stats.biggestArtistGap?.longestGap || 0} year gap`
    },
    {
      label: "Most Genre-Diverse Artist",
      value: stats.mostGenreDiverseArtist?.name || "—",
      detail: `${stats.mostGenreDiverseArtist?.genreCount || 0} genres`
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
  const artists = new Map();
  const umbrellas = new Map();
  const genres = new Map();
  const genrePairs = new Map();
  const years = new Map();
  const decades = new Map();

  albums.forEach((album) => {
    const title = getAlbumTitle(album);
    const artist = getArtist(album);
    const artistKey = normalizeKey(artist);
    if (isVariousArtist(artist)) return;
    const year = getYear(album);
    const decade = getDecade(year);
    const albumGenres = getGenres(album);

    if (!artist || !artistKey) return;

    if (!artists.has(artistKey)) {
      artists.set(artistKey, {
        name: artist,
        total: 0,
        years: [],
        genres: new Set()
      });
    }

    const artistEntry = artists.get(artistKey);
    artistEntry.total++;
    if (year) artistEntry.years.push(year);
    albumGenres.forEach((genre) => artistEntry.genres.add(genre));

    const artistUmbrellas = artistToUmbrellas.get(artistKey) || new Set();

    artistUmbrellas.forEach((umbrellaName) => {
      if (!umbrellas.has(umbrellaName)) {
        umbrellas.set(umbrellaName, {
          name: umbrellaName,
          total: 0,
          years: [],
          artists: new Set()
        });
      }

      const umbrellaEntry = umbrellas.get(umbrellaName);
      umbrellaEntry.total++;
      if (year) umbrellaEntry.years.push(year);
      umbrellaEntry.artists.add(artist);
    });

    albumGenres.forEach((genre) => {
      if (!genres.has(genre)) {
        genres.set(genre, {
          genre,
          total: 0,
          artists: new Set()
        });
      }

      genres.get(genre).total++;
      genres.get(genre).artists.add(artist);
    });

    const uniqueGenres = [...new Set(albumGenres)];

    for (let i = 0; i < uniqueGenres.length; i++) {
      for (let j = i + 1; j < uniqueGenres.length; j++) {
        const pair = [uniqueGenres[i], uniqueGenres[j]].sort().join(" + ");

        if (!genrePairs.has(pair)) {
          genrePairs.set(pair, {
            pairing: pair,
            total: 0,
            example: title ? `${artist} — ${title}` : artist
          });
        }

        genrePairs.get(pair).total++;
      }
    }

    if (year) {
      if (!years.has(year)) {
        years.set(year, {
          year,
          total: 0,
          artists: new Set()
        });
      }

      years.get(year).total++;
      years.get(year).artists.add(artist);
    }

    if (decade) {
      if (!decades.has(decade)) {
        decades.set(decade, {
          decade,
          total: 0,
          genreCounts: new Map()
        });
      }

      const decadeEntry = decades.get(decade);
      decadeEntry.total++;

      albumGenres.forEach((genre) => {
        decadeEntry.genreCounts.set(genre, (decadeEntry.genreCounts.get(genre) || 0) + 1);
      });
    }
  });

  const artistRows = countMapToRows(artists).map((artist) => {
    const yearStats = getYearStats(artist.years);

    return {
      ...artist,
      ...yearStats,
      genreCount: artist.genres.size,
      genres: [...artist.genres].sort()
    };
  });

  const umbrellaRowsCalculated = countMapToRows(umbrellas).map((umbrella) => {
    const yearStats = getYearStats(umbrella.years);

    return {
      ...umbrella,
      ...yearStats,
      artistCount: umbrella.artists.size,
      artists: [...umbrella.artists].sort()
    };
  });

  const genreRows = countMapToRows(genres, "genre")
    .map((genre) => ({
      ...genre,
      artistCount: genre.artists.size,
      artists: [...genre.artists].sort()
    }));

  const genrePairRows = [...genrePairs.values()];
  const yearRows = countMapToRows(years, "year")
    .map((year) => ({
      ...year,
      uniqueArtistCount: year.artists.size
    }));

  const decadeRows = countMapToRows(decades, "decade")
    .map((decade) => {
      const topGenre = [...decade.genreCounts.entries()]
        .sort((a, b) => b[1] - a[1])[0];

      return {
        ...decade,
        topGenre: topGenre ? `${topGenre[0]} (${topGenre[1]})` : "—"
      };
    });

  return {
    totalAlbums: albums.length,
    totalArtists: artistRows.length,
    totalGenres: genreRows.length,
    totalUmbrellas: umbrellaRowsCalculated.length,
    earliestYear: albums.length ? Math.min(...albums.map(getYear).filter(Boolean)) : null,
    latestYear: albums.length ? Math.max(...albums.map(getYear).filter(Boolean)) : null,

    topArtist: sortDesc(artistRows, "total")[0],
    topUmbrella: sortDesc(umbrellaRowsCalculated, "total")[0],
    topGenre: sortDesc(genreRows, "total")[0],
    topYear: sortDesc(yearRows, "total")[0],
    topDecade: sortDesc(decadeRows, "total")[0],
    longestArtistSpan: sortDesc(artistRows, "span")[0],
    biggestArtistGap: sortDesc(artistRows, "longestGap")[0],
    mostGenreDiverseArtist: sortDesc(artistRows, "genreCount")[0],

    artistRows,
    umbrellaRows: umbrellaRowsCalculated,
    genreRows,
    genrePairRows,
    yearRows,
    decadeRows
  };
}

function renderStats(stats) {
  renderOverviewCards(stats);
  renderFacts(stats);

  renderTableRows("topArtistsBody", sortDesc(stats.artistRows, "total").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.name)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(formatYearsWithCounts(row.yearCounts))}</td>
    </tr>
  `);

  renderTableRows("topUmbrellasBody", sortDesc(stats.umbrellaRows, "total").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.name)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(row.artists.join(", "))}</td>
    </tr>
  `);

  renderTableRows("topGenresBody", sortDesc(stats.genreRows, "total").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.genre)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(row.artistCount)}</td>
    </tr>
  `);

  renderTableRows("genrePairingsBody", sortDesc(stats.genrePairRows, "total").slice(0, 10), (row, index) => `
  <tr>
    <td>${10 - index}</td>
    <td>${escapeHtml(row.pairing)}</td>
    <td>${escapeHtml(row.total)}</td>
  </tr>
`);

  renderTableRows("topYearsBody", sortDesc(stats.yearRows, "total").slice(0, 10), (row, index) => `
  <tr>
    <td>${10 - index}</td>
    <td>${escapeHtml(row.year)}</td>
    <td>${escapeHtml(row.total)}</td>
  </tr>
`);

  renderTableRows("topDecadesBody", sortDesc(stats.decadeRows, "total").slice(0, 10), (row, index) => `
    <tr>
      <td>${10 - index}</td>
      <td>${escapeHtml(row.decade)}</td>
      <td>${escapeHtml(row.total)}</td>
      <td>${escapeHtml(row.topGenre)}</td>
    </tr>
  `);

  renderTableRows("artistRecordsBody", [
    {
      record: "Most Albums",
      name: stats.topArtist?.name,
      value: `${stats.topArtist?.total || 0} albums`,
      years: formatYearsWithCounts(stats.topArtist?.yearCounts)
    },
    {
      record: "Longest Span",
      name: stats.longestArtistSpan?.name,
      value: `${stats.longestArtistSpan?.span || 0} years`,
      years: `${stats.longestArtistSpan?.firstYear || "—"}–${stats.longestArtistSpan?.latestYear || "—"}`
    },
    {
      record: "Biggest Gap",
      name: stats.biggestArtistGap?.name,
      value: `${stats.biggestArtistGap?.longestGap || 0} years`,
      years: formatYearsWithCounts(stats.biggestArtistGap?.yearCounts)
    },
    {
      record: "Most Genre-Diverse",
      name: stats.mostGenreDiverseArtist?.name,
      value: `${stats.mostGenreDiverseArtist?.genreCount || 0} genres`,
      years: stats.mostGenreDiverseArtist?.genres?.join(", ")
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
  const mostUmbrellaArtists = sortDesc(stats.umbrellaRows, "artistCount")[0];

  renderTableRows("umbrellaRecordsBody", [
    {
      record: "Most Appearances",
      name: stats.topUmbrella?.name,
      value: `${stats.topUmbrella?.total || 0} appearances`,
      years: formatYearsWithCounts(stats.topUmbrella?.yearCounts)
    },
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
      record: "Most Artists Included",
      name: mostUmbrellaArtists?.name,
      value: `${mostUmbrellaArtists?.artistCount || 0} artists`,
      years: mostUmbrellaArtists?.artists?.join(", ")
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

async function loadTopStats() {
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
      .eq("user_id", user.id),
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

  console.log("TOP STATS:", stats);
  renderStats(stats);
}

loadTopStats();