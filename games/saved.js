import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

/* =========================
   SUPABASE SETUP
========================= */
const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";

const supabase = createClient(supabaseUrl, supabaseKey);

const {
  data: { session },
  error: sessionError
} = await supabase.auth.getSession();

if (sessionError) {
  console.error("Session error:", sessionError);
}

if (!session?.user) {
  window.location.href = "../login.html";
}

const user = session.user;

/* =========================
   ELEMENTS
========================= */
const LOAD_KEY = "ramplins_load_ranking_id";

const savedRankingsList = document.getElementById("savedRankingsList");
const compareA = document.getElementById("compareA");
const compareB = document.getElementById("compareB");
const compareButton = document.getElementById("compareButton");
const comparisonOutput = document.getElementById("comparisonOutput");

let savedRankings = [];

/* =========================
   HELPERS
========================= */
function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(dateString) {
  if (!dateString) return "Unknown date";

  return new Date(dateString).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function normaliseRanking(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    notes: row.notes || "",
    filtersLabel: row.filters_label || "None selected",
    poolSize: row.pool_size ?? 0,
    rankLimit: row.rank_limit ?? 20,
    ranked: row.ranked || [],
    filters: row.filters || {},
    savedAt: formatDate(row.created_at),
    createdAt: row.created_at
  };
}

/* =========================
   SUPABASE FUNCTIONS
========================= */
async function getSavedRankings() {
  const { data, error } = await supabase
    .from("saved_rankings")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load saved rankings:", error);
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    notes: row.notes || "",
    savedAt: new Date(row.created_at).toLocaleString(),
    filtersLabel: row.filters_label || "None selected",
    poolSize: row.pool_size || 0,
    rankLimit: row.rank_limit || 20,
    ranked: row.ranked || []
  }));
}

async function deleteSavedRanking(rankingId) {
  const rankingToDelete = savedRankings.find((item) => item.id === rankingId);
  if (!rankingToDelete) return;

  const confirmed = window.confirm(`Delete "${rankingToDelete.name}"?`);
  if (!confirmed) return;

  const { error } = await supabase
    .from("saved_rankings")
    .delete()
    .eq("id", rankingId)
    .eq("user_id", user.id);

  if (error) {
    console.error("Could not delete ranking:", error);
    alert("Could not delete ranking.");
    return;
  }

  if (compareA && compareA.value === rankingId) compareA.value = "";
  if (compareB && compareB.value === rankingId) compareB.value = "";
  if (comparisonOutput) comparisonOutput.innerHTML = "";

  await renderSavedRankings();
}

/* =========================
   RENDERING
========================= */
function populateCompareSelects(rankings) {
  if (!compareA || !compareB) return;

  compareA.innerHTML = `<option value="">Select ranking A</option>`;
  compareB.innerHTML = `<option value="">Select ranking B</option>`;

  rankings.forEach((ranking) => {
    const label = `${ranking.name} (${ranking.savedAt})`;

    const optionA = document.createElement("option");
    optionA.value = ranking.id;
    optionA.textContent = label;
    compareA.appendChild(optionA);

    const optionB = document.createElement("option");
    optionB.value = ranking.id;
    optionB.textContent = label;
    compareB.appendChild(optionB);
  });
}

async function renderSavedRankings() {
  savedRankings = await getSavedRankings();
  populateCompareSelects(savedRankings);

  if (!savedRankingsList) return;

  if (!savedRankings.length) {
    savedRankingsList.innerHTML = `<div class="empty-state">No saved rankings yet.</div>`;
    return;
  }

  savedRankingsList.innerHTML = savedRankings
    .map(
      (ranking) => `
        <div class="saved-ranking-item" data-ranking-item="${ranking.id}">
          <div class="saved-ranking-row-wrap">
            <button class="saved-ranking-row" type="button" data-ranking-id="${ranking.id}">
              <span class="saved-ranking-name">${escapeHtml(ranking.name)}</span>
              <span class="saved-ranking-time">${escapeHtml(ranking.savedAt)}</span>
            </button>
            <button class="small-btn-neutral saved-ranking-load" type="button" data-load-id="${ranking.id}">
              Load
            </button>
            <button class="small-btn-danger saved-ranking-delete" type="button" data-delete-id="${ranking.id}">
              Delete
            </button>
          </div>
          <div class="saved-ranking-preview" id="preview-${ranking.id}"></div>
        </div>
      `
    )
    .join("");
}

function clearAllPreviews() {
  const previews = savedRankingsList.querySelectorAll(".saved-ranking-preview");
  previews.forEach((preview) => {
    preview.innerHTML = "";
  });

  const rows = savedRankingsList.querySelectorAll(".saved-ranking-row");
  rows.forEach((row) => row.classList.remove("is-active"));
}

function showSavedRankingPreview(rankingId) {
  const ranking = savedRankings.find((item) => item.id === rankingId);
  const preview = document.getElementById(`preview-${rankingId}`);

  if (!ranking || !preview) return;

  preview.innerHTML = `
    <article class="preview-card">
      <h3>${escapeHtml(ranking.name)}</h3>
      <p class="preview-line"><strong>Saved:</strong> ${escapeHtml(ranking.savedAt)}</p>
      <p class="preview-line"><strong>Filters:</strong> ${escapeHtml(ranking.filtersLabel)}</p>
      <p class="preview-line"><strong>Pool size:</strong> ${ranking.poolSize}</p>
      <p class="preview-line"><strong>Ranking size:</strong> ${ranking.rankLimit}</p>
      <p class="preview-line"><strong>Notes:</strong> ${escapeHtml(ranking.notes || "None")}</p>
    </article>

    <article class="preview-card">
      <h3>Top list</h3>
      ${
        ranking.ranked?.length
          ? ranking.ranked
              .map(
                (item) => `
                  <p class="preview-rank-line">
                    <strong>#${item.position}</strong> ${escapeHtml(item.album)} — ${escapeHtml(item.artist)}
                  </p>
                `
              )
              .join("")
          : `<p class="preview-line">No ranked albums saved.</p>`
      }
    </article>
  `;
}

function loadRankingIntoGames(rankingId) {
  localStorage.setItem(LOAD_KEY, rankingId);
  window.location.href = "games.html";
}

function getMovementBadge(currentPosition, otherPosition) {
  if (otherPosition == null) {
    return `<span class="movement-badge movement-new">New</span>`;
  }

  const diff = otherPosition - currentPosition;

  if (diff > 0) return `<span class="movement-badge movement-up">↑ ${diff}</span>`;
  if (diff < 0) return `<span class="movement-badge movement-down">↓ ${Math.abs(diff)}</span>`;

  return `<span class="movement-badge movement-same">= 0</span>`;
}

function getCompareCardClass(item, oppositeMap) {
  if (!item) return "compare-entry-empty";

  const opposite = oppositeMap.get(String(item.albumId));

  if (!opposite) return "compare-entry-unique";
  if (opposite.position === item.position) return "compare-entry-match";

  if (opposite.position > item.position) {
    return "compare-entry-moved-up";
  }

  return "compare-entry-moved-down";
}

async function compareRankings() {
  const idA = compareA?.value;
  const idB = compareB?.value;

  if (!idA || !idB) {
    comparisonOutput.innerHTML = `<div class="empty-state">Select two rankings to compare.</div>`;
    return;
  }

  if (idA === idB) {
    comparisonOutput.innerHTML = `<div class="empty-state">Please select two different rankings.</div>`;
    return;
  }

  if (!savedRankings.length) {
    savedRankings = await getSavedRankings();
  }

  const rankingA = savedRankings.find((item) => item.id === idA);
  const rankingB = savedRankings.find((item) => item.id === idB);

  if (!rankingA || !rankingB) {
    comparisonOutput.innerHTML = `<div class="empty-state">Could not load one of the rankings.</div>`;
    return;
  }

  const rankedA = rankingA.ranked || [];
  const rankedB = rankingB.ranked || [];

  const mapAByAlbumId = new Map(rankedA.map((item) => [String(item.albumId), item]));
  const mapBByAlbumId = new Map(rankedB.map((item) => [String(item.albumId), item]));

  const maxLength = Math.max(rankedA.length, rankedB.length, 20);

  const rowsHtml = Array.from({ length: maxLength }, (_, i) => {
    const pos = i + 1;
    const itemA = rankedA.find((item) => item.position === pos) || null;
    const itemB = rankedB.find((item) => item.position === pos) || null;

    return `
      <div class="compare-row">
        <div class="compare-pos">#${pos}</div>

        <div class="compare-entry ${getCompareCardClass(itemA, mapBByAlbumId)}">
          ${
            itemA
              ? `
                <div class="compare-album">${escapeHtml(itemA.album)}</div>
                <div class="compare-artist">${escapeHtml(itemA.artist)}</div>
                <div class="compare-move-row">
                  ${
                    mapBByAlbumId.has(String(itemA.albumId))
                      ? getMovementBadge(itemA.position, mapBByAlbumId.get(String(itemA.albumId)).position)
                      : `<span class="movement-badge movement-new">Not in B</span>`
                  }
                </div>
              `
              : `<div class="compare-empty">—</div>`
          }
        </div>

        <div class="compare-entry ${getCompareCardClass(itemB, mapAByAlbumId)}">
          ${
            itemB
              ? `
                <div class="compare-album">${escapeHtml(itemB.album)}</div>
                <div class="compare-artist">${escapeHtml(itemB.artist)}</div>
                <div class="compare-move-row">
                  ${
                    mapAByAlbumId.has(String(itemB.albumId))
                      ? getMovementBadge(itemB.position, mapAByAlbumId.get(String(itemB.albumId)).position)
                      : `<span class="movement-badge movement-new">Not in A</span>`
                  }
                </div>
              `
              : `<div class="compare-empty">—</div>`
          }
        </div>
      </div>
    `;
  }).join("");

  comparisonOutput.innerHTML = `
    <article class="compare-board">
      <div class="compare-board-header">
        <div>Pos</div>
        <div>${escapeHtml(rankingA.name)}</div>
        <div>${escapeHtml(rankingB.name)}</div>
      </div>
      <div class="compare-board-body">
        ${rowsHtml}
      </div>
    </article>
  `;
}

savedRankingsList?.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest(".saved-ranking-delete");

  if (deleteButton) {
    await deleteSavedRanking(deleteButton.dataset.deleteId);
    return;
  }

  const loadButton = event.target.closest(".saved-ranking-load");

  if (loadButton) {
    loadRankingIntoGames(loadButton.dataset.loadId);
    return;
  }

  const row = event.target.closest(".saved-ranking-row");
  if (!row) return;

  const rankingId = row.dataset.rankingId;
  const preview = document.getElementById(`preview-${rankingId}`);
  const isAlreadyActive = row.classList.contains("is-active");

  if (isAlreadyActive) {
    row.classList.remove("is-active");
    if (preview) preview.innerHTML = "";
    return;
  }

  clearAllPreviews();
  row.classList.add("is-active");
  showSavedRankingPreview(rankingId);
});

compareButton?.addEventListener("click", compareRankings);
renderSavedRankings();