import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const artistSearch = document.getElementById("artistSearch");
const artistSuggestions = document.getElementById("artistSuggestions");
const artistProfilePanel = document.getElementById("artistProfilePanel");

const profileArtistName = document.getElementById("profileArtistName");
const profileUmbrella = document.getElementById("profileUmbrella");

const statAlbumCount = document.getElementById("statAlbumCount");
const statFirstYear = document.getElementById("statFirstYear");
const statLatestYear = document.getElementById("statLatestYear");
const statYearSpan = document.getElementById("statYearSpan");
const statAverageRating = document.getElementById("statAverageRating");
const statHighestRating = document.getElementById("statHighestRating");
const statTopDecade = document.getElementById("statTopDecade");
const statGenreCount = document.getElementById("statGenreCount");

const topGenresList = document.getElementById("topGenresList");
const decadeList = document.getElementById("decadeList");
const nationalityList = document.getElementById("nationalityList");
const ratingList = document.getElementById("ratingList");
const umbrellaStatsList = document.getElementById("umbrellaStatsList");
const highlightList = document.getElementById("highlightList");
const artistAlbumsList = document.getElementById("artistAlbumsList");

let albums = [];

function safeValue(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function normalise(value) {
  return String(value || "").toLowerCase().trim();
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getDecade(year) {
  const num = Number(year);
  if (!Number.isFinite(num)) return "";
  return `${Math.floor(num / 10) * 10}s`;
}

async function fetchAlbums() {
  const { data, error } = await supabase
    .from("albums")
    .select("id, album, artist, year, rating, genre_1, genre_2, genre_3, nationality, umbrella_artist, info")
    .eq("user_id", user.id)
    .not("artist", "is", null);

  if (error) {
    console.error(error);
    artistSuggestions.innerHTML = `<div class="artist-suggestion-empty">Could not load artists.</div>`;
    artistSuggestions.classList.remove("hidden");
    return;
  }

  albums = data || [];
}

function getUniqueArtists() {
  return [...new Set(albums.map((album) => album.artist).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
}

function renderSuggestions() {
  const query = normalise(artistSearch.value);

  if (query.length < 2) {
    artistSuggestions.classList.add("hidden");
    artistSuggestions.innerHTML = "";
    return;
  }

  const matches = getUniqueArtists()
    .filter((artist) => normalise(artist).includes(query))
    .slice(0, 15);

  if (!matches.length) {
    artistSuggestions.innerHTML = `<div class="artist-suggestion-empty">No artists found.</div>`;
    artistSuggestions.classList.remove("hidden");
    return;
  }

  artistSuggestions.innerHTML = matches
    .map((artist) => `
      <button type="button" class="artist-suggestion-item" data-artist="${escapeHtml(artist)}">
        ${escapeHtml(artist)}
      </button>
    `)
    .join("");

  artistSuggestions.classList.remove("hidden");
}

function countValues(values) {
  const counts = {};

  values
    .filter(Boolean)
    .map(String)
    .forEach((value) => {
      counts[value] = (counts[value] || 0) + 1;
    });

  return Object.entries(counts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });
}

function renderMiniList(target, entries, emptyText) {
  if (!target) return;

  if (!entries.length) {
    target.innerHTML = `<p class="empty-mini">${emptyText}</p>`;
    return;
  }

  target.innerHTML = entries
    .map(([label, count]) => `
      <div class="mini-list-row">
        <span>${escapeHtml(label)}</span>
        <strong>${count}</strong>
      </div>
    `)
    .join("");
}

function renderRatingGraph(target, entries) {
  if (!target) return;

  if (!entries.length) {
    target.innerHTML = `<p class="empty-mini">No ratings listed.</p>`;
    return;
  }

  const ratingMap = Object.fromEntries(entries);
  const orderedRatings = ["5/5", "4/5", "3/5", "2/5", "1/5", "0/5"];
  const maxCount = Math.max(...entries.map(([, count]) => count), 1);

  target.innerHTML = orderedRatings
    .filter((rating) => ratingMap[rating] !== undefined)
    .map((rating) => {
      const count = ratingMap[rating];
      const width = Math.max((count / maxCount) * 100, 4);

      return `
        <div class="rating-graph-row">
          <span>${escapeHtml(rating)}</span>
          <div class="rating-graph-track">
            <div class="rating-graph-fill" style="width: ${width}%"></div>
          </div>
          <strong>${count}</strong>
        </div>
      `;
    })
    .join("");
}

function renderUmbrellaStats(artistName, umbrellaNames, artistRows) {
  if (!umbrellaStatsList) return;

  if (!umbrellaNames.length) {
    umbrellaStatsList.innerHTML = `<p class="empty-mini">This artist is not part of an umbrella artist.</p>`;
    return;
  }

  const umbrellaName = umbrellaNames[0];

  const umbrellaAlbums = albums.filter(
    (album) => normalise(album.umbrella_artist) === normalise(umbrellaName)
  );

  const umbrellaArtists = [
    ...new Set(umbrellaAlbums.map((album) => album.artist).filter(Boolean))
  ].sort((a, b) => a.localeCompare(b));

  const artistShare = umbrellaAlbums.length
    ? Math.round((artistRows.length / umbrellaAlbums.length) * 100)
    : 0;

  umbrellaStatsList.innerHTML = `
    <div class="mini-list-row">
      <span>Umbrella</span>
      <strong>${escapeHtml(umbrellaName)}</strong>
    </div>

    <div class="mini-list-row">
      <span>This artist</span>
      <strong>${artistRows.length}</strong>
    </div>

    <div class="mini-list-row">
      <span>Umbrella albums</span>
      <strong>${umbrellaAlbums.length}</strong>
    </div>

    <div class="mini-list-row">
      <span>Artist share</span>
      <strong>${artistShare}%</strong>
    </div>

    <div class="umbrella-artist-tags">
      ${umbrellaArtists
  .map(
    (artist) => `
      <button type="button" class="umbrella-artist-tag" data-artist="${escapeHtml(artist)}">
        ${escapeHtml(artist)}
      </button>
    `
  )
  .join("")}
    </div>
  `;
}

function renderHighlights(artistRows, years, ratings) {
  const earliest = artistRows[0];
  const latest = artistRows[artistRows.length - 1];

  const highestRated = [...artistRows]
    .filter((album) => Number.isFinite(Number(album.rating)))
    .sort((a, b) => Number(b.rating) - Number(a.rating))[0];

  highlightList.innerHTML = `
    <div class="mini-list-row">
      <span>Earliest album:</span>
      <strong>${earliest ? escapeHtml(earliest.album) : "—"}</strong>
    </div>

    <div class="mini-list-row">
      <span>Latest album:</span>
      <strong>${latest ? escapeHtml(latest.album) : "—"}</strong>
    </div>

    <div class="mini-list-row">
      <span>Highest rated:</span>
      <strong>${highestRated ? `${escapeHtml(highestRated.album)} (${highestRated.rating}/5)` : "—"}</strong>
    </div>

    <div class="mini-list-row">
      <span>Rated albums:</span>
      <strong>${ratings.length}/${artistRows.length}</strong>
    </div>
  `;
}

function renderArtistProfile(artistName) {
  const artistRows = albums
    .filter((album) => normalise(album.artist) === normalise(artistName))
    .sort((a, b) => Number(a.year || 0) - Number(b.year || 0));

  if (!artistRows.length) return;

  artistProfilePanel.classList.remove("hidden");

  const years = artistRows
    .map((album) => Number(album.year))
    .filter(Number.isFinite);

  const ratings = artistRows
    .map((album) => Number(album.rating))
    .filter(Number.isFinite);

  const averageRating = ratings.length
    ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1)
    : "—";

  const highestRating = ratings.length ? Math.max(...ratings) : "—";

  const umbrellaNames = [
    ...new Set(artistRows.map((album) => album.umbrella_artist).filter(Boolean))
  ];

  const genres = artistRows.flatMap((album) => [
    album.genre_1,
    album.genre_2,
    album.genre_3
  ]);

  const uniqueGenres = [...new Set(genres.filter(Boolean))];

  const nationalities = artistRows.map((album) => album.nationality);
  const decades = artistRows.map((album) => getDecade(album.year)).filter(Boolean);
const decadeCounts = countValues(decades).sort((a, b) => {
  return Number(a[0].replace("s", "")) - Number(b[0].replace("s", ""));
});
  const ratingCounts = countValues(ratings.map((rating) => `${rating}/5`));

  profileArtistName.textContent = artistName;
  profileUmbrella.textContent = umbrellaNames.length
    ? `Umbrella: ${umbrellaNames.join(", ")}`
    : "No umbrella artist listed";

  statAlbumCount.textContent = artistRows.length;
  statFirstYear.textContent = years.length ? Math.min(...years) : "—";
  statLatestYear.textContent = years.length ? Math.max(...years) : "—";
  statYearSpan.textContent = years.length ? `${Math.max(...years) - Math.min(...years)} yrs` : "—";
  statAverageRating.textContent = averageRating === "—" ? "—" : `${averageRating}/5`;
  statHighestRating.textContent = highestRating === "—" ? "—" : `${highestRating}/5`;
  statTopDecade.textContent = decadeCounts.length ? decadeCounts[0][0] : "—";
  statGenreCount.textContent = uniqueGenres.length;

  renderMiniList(topGenresList, countValues(genres).slice(0, 8), "No genres listed.");
  renderMiniList(decadeList, decadeCounts, "No decades listed.");
  renderMiniList(nationalityList, countValues(nationalities), "No nationalities listed.");
renderRatingGraph(ratingList, ratingCounts);  renderUmbrellaStats(artistName, umbrellaNames, artistRows);
  renderHighlights(artistRows, years, ratings);

  artistAlbumsList.innerHTML = artistRows
    .map((album) => `
      <article class="artist-album-row">
        <div>
          <h4>${escapeHtml(album.album)}</h4>
          <p>
            ${safeValue(album.year)}
            ${album.rating ? ` · ${escapeHtml(album.rating)}/5` : ""}
            ${album.genre_1 ? ` · ${escapeHtml(album.genre_1)}` : ""}
            ${album.genre_2 ? ` / ${escapeHtml(album.genre_2)}` : ""}
            ${album.genre_3 ? ` / ${escapeHtml(album.genre_3)}` : ""}
          </p>
        </div>
      </article>
    `)
    .join("");
}

artistSearch.addEventListener("input", renderSuggestions);

artistSuggestions.addEventListener("click", (event) => {
  const button = event.target.closest(".artist-suggestion-item");
  if (!button) return;

  const artistName = button.dataset.artist;
  artistSearch.value = artistName;
  artistSuggestions.classList.add("hidden");
  renderArtistProfile(artistName);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".artist-search-card")) {
    artistSuggestions.classList.add("hidden");
  }
});

umbrellaStatsList.addEventListener("click", (event) => {
  const button = event.target.closest(".umbrella-artist-tag");
  if (!button) return;

  const artistName = button.dataset.artist;
  artistSearch.value = artistName;
  renderArtistProfile(artistName);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
});

fetchAlbums();