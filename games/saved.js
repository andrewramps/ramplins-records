const LOCAL_STORAGE_KEY = "ramplins_saved_rankings";
const LOAD_KEY = "ramplins_load_ranking_id";

const savedRankingsList = document.getElementById("savedRankingsList");
const compareA = document.getElementById("compareA");
const compareB = document.getElementById("compareB");
const compareButton = document.getElementById("compareButton");
const comparisonOutput = document.getElementById("comparisonOutput");

function getSavedRankings() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)) || [];
  } catch (error) {
    console.error("Could not parse saved rankings.", error);
    return [];
  }
}

function setSavedRankings(rankings) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rankings));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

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

function renderSavedRankings() {
  const rankings = getSavedRankings();
  populateCompareSelects(rankings);

  if (!savedRankingsList) return;

  if (!rankings.length) {
    savedRankingsList.innerHTML = `<div class="empty-state">No saved rankings yet.</div>`;
    return;
  }

  savedRankingsList.innerHTML = rankings
    .slice()
    .reverse()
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
  const rankings = getSavedRankings();
  const ranking = rankings.find((item) => item.id === rankingId);
  const preview = document.getElementById(`preview-${rankingId}`);

  if (!ranking || !preview) return;

  preview.innerHTML = `
    <article class="preview-card">
      <h3>${escapeHtml(ranking.name)}</h3>
      <p class="preview-line"><strong>Saved:</strong> ${escapeHtml(ranking.savedAt)}</p>
      <p class="preview-line"><strong>Filters:</strong> ${escapeHtml(ranking.filtersLabel || "None selected")}</p>
      <p class="preview-line"><strong>Pool size:</strong> ${ranking.poolSize ?? 0}</p>
      <p class="preview-line"><strong>Ranking size:</strong> ${ranking.rankLimit ?? 0}</p>
      <p class="preview-line"><strong>Notes:</strong> ${escapeHtml(ranking.notes || "None")}</p>
    </article>

    <article class="preview-card">
      <h3>Top list</h3>
      ${
        ranking.ranked && ranking.ranked.length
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

function deleteSavedRanking(rankingId) {
  const rankings = getSavedRankings();
  const rankingToDelete = rankings.find((item) => item.id === rankingId);
  if (!rankingToDelete) return;

  const confirmed = window.confirm(`Delete "${rankingToDelete.name}"?`);
  if (!confirmed) return;

  const updated = rankings.filter((item) => item.id !== rankingId);
  setSavedRankings(updated);

  if (compareA && compareA.value === rankingId) compareA.value = "";
  if (compareB && compareB.value === rankingId) compareB.value = "";

  renderSavedRankings();
  comparisonOutput.innerHTML = "";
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

  if (diff > 0) {
    return `<span class="movement-badge movement-up">↑ ${diff}</span>`;
  }

  if (diff < 0) {
    return `<span class="movement-badge movement-down">↓ ${Math.abs(diff)}</span>`;
  }

  return `<span class="movement-badge movement-same">= 0</span>`;
}

function compareRankings() {
  const idA = compareA?.value;
  const idB = compareB?.value;

  if (!idA || !idB) {
    comparisonOutput.innerHTML =
      `<div class="empty-state">Select two rankings to compare.</div>`;
    return;
  }

  if (idA === idB) {
    comparisonOutput.innerHTML =
      `<div class="empty-state">Please select two different rankings.</div>`;
    return;
  }

  const rankings = getSavedRankings();
  const rankingA = rankings.find((item) => item.id === idA);
  const rankingB = rankings.find((item) => item.id === idB);

  if (!rankingA || !rankingB) {
    comparisonOutput.innerHTML =
      `<div class="empty-state">Could not load one of the rankings.</div>`;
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

    let rowClass = "compare-row";

    if (itemA && itemB) {
      if (String(itemA.albumId) === String(itemB.albumId)) {
        rowClass += " compare-row-same";
      } else {
        rowClass += " compare-row-different";
      }
    } else {
      rowClass += " compare-row-missing";
    }

    const cardAClass = getCompareCardClass(itemA, mapBByAlbumId);
    const cardBClass = getCompareCardClass(itemB, mapAByAlbumId);

    return `
      <div class="${rowClass}">
        <div class="compare-pos">#${pos}</div>

        <div class="compare-entry ${cardAClass}">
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

        <div class="compare-entry ${cardBClass}">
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

  const movedAlbums = [];
  const onlyInA = [];
  const onlyInB = [];

  const allAlbumIds = new Set([
    ...rankedA.map((item) => String(item.albumId)),
    ...rankedB.map((item) => String(item.albumId))
  ]);

  allAlbumIds.forEach((albumId) => {
    const a = mapAByAlbumId.get(albumId);
    const b = mapBByAlbumId.get(albumId);

    if (a && b && a.position !== b.position) {
      movedAlbums.push({
        album: a.album,
        artist: a.artist,
        aPos: a.position,
        bPos: b.position
      });
    } else if (a && !b) {
      onlyInA.push(a);
    } else if (b && !a) {
      onlyInB.push(b);
    }
  });

  movedAlbums.sort((x, y) => Math.abs((y.aPos - y.bPos)) - Math.abs((x.aPos - x.bPos)));

  comparisonOutput.innerHTML = `
    <article class="compare-summary-card">
      <div class="compare-summary-head">
        <div>
          <h3>${escapeHtml(rankingA.name)}</h3>
          <p>${escapeHtml(rankingA.savedAt)}</p>
        </div>
        <div class="compare-vs">vs</div>
        <div>
          <h3>${escapeHtml(rankingB.name)}</h3>
          <p>${escapeHtml(rankingB.savedAt)}</p>
        </div>
      </div>

      <div class="compare-summary-stats">
        <div class="compare-stat">
          <span class="compare-stat-label">Moved albums</span>
          <span class="compare-stat-value">${movedAlbums.length}</span>
        </div>
        <div class="compare-stat">
          <span class="compare-stat-label">Only in A</span>
          <span class="compare-stat-value">${onlyInA.length}</span>
        </div>
        <div class="compare-stat">
          <span class="compare-stat-label">Only in B</span>
          <span class="compare-stat-value">${onlyInB.length}</span>
        </div>
      </div>
    </article>

    <article class="compare-board">
      <div class="compare-board-header">
        <div>Position</div>
        <div>${escapeHtml(rankingA.name)}</div>
        <div>${escapeHtml(rankingB.name)}</div>
      </div>
      <div class="compare-board-body">
        ${rowsHtml}
      </div>
    </article>
  `;
}

function getCompareCardClass(item, oppositeMap) {
  if (!item) return "compare-entry-empty";

  const opposite = oppositeMap.get(String(item.albumId));
  if (!opposite) return "compare-entry-unique";
  if (opposite.position === item.position) return "compare-entry-match";
  return "compare-entry-moved";
}

/* =========================
   EVENTS
========================= */
savedRankingsList?.addEventListener("click", (event) => {
  const deleteButton = event.target.closest(".saved-ranking-delete");
  if (deleteButton) {
    deleteSavedRanking(deleteButton.dataset.deleteId);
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

/* =========================
   INIT
========================= */
renderSavedRankings();