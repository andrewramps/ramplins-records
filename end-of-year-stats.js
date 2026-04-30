import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

let cds = [];
let tracks = [];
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

function sortByNumberDesc(rows, key) {
  return [...rows].sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0));
}

function sortByNumberAsc(rows, key) {
  return [...rows].sort((a, b) => Number(a[key] || 0) - Number(b[key] || 0));
}

function sortByTotalThenName(rows) {
  return [...rows].sort((a, b) => {
    const totalDiff = Number(b.appearances || 0) - Number(a.appearances || 0);
    if (totalDiff !== 0) return totalDiff;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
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
  const yearCounts = new Map();

  years.forEach((year) => {
    const yearNumber = Number(year);
    if (!yearNumber) return;
    yearCounts.set(yearNumber, (yearCounts.get(yearNumber) || 0) + 1);
  });

  return yearCounts;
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
    yearCount: sortedYears.length,
    firstYear: sortedYears[0] || null,
    latestYear: sortedYears[sortedYears.length - 1] || null,
    span: sortedYears.length ? sortedYears[sortedYears.length - 1] - sortedYears[0] : 0,
    longestGap: gaps.length ? Math.max(...gaps) : 0,
    longestStreak
  };
}

function formatStreakYears(years) {
  if (!Array.isArray(years) || !years.length) return "—";

  let bestRun = [];
  let currentRun = [years[0]];

  for (let i = 1; i < years.length; i++) {
    if (years[i] === years[i - 1] + 1) {
      currentRun.push(years[i]);
    } else {
      if (currentRun.length > bestRun.length) bestRun = currentRun;
      currentRun = [years[i]];
    }
  }

  if (currentRun.length > bestRun.length) bestRun = currentRun;

  return bestRun.join(", ");
}

function getMostCrowdedUmbrellaYear() {
  const yearUmbrellaCounts = new Map();

  tracks.forEach((track) => {
    const artistKey = normalizeKey(track.artist);
    const year = Number(track.year);
    const umbrellas = artistToUmbrellas.get(artistKey) || new Set();

    if (!year || !umbrellas.size) return;

    yearUmbrellaCounts.set(year, (yearUmbrellaCounts.get(year) || 0) + umbrellas.size);
  });

  const rows = [...yearUmbrellaCounts.entries()].map(([year, count]) => ({
    year,
    count
  }));

  return sortByNumberDesc(rows, "count")[0] || null;
}

function calculateEndOfYearStats() {
  const totalCds = cds.length;
  const totalTracks = tracks.length;

  const tracksByYear = new Map();
  const artists = new Map();
  const umbrellas = new Map();

  tracks.forEach((track) => {
    const artist = normalizeText(track.artist);
    const artistKey = normalizeKey(artist);
    const year = Number(track.year);

    if (!artist || !artistKey || !year) return;

    if (!tracksByYear.has(year)) {
      tracksByYear.set(year, []);
    }

    tracksByYear.get(year).push(track);

    if (!artists.has(artistKey)) {
      artists.set(artistKey, {
        name: artist,
        appearances: 0,
        years: []
      });
    }

    const artistEntry = artists.get(artistKey);
    artistEntry.appearances++;
    artistEntry.years.push(year);

    const artistUmbrellas = artistToUmbrellas.get(artistKey) || new Set();

    artistUmbrellas.forEach((umbrellaName) => {
      if (!umbrellas.has(umbrellaName)) {
        umbrellas.set(umbrellaName, {
          name: umbrellaName,
          appearances: 0,
          years: [],
          artists: new Set()
        });
      }

      const umbrellaEntry = umbrellas.get(umbrellaName);
      umbrellaEntry.appearances++;
      umbrellaEntry.years.push(year);
      umbrellaEntry.artists.add(artist);
    });
  });

  const artistRows = [...artists.values()].map((artist) => {
    const yearStats = getYearStats(artist.years);

    return {
      ...artist,
      yearCounts: getYearCounts(artist.years),
      years: yearStats.years,
      yearCount: yearStats.yearCount,
      firstYear: yearStats.firstYear,
      latestYear: yearStats.latestYear,
      span: yearStats.span,
      longestGap: yearStats.longestGap,
      longestStreak: yearStats.longestStreak
    };
  });

  const calculatedUmbrellaRows = [...umbrellas.values()]
  .filter((umbrella) => umbrella.artists.size > 1)
  .map((umbrella) => {
    const yearStats = getYearStats(umbrella.years);

    return {
      ...umbrella,
      yearCounts: getYearCounts(umbrella.years),
      artists: [...umbrella.artists].sort((a, b) => a.localeCompare(b)),
      years: yearStats.years,
      yearCount: yearStats.yearCount,
      firstYear: yearStats.firstYear,
      latestYear: yearStats.latestYear,
      span: yearStats.span,
      longestGap: yearStats.longestGap,
      longestStreak: yearStats.longestStreak
    };
  });

  const cdYearRows = [...tracksByYear.entries()].map(([year, yearTracks]) => {
    const uniqueArtists = new Set(
      yearTracks.map((track) => normalizeKey(track.artist)).filter(Boolean)
    );

    return {
      year,
      trackCount: yearTracks.length,
      uniqueArtistCount: uniqueArtists.size
    };
  });

  return {
    overview: {
      totalCds,
      totalTracks,
      totalUniqueArtists: artists.size,
      totalUniqueUmbrellas: calculatedUmbrellaRows.length,
      firstCdYear: cds.length ? Math.min(...cds.map((cd) => Number(cd.year))) : "—",
      latestCdYear: cds.length ? Math.max(...cds.map((cd) => Number(cd.year))) : "—",
      longestCd: sortByNumberDesc(cdYearRows, "trackCount")[0],
      shortestCd: sortByNumberAsc(cdYearRows, "trackCount")[0]
    },

    artists: {
      mostFeatured: sortByNumberDesc(artistRows, "appearances")[0],
      top10: sortByNumberDesc(artistRows, "appearances").slice(0, 10),
      appearing2PlusYears: sortByTotalThenName(artistRows.filter((a) => a.yearCount === 2)),
      appearing3PlusYears: sortByTotalThenName(artistRows.filter((a) => a.yearCount >= 3 && a.yearCount <= 4)),
      appearing5PlusYears: sortByTotalThenName(artistRows.filter((a) => a.yearCount >= 5)),
      widestSpan: sortByNumberDesc(artistRows, "span")[0],
      longestGap: sortByNumberDesc(artistRows, "longestGap")[0],
      averageAppearances: artists.size ? (totalTracks / artists.size).toFixed(1) : "0",
      acrossMostYears: sortByNumberDesc(artistRows, "yearCount")[0],
      longestStreak: sortByNumberDesc(artistRows, "longestStreak")[0]
    },

    umbrellas: {
      mostFeatured: sortByNumberDesc(calculatedUmbrellaRows, "appearances")[0],
      top10: sortByNumberDesc(calculatedUmbrellaRows, "appearances").slice(0, 10),
      appearing2PlusYears: sortByTotalThenName(calculatedUmbrellaRows.filter((u) => u.yearCount === 2)),
      appearing3PlusYears: sortByTotalThenName(calculatedUmbrellaRows.filter((u) => u.yearCount >= 3 && u.yearCount <= 4)),
      appearing5PlusYears: sortByTotalThenName(calculatedUmbrellaRows.filter((u) => u.yearCount >= 5)),
      widestSpan: sortByNumberDesc(calculatedUmbrellaRows, "span")[0],
      longestGap: sortByNumberDesc(calculatedUmbrellaRows, "longestGap")[0],
averageAppearances: calculatedUmbrellaRows.length
  ? (
      calculatedUmbrellaRows.reduce((sum, umbrella) => sum + umbrella.appearances, 0) /
      calculatedUmbrellaRows.length
    ).toFixed(1)
  : "0",      acrossMostYears: sortByNumberDesc(calculatedUmbrellaRows, "yearCount")[0],
      longestStreak: sortByNumberDesc(calculatedUmbrellaRows, "longestStreak")[0],
      mostArtistsIncluded: sortByNumberDesc(calculatedUmbrellaRows.map((u) => ({
        ...u,
        artistCount: u.artists.length
      })), "artistCount")[0],
      mostCrowdedYear: getMostCrowdedUmbrellaYear()
    },

    years: {
      mostTracks: sortByNumberDesc(cdYearRows, "trackCount")[0],
      fewestTracks: sortByNumberAsc(cdYearRows, "trackCount")[0],
      mostUniqueArtists: sortByNumberDesc(cdYearRows, "uniqueArtistCount")[0],
      leastUniqueArtists: sortByNumberAsc(cdYearRows, "uniqueArtistCount")[0]
    },

    raw: {
      artistRows,
      umbrellaRows: calculatedUmbrellaRows,
      cdYearRows
    }
  };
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

function renderMiniStats(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = items.map((item) => `
    <div class="mini-stat">
      <span>${escapeHtml(item.label)}</span>
      <strong>${escapeHtml(item.value)}</strong>
    </div>
  `).join("");
}

function renderFactCards(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = items.map((item) => `
    <article class="fact-card">
      <span>${escapeHtml(item.label)}</span>
      <strong>${escapeHtml(item.value)}</strong>
      ${item.detail ? `<small>${escapeHtml(item.detail)}</small>` : ""}
    </article>
  `).join("");
}

function renderEndOfYearStats(stats) {
  const overviewCards = document.getElementById("overviewCards");

  if (overviewCards) {
    overviewCards.innerHTML = `
      <article class="stat-tile"><span>Total CDs</span><strong>${escapeHtml(stats.overview.totalCds)}</strong></article>
      <article class="stat-tile"><span>Total Tracks</span><strong>${escapeHtml(stats.overview.totalTracks)}</strong></article>
      <article class="stat-tile"><span>Unique Artists</span><strong>${escapeHtml(stats.overview.totalUniqueArtists)}</strong></article>
      <article class="stat-tile"><span>Unique Umbrellas</span><strong>${escapeHtml(stats.overview.totalUniqueUmbrellas)}</strong></article>
      <article class="stat-tile"><span>First CD Year</span><strong>${escapeHtml(stats.overview.firstCdYear)}</strong></article>
      <article class="stat-tile"><span>Latest CD Year</span><strong>${escapeHtml(stats.overview.latestCdYear)}</strong></article>
      <article class="stat-tile"><span>Longest CD</span><strong>${escapeHtml(stats.overview.longestCd?.year || "—")}</strong><small>${escapeHtml(stats.overview.longestCd?.trackCount || 0)} tracks</small></article>
      <article class="stat-tile"><span>Shortest CD</span><strong>${escapeHtml(stats.overview.shortestCd?.year || "—")}</strong><small>${escapeHtml(stats.overview.shortestCd?.trackCount || 0)} tracks</small></article>
    `;
  }

  renderTableRows(
    "topArtistsBody",
    [...stats.artists.top10].reverse(),
    (row, index) => `
      <tr>
        <td>${10 - index}</td>
        <td>${escapeHtml(row.name)}</td>
        <td>${escapeHtml(row.appearances)}</td>
        <td>${escapeHtml(formatYearsWithCounts(row.yearCounts))}</td>
      </tr>
    `
  );

  renderMiniStats("artistHighlights", [
    { label: "Most Featured Artist", value: `${stats.artists.mostFeatured?.name || "—"} (${stats.artists.mostFeatured?.appearances || 0})` },
    { label: "Average Appearances Per Artist", value: stats.artists.averageAppearances },
    { label: "Widest Year Span", value: `${stats.artists.widestSpan?.name || "—"} (${stats.artists.widestSpan?.span || 0} years: ${stats.artists.widestSpan?.firstYear || "—"}–${stats.artists.widestSpan?.latestYear || "—"})` },
    { label: "Longest Gap", value: `${stats.artists.longestGap?.name || "—"} (${stats.artists.longestGap?.longestGap || 0} years)` },
    { label: "Most Years Appeared", value: `${stats.artists.acrossMostYears?.name || "—"} (${stats.artists.acrossMostYears?.yearCount || 0} years)` },
    { label: "Longest Artist Streak", value: `${stats.artists.longestStreak?.name || "—"} (${stats.artists.longestStreak?.longestStreak || 0} years: ${formatStreakYears(stats.artists.longestStreak?.years)})` }
  ]);

  const recurringArtistRow = (row) => `
    <tr>
      <td>${escapeHtml(row.name)}</td>
      <td>${escapeHtml(formatYearsWithCounts(row.yearCounts))}</td>
      <td>${escapeHtml(row.appearances)}</td>
    </tr>
  `;

  renderTableRows("artists2PlusBody", stats.artists.appearing2PlusYears, recurringArtistRow);
  renderTableRows("artists3PlusBody", stats.artists.appearing3PlusYears, recurringArtistRow);
  renderTableRows("artists5PlusBody", stats.artists.appearing5PlusYears, recurringArtistRow);

  renderTableRows("topUmbrellasBody", stats.umbrellas.top10, (row) => `
    <tr>
      <td>${escapeHtml(row.name)}</td>
      <td>${escapeHtml(row.appearances)}</td>
      <td>${escapeHtml(row.artists.join(", "))}</td>
      <td>${escapeHtml(formatYearsWithCounts(row.yearCounts))}</td>
    </tr>
  `);

  renderMiniStats("umbrellaHighlights", [
    { label: "Most Featured Umbrella", value: `${stats.umbrellas.mostFeatured?.name || "—"} (${stats.umbrellas.mostFeatured?.appearances || 0})` },
    { label: "Average Appearances Per Umbrella", value: stats.umbrellas.averageAppearances },
    { label: "Most Artists Included", value: `${stats.umbrellas.mostArtistsIncluded?.name || "—"} (${stats.umbrellas.mostArtistsIncluded?.artistCount || 0} artists)` },
    { label: "Widest Year Span", value: `${stats.umbrellas.widestSpan?.name || "—"} (${stats.umbrellas.widestSpan?.span || 0} years: ${stats.umbrellas.widestSpan?.firstYear || "—"}–${stats.umbrellas.widestSpan?.latestYear || "—"})` },
    { label: "Longest Gap", value: `${stats.umbrellas.longestGap?.name || "—"} (${stats.umbrellas.longestGap?.longestGap || 0} years)` },
    { label: "Longest Umbrella Streak", value: `${stats.umbrellas.longestStreak?.name || "—"} (${stats.umbrellas.longestStreak?.longestStreak || 0} years: ${formatStreakYears(stats.umbrellas.longestStreak?.years)})` }
  ]);

  const recurringUmbrellaRow = (row) => `
    <tr>
      <td>${escapeHtml(row.name)}</td>
      <td>${escapeHtml(formatYearsWithCounts(row.yearCounts))}</td>
      <td>${escapeHtml(row.appearances)}</td>
    </tr>
  `;

  renderTableRows("umbrellas2PlusBody", stats.umbrellas.appearing2PlusYears, recurringUmbrellaRow);
  renderTableRows("umbrellas3PlusBody", stats.umbrellas.appearing3PlusYears, recurringUmbrellaRow);
  renderTableRows("umbrellas5PlusBody", stats.umbrellas.appearing5PlusYears, recurringUmbrellaRow);

  renderFactCards("interestingFacts", [
    { label: "Most Dominant Umbrella", value: `${stats.umbrellas.mostFeatured?.name || "—"}`, detail: `${stats.umbrellas.mostFeatured?.appearances || 0} total appearances` },
    { label: "Biggest Artist Comeback", value: `${stats.artists.longestGap?.name || "—"}`, detail: `${stats.artists.longestGap?.longestGap || 0} year gap` },
    { label: "Biggest Umbrella Comeback", value: `${stats.umbrellas.longestGap?.name || "—"}`, detail: `${stats.umbrellas.longestGap?.longestGap || 0} year gap` },
    { label: "Most Crowded Umbrella Year", value: `${stats.umbrellas.mostCrowdedYear?.year || "—"}`, detail: `${stats.umbrellas.mostCrowdedYear?.count || 0} umbrella-linked appearances` },
    { label: "Artist In Most Consecutive Years", value: `${stats.artists.longestStreak?.name || "—"}`, detail: `${stats.artists.longestStreak?.longestStreak || 0} year streak` },
    { label: "Umbrella In Most Consecutive Years", value: `${stats.umbrellas.longestStreak?.name || "—"}`, detail: `${stats.umbrellas.longestStreak?.longestStreak || 0} year streak` },
    { label: "Year With Most Tracks", value: `${stats.years.mostTracks?.year || "—"}`, detail: `${stats.years.mostTracks?.trackCount || 0} tracks` },
    { label: "Year With Fewest Tracks", value: `${stats.years.fewestTracks?.year || "—"}`, detail: `${stats.years.fewestTracks?.trackCount || 0} tracks` }
  ]);
}

async function loadEndOfYearStats() {
  const [cdsResult, tracksResult, normalUmbrellasResult, cdUmbrellasResult] = await Promise.all([
    supabase
  .from("end_of_year_cds")
  .select("id, year, title")
  .eq("user_id", user.id)
  .order("year", { ascending: true }),

supabase
  .from("end_of_year_cd_tracks")
  .select("artist, track_title, track_number, cd_id, end_of_year_cds!inner(year)")
  .eq("user_id", user.id)
  .order("track_number", { ascending: true }),

supabase
  .from("umbrella_artists")
  .select("artist, umbrella_name")
  .eq("user_id", user.id),

supabase
  .from("cd_umbrella_artists")
  .select("artist, umbrella_name")
  .eq("user_id", user.id)
  ]);

  if (cdsResult.error) {
    console.error("Could not load CDs:", cdsResult.error);
    return;
  }

  if (tracksResult.error) {
    console.error("Could not load tracks:", tracksResult.error);
    return;
  }

  if (normalUmbrellasResult.error) {
    console.error("Could not load umbrella artists:", normalUmbrellasResult.error);
  }

  if (cdUmbrellasResult.error) {
    console.error("Could not load CD umbrella artists:", cdUmbrellasResult.error);
  }

  cds = Array.isArray(cdsResult.data) ? cdsResult.data : [];

  tracks = Array.isArray(tracksResult.data)
    ? tracksResult.data.map((row) => ({
        artist: row.artist,
        trackTitle: row.track_title,
        trackNumber: row.track_number,
        cdId: row.cd_id,
        year: row.end_of_year_cds?.year
      }))
    : [];

  umbrellaRows = [
    ...(Array.isArray(normalUmbrellasResult.data) ? normalUmbrellasResult.data : []),
    ...(Array.isArray(cdUmbrellasResult.data) ? cdUmbrellasResult.data : [])
  ];

  artistToUmbrellas = buildArtistUmbrellaLookup(umbrellaRows);

  const stats = calculateEndOfYearStats();

  console.log("END OF YEAR STATS:", stats);
  renderEndOfYearStats(stats);
}

loadEndOfYearStats();