import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const randomAlbumsGrid = document.getElementById("randomAlbumsGrid");
const rerollBtn = document.getElementById("rerollBtn");

let allAlbums = [];

function escapeHtml(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toTitleCase(text) {
  if (!text) return "";
  return String(text)
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function toUpperCaseText(text) {
  if (!text) return "";
  return String(text).toUpperCase();
}

function normalizeAlbum(row) {
  const genres = [row.genre_1, row.genre_2, row.genre_3]
    .map((genre) => String(genre || "").trim())
    .filter((genre) => genre !== "");

  return {
    id: row.id,
    album: toTitleCase(row.album || ""),
    artist: toUpperCaseText(row.artist || ""),
    year: row.year || "",
    nationality: row.nationality || "",
    info: row.info || "",
    rating: row.rating ?? null,
    genres
  };
}

function getRandomAlbums(source, count = 3) {
  const copy = [...source];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy.slice(0, Math.min(count, copy.length));
}

function renderAlbums(albums) {
  if (!randomAlbumsGrid) return;

  if (!albums.length) {
    randomAlbumsGrid.innerHTML = `
      <div class="empty-state">
        <h2>No albums available</h2>
        <p>Add some albums to your collection first.</p>
      </div>
    `;
    return;
  }

  randomAlbumsGrid.innerHTML = albums.map((album) => `
    <article class="album-card">
      <div class="album-content">
        <h2 class="album-title">${escapeHtml(album.album)}</h2>
        <p class="album-artist">
          ${escapeHtml(album.artist)}${album.year ? ` (${escapeHtml(album.year)})` : ""}
        </p>

        <div class="album-meta">
          ${album.genres.map((genre) => `<span class="album-pill">${escapeHtml(genre)}</span>`).join("")}
        </div>

        ${album.rating ? `<p class="album-rating-text"><strong>Rating:</strong> ${escapeHtml(album.rating)}/5</p>` : ""}
        ${album.nationality ? `<p class="album-nationality"><strong>Nationality:</strong> ${escapeHtml(album.nationality)}</p>` : ""}
        ${album.info ? `<p class="album-info">${escapeHtml(album.info)}</p>` : ""}
      </div>
    </article>
  `).join("");
}

function rerollAlbums() {
  const selected = getRandomAlbums(allAlbums, 3);
  renderAlbums(selected);
}

async function fetchAlbums() {
  if (!randomAlbumsGrid) return;

  randomAlbumsGrid.innerHTML = `
    <div class="empty-state">
      <h2>Loading albums...</h2>
    </div>
  `;

  let allRows = [];
  let from = 0;
  const batchSize = 1000;
  let keepGoing = true;

  while (keepGoing) {
    const to = from + batchSize - 1;

    const { data, error } = await supabase
      .from("albums")
      .select("*")
      .eq("user_id", user.id)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      console.error("Error loading albums:", error);
      randomAlbumsGrid.innerHTML = `
        <div class="empty-state">
          <h2>Could not load albums</h2>
          <p>Check your Supabase connection, table name, and permissions.</p>
        </div>
      `;
      return;
    }

    if (!data || data.length === 0) {
      keepGoing = false;
    } else {
      allRows = allRows.concat(data);

      if (data.length < batchSize) {
        keepGoing = false;
      } else {
        from += batchSize;
      }
    }
  }

  allAlbums = allRows.map(normalizeAlbum);
  rerollAlbums();
}

rerollBtn?.addEventListener("click", rerollAlbums);

fetchAlbums();