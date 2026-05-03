import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const yearList = document.getElementById("yearList");
const yearSelect = document.getElementById("yearSelect");

const recurringPanel = document.getElementById("recurringPanel");
const recurringSummary = document.getElementById("recurringSummary");
const recurringArtistsBody = document.getElementById("recurringArtistsBody");

const statsSection = document.getElementById("statsSection");
const tracklistSection = document.getElementById("tracklistSection");

const statYear = document.getElementById("statYear");
const statTracks = document.getElementById("statTracks");

const tableTitle = document.getElementById("tableTitle");
const tableSubtitle = document.getElementById("tableSubtitle");
const tableSummary = document.getElementById("tableSummary");
const trackTableBody = document.getElementById("trackTableBody");

const historySummary = document.getElementById("historySummary");
const historyTableBody = document.getElementById("historyTableBody");

const umbrellaArtistsTableBody = document.getElementById("umbrellaArtistsTableBody");

const openCdUmbrellaBtn = document.getElementById("openCdUmbrellaBtn");
const cdUmbrellaModal = document.getElementById("cdUmbrellaModal");
const closeCdUmbrellaBtn = document.getElementById("closeCdUmbrellaBtn");
const cancelCdUmbrellaBtn = document.getElementById("cancelCdUmbrellaBtn");
const cdUmbrellaForm = document.getElementById("cdUmbrellaForm");
const cdUmbrellaNameInput = document.getElementById("cdUmbrellaNameInput");
const cdUmbrellaArtistSearchInput = document.getElementById("cdUmbrellaArtistSearchInput");
const cdUmbrellaArtistPickerList = document.getElementById("cdUmbrellaArtistPickerList");
const cdUmbrellaSelectedCount = document.getElementById("cdUmbrellaSelectedCount");

let cds = [];
let currentCdIndex = 0;
let currentView = "year";
let allTracksByYear = [];
let artistToUmbrellas = new Map();
let cdUmbrellaSelectedArtists = new Set();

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

function setText(el, value) {
  if (el) el.textContent = value;
}

function buildArtistUmbrellaLookup(rows) {
  const lookup = new Map();

  (rows || []).forEach((row) => {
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

function getAllYearsForArtist(artist, tracks) {
  const artistKey = normalizeKey(artist);
  const matchedYears = new Set();

  tracks.forEach((track) => {
    const trackArtistKey = normalizeKey(track.artist);
    const trackYear = track.cd_year;

    if (!trackArtistKey || !trackYear) return;

    if (trackArtistKey === artistKey) {
      matchedYears.add(String(trackYear));
    }
  });

  return [...matchedYears].sort((a, b) => Number(a) - Number(b));
}

function getUniqueCdArtists() {
  const map = new Map();

  allTracksByYear.forEach((track) => {
    const artist = normalizeText(track.artist);
    if (!artist) return;

    const key = normalizeKey(artist);
    if (!map.has(key)) {
      map.set(key, artist);
    }
  });

  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

function buildRecurringArtistRows() {
  const uniqueArtists = [...new Set(
    allTracksByYear.map((row) => normalizeText(row.artist)).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  return uniqueArtists
    .map((artist) => {
      const stats = getArtistStats(artist, allTracksByYear);

return {
  artist,
  count: stats.totalCount,   // ✅ THIS is the fix
  years: stats.years.join(", ")
};
    })
    .filter((row) => row.count > 1);
}

function renderEmptyState(message = "No End of Year CDs found.") {
  setText(statYear, "—");
  setText(statTracks, "0");

  setText(tableTitle, "Tracklist");
  setText(tableSubtitle, message);
  setText(tableSummary, "0 tracks");

  if (trackTableBody) {
    trackTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">${escapeHtml(message)}</td>
      </tr>
    `;
  }

  if (historySummary) historySummary.textContent = "0 artists";

  if (historyTableBody) {
    historyTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">${escapeHtml(message)}</td>
      </tr>
    `;
  }

  if (recurringSummary) recurringSummary.textContent = "0 artists";

  if (recurringArtistsBody) {
    recurringArtistsBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">${escapeHtml(message)}</td>
      </tr>
    `;
  }

  if (umbrellaArtistsTableBody) {
    umbrellaArtistsTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">${escapeHtml(message)}</td>
      </tr>
    `;
  }

  if (yearList) {
    yearList.innerHTML = `<div class="eoy-year-empty">${escapeHtml(message)}</div>`;
  }
}

function renderYearList() {
  if (!yearList) return;

  if (!cds.length) {
    yearList.innerHTML = `<div class="eoy-year-empty">No years available.</div>`;

    if (yearSelect) {
      yearSelect.innerHTML = `<option value="">No years available</option>`;
    }

    return;
  }

  const recurringButton = `
    <button
      class="eoy-year-btn ${currentView === "recurring" ? "is-active" : ""}"
      type="button"
      data-view="recurring">
      Recurring Artists
    </button>
  `;

  const recurringUmbrellasButton = `
    <button
      class="eoy-year-btn ${currentView === "recurringUmbrellas" ? "is-active" : ""}"
      type="button"
      data-view="recurringUmbrellas">
      Recurring Umbrellas
    </button>
  `;

  const yearButtons = cds.map((cd, index) => `
    <button
      class="eoy-year-btn ${currentView === "year" && index === currentCdIndex ? "is-active" : ""}"
      type="button"
      data-view="year"
      data-index="${index}">
      ${escapeHtml(cd.year)}
    </button>
  `).join("");

  yearList.innerHTML = recurringButton + recurringUmbrellasButton + yearButtons;

  if (yearSelect) {
    yearSelect.innerHTML = `
      <option value="recurring" ${currentView === "recurring" ? "selected" : ""}>Recurring Artists</option>
      <option value="recurringUmbrellas" ${currentView === "recurringUmbrellas" ? "selected" : ""}>Recurring Umbrellas</option>
      ${cds.map((cd, index) => `
        <option value="year-${index}" ${currentView === "year" && index === currentCdIndex ? "selected" : ""}>
          ${escapeHtml(cd.year)}
        </option>
      `).join("")}
    `;
  }

  yearList.querySelectorAll(".eoy-year-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const view = btn.dataset.view;

      if (view === "recurring") {
        currentView = "recurring";
        renderYearList();
        renderRecurringView();
        return;
      }

      if (view === "recurringUmbrellas") {
        currentView = "recurringUmbrellas";
        renderYearList();
        renderRecurringUmbrellasView();
        return;
      }

      const index = Number(btn.dataset.index);
      if (Number.isNaN(index)) return;

      currentView = "year";
      currentCdIndex = index;
      renderYearList();
      await renderSelectedYear();
    });
  });
}

yearSelect?.addEventListener("change", async () => {
  const value = yearSelect.value;

  if (value === "recurring") {
    currentView = "recurring";
    renderYearList();
    renderRecurringView();
    return;
  }

  if (value === "recurringUmbrellas") {
    currentView = "recurringUmbrellas";
    renderYearList();
    renderRecurringUmbrellasView();
    return;
  }

  if (value.startsWith("year-")) {
    const index = Number(value.replace("year-", ""));
    if (Number.isNaN(index)) return;

    currentView = "year";
    currentCdIndex = index;
    renderYearList();
    await renderSelectedYear();
  }
});

function renderRecurringArtistsTable() {
  if (!recurringArtistsBody) return;

  const rows = buildRecurringArtistRows();

  if (!rows.length) {
    recurringArtistsBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">No recurring artists found.</td>
      </tr>
    `;

    if (recurringSummary) recurringSummary.textContent = "0 artists";
    return;
  }

  recurringArtistsBody.innerHTML = rows.map((row) => `
    <tr>
      <td>${escapeHtml(row.artist)}</td>
      <td>${escapeHtml(row.count)}</td>
      <td>${escapeHtml(row.years)}</td>
    </tr>
  `).join("");

  if (recurringSummary) {
    recurringSummary.textContent = `${rows.length} artist${rows.length === 1 ? "" : "s"}`;
  }
}

function renderRecurringView() {
  if (recurringPanel) recurringPanel.hidden = false;
  if (statsSection) statsSection.hidden = true;
  if (tracklistSection) tracklistSection.hidden = true;

  const title = recurringPanel?.querySelector("h2");
  const subtitle = recurringPanel?.querySelector("p");

  if (title) title.textContent = "Recurring Artists";
  if (subtitle) subtitle.textContent = "Artists who appear on more than one End of Year CD.";

  renderRecurringArtistsTable();

  if (historySummary) historySummary.textContent = "—";

  if (historyTableBody) {
    historyTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">Select a year to view selected CD artist history.</td>
      </tr>
    `;
  }
}

function renderRecurringUmbrellasView() {
  if (recurringPanel) recurringPanel.hidden = false;
  if (statsSection) statsSection.hidden = true;
  if (tracklistSection) tracklistSection.hidden = true;

  const title = recurringPanel?.querySelector("h2");
  const subtitle = recurringPanel?.querySelector("p");

  if (title) title.textContent = "Recurring Umbrellas";
  if (subtitle) subtitle.textContent = "Umbrella artists with multiple artist appearances across the archive.";

  const umbrellaMap = new Map();

  allTracksByYear.forEach((track) => {
    const artist = normalizeText(track.artist);
    const year = track.cd_year;
    const umbrellas = artistToUmbrellas.get(normalizeKey(artist)) || new Set();

    if (!artist || !year) return;

    umbrellas.forEach((umbrellaName) => {
      if (!umbrellaMap.has(umbrellaName)) {
        umbrellaMap.set(umbrellaName, {
          years: new Set(),
          artists: new Set()
        });
      }

      const entry = umbrellaMap.get(umbrellaName);
      entry.years.add(String(year));
      entry.artists.add(artist);
    });
  });

  const rows = [...umbrellaMap.entries()]
  .filter(([, data]) => data.artists.size > 1)
  .map(([umbrellaName, data]) => ({
    umbrellaName,
    count: data.years.size,
    years: [...data.years].sort((a, b) => Number(a) - Number(b)).join(", "),
    artists: [...data.artists].sort((a, b) => a.localeCompare(b)).join(", ")
  }))
    .sort((a, b) => a.umbrellaName.localeCompare(b.umbrellaName));

  if (!rows.length) {
    recurringArtistsBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">No recurring umbrella artists found.</td>
      </tr>
    `;

    if (recurringSummary) recurringSummary.textContent = "0 umbrellas";
    return;
  }

  recurringArtistsBody.innerHTML = rows.map((row) => `
    <tr>
      <td>
        ${escapeHtml(row.umbrellaName)}
        <br><small>${escapeHtml(row.artists)}</small>
      </td>
      <td>${escapeHtml(row.count)}</td>
      <td>${escapeHtml(row.years)}</td>
    </tr>
  `).join("");

  if (recurringSummary) {
    recurringSummary.textContent = `${rows.length} umbrella${rows.length === 1 ? "" : "s"}`;
  }

  if (historySummary) historySummary.textContent = "—";

  if (historyTableBody) {
    historyTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">Select a year to view selected CD artist history.</td>
      </tr>
    `;
  }
}

function renderArtistHistoryTable(currentTracks) {
  if (!historyTableBody) return;

  const currentArtists = [...new Set(
    currentTracks.map((row) => normalizeText(row.artist)).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  const rows = currentArtists
    .map((artist) => {
      const years = getAllYearsForArtist(artist, allTracksByYear);

      return {
        artist,
        count: years.length,
        years: years.join(", ")
      };
    })
    .filter((row) => row.count > 1);

  if (!rows.length) {
    historyTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="eoy-table-message">No artist history available.</td>
      </tr>
    `;

    if (historySummary) historySummary.textContent = "0 artists";
    return;
  }

  historyTableBody.innerHTML = rows.map((row) => `
    <tr>
      <td>${escapeHtml(row.artist)}</td>
      <td>${escapeHtml(row.count)}</td>
      <td>${escapeHtml(row.years)}</td>
    </tr>
  `).join("");

  if (historySummary) {
    historySummary.textContent = `${rows.length} artist${rows.length === 1 ? "" : "s"}`;
  }
}

function renderUmbrellaArtistsForCurrentCd(currentTracks) {
  if (!umbrellaArtistsTableBody) return;

  const currentCdArtistKeys = new Set(
    currentTracks
      .map((track) => normalizeKey(track.artist))
      .filter(Boolean)
  );

  const umbrellaMap = new Map();

  allTracksByYear.forEach((track) => {
    const artist = normalizeText(track.artist);
    const artistKey = normalizeKey(artist);
    const year = track.cd_year;
    const umbrellas = artistToUmbrellas.get(artistKey) || new Set();

    if (!artist || !artistKey || !year) return;

    umbrellas.forEach((umbrellaName) => {
      if (!umbrellaMap.has(umbrellaName)) {
        umbrellaMap.set(umbrellaName, {
          appearances: 0,
          artists: new Map(),
          years: new Set(),
          appearsOnCurrentCd: false
        });
      }

      const entry = umbrellaMap.get(umbrellaName);

      entry.appearances += 1; // total across ALL CDs
      entry.years.add(String(year));

      if (!entry.artists.has(artistKey)) {
        entry.artists.set(artistKey, artist);
      }

      if (currentCdArtistKeys.has(artistKey)) {
        entry.appearsOnCurrentCd = true;
      }
    });
  });

  const rows = [...umbrellaMap.entries()]
  .filter(([, data]) => data.appearsOnCurrentCd && data.artists.size > 1)
  .map(([umbrellaName, data]) => ({
      umbrellaName,
      appearances: data.appearances,
      artists: [...data.artists.entries()]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([artistKey, artist]) => {
          return currentCdArtistKeys.has(artistKey)
            ? `<strong>${escapeHtml(artist)}</strong>`
            : escapeHtml(artist);
        })
        .join(", "),
      years: [...data.years].sort((a, b) => Number(a) - Number(b)).join(", ")
    }))
    .sort((a, b) => b.appearances - a.appearances || a.umbrellaName.localeCompare(b.umbrellaName));

  if (!rows.length) {
    umbrellaArtistsTableBody.innerHTML = `
      <tr>
        <td colspan="4" class="eoy-table-message">No umbrella artists found for this CD.</td>
      </tr>
    `;
    return;
  }

  umbrellaArtistsTableBody.innerHTML = rows.map((row) => `
    <tr>
      <td>${escapeHtml(row.umbrellaName)}</td>
      <td>${escapeHtml(row.appearances)}</td>
      <td>${row.artists}</td>
      <td>${escapeHtml(row.years)}</td>
    </tr>
  `).join("");
}

async function renderSelectedYear() {
  const selectedCd = cds[currentCdIndex];

  if (!selectedCd) {
    renderEmptyState();
    return;
  }

  if (recurringPanel) recurringPanel.hidden = true;
  if (statsSection) statsSection.hidden = false;
  if (tracklistSection) tracklistSection.hidden = false;

  setText(statYear, String(selectedCd.year));
  setText(tableTitle, `End of Year CD ${selectedCd.year}`);
  setText(tableSubtitle, `Tracklist for your ${selectedCd.year} disc.`);
  setText(tableSummary, "Loading...");
  if (historySummary) historySummary.textContent = "Loading...";

  const { data, error } = await supabase
    .from("end_of_year_cd_tracks")
    .select("track_number, artist, track_title, end_of_year_cds!inner(year)")
    .eq("user_id", user.id)
    .eq("cd_id", selectedCd.id)
    .order("track_number", { ascending: true });

  if (error) {
    console.error("Error loading tracks:", error);

    if (trackTableBody) {
      trackTableBody.innerHTML = `
        <tr>
          <td colspan="3" class="eoy-table-message">Could not load tracklist.</td>
        </tr>
      `;
    }

    if (historyTableBody) {
      historyTableBody.innerHTML = `
        <tr>
          <td colspan="3" class="eoy-table-message">Could not load artist history.</td>
        </tr>
      `;
    }

    if (umbrellaArtistsTableBody) {
      umbrellaArtistsTableBody.innerHTML = `
        <tr>
          <td colspan="4" class="eoy-table-message">Could not load umbrella artists.</td>
        </tr>
      `;
    }

    setText(statTracks, "—");
    setText(tableSummary, "Load failed");
    if (historySummary) historySummary.textContent = "Load failed";
    return;
  }

  const currentTrackRows = Array.isArray(data) ? data : [];

currentTrackRows.forEach((row) => {
  row.cd_year = row.end_of_year_cds?.year;
});

  setText(statTracks, String(currentTrackRows.length));
  setText(tableSummary, `${currentTrackRows.length} track${currentTrackRows.length === 1 ? "" : "s"}`);

  if (!currentTrackRows.length) {
    if (trackTableBody) {
      trackTableBody.innerHTML = `
        <tr>
          <td colspan="3" class="eoy-table-message">No tracks saved for this year yet.</td>
        </tr>
      `;
    }

    if (historyTableBody) {
      historyTableBody.innerHTML = `
        <tr>
          <td colspan="3" class="eoy-table-message">No artist history available.</td>
        </tr>
      `;
    }

    if (umbrellaArtistsTableBody) {
      umbrellaArtistsTableBody.innerHTML = `
        <tr>
          <td colspan="4" class="eoy-table-message">No umbrella artists found for this CD.</td>
        </tr>
      `;
    }

    if (historySummary) historySummary.textContent = "0 artists";
    return;
  }

  if (trackTableBody) {
    trackTableBody.innerHTML = currentTrackRows.map((row) => `
      <tr>
        <td>${escapeHtml(row.track_number)}</td>
        <td>${escapeHtml(row.artist)}</td>
        <td>${escapeHtml(row.track_title)}</td>
      </tr>
    `).join("");
  }

  renderArtistHistoryTable(currentTrackRows);
  renderUmbrellaArtistsForCurrentCd(currentTrackRows);
}

async function loadEndOfYearPage() {
  const [cdsResult, allTracksResult, umbrellasResult, cdUmbrellasResult] = await Promise.all([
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
    console.error("Error loading CDs:", cdsResult.error);
    renderEmptyState("Could not load End of Year CDs.");
    return;
  }

  if (allTracksResult.error) {
    console.error("Error loading all tracks:", allTracksResult.error);
  }

  if (umbrellasResult.error) {
    console.error("Error loading umbrella artists:", umbrellasResult.error);
  }

  if (cdUmbrellasResult.error) {
    console.error("Error loading CD umbrella artists:", cdUmbrellasResult.error);
  }

  cds = Array.isArray(cdsResult.data) ? cdsResult.data : [];

  allTracksByYear = Array.isArray(allTracksResult.data)
    ? allTracksResult.data.map((row) => ({
        artist: row.artist,
        cd_year: row.end_of_year_cds?.year
      }))
    : [];

  artistToUmbrellas = buildArtistUmbrellaLookup([
    ...(Array.isArray(umbrellasResult.data) ? umbrellasResult.data : []),
    ...(Array.isArray(cdUmbrellasResult.data) ? cdUmbrellasResult.data : [])
  ]);

  if (!cds.length) {
    renderEmptyState("No End of Year CDs found.");
    return;
  }

  currentCdIndex = 0;
  currentView = "year";

  renderYearList();
  await renderSelectedYear();
}

function updateCdUmbrellaSelectedCount() {
  if (cdUmbrellaSelectedCount) {
    cdUmbrellaSelectedCount.textContent = `${cdUmbrellaSelectedArtists.size} selected`;
  }
}

function renderCdUmbrellaArtistPicker() {
  if (!cdUmbrellaArtistPickerList) return;

  const searchTerm = normalizeKey(cdUmbrellaArtistSearchInput?.value);
  const allArtists = getUniqueCdArtists();

  if (!searchTerm) {
    cdUmbrellaArtistPickerList.innerHTML =
      `<div class="eoy-table-message">Type to search artists.</div>`;
    updateCdUmbrellaSelectedCount();
    return;
  }

  const filteredArtists = allArtists
    .filter((artist) => normalizeKey(artist).includes(searchTerm))
    .slice(0, 100);

  if (!filteredArtists.length) {
    cdUmbrellaArtistPickerList.innerHTML =
      `<div class="eoy-table-message">No artists found.</div>`;
    updateCdUmbrellaSelectedCount();
    return;
  }

  cdUmbrellaArtistPickerList.innerHTML = filteredArtists.map((artist) => {
    const checked = cdUmbrellaSelectedArtists.has(artist) ? "checked" : "";

    return `
      <label class="cd-umbrella-picker-item">
        <input
          type="checkbox"
          class="cd-umbrella-artist-checkbox"
          data-artist="${escapeHtml(artist)}"
          ${checked}
        />
        <span>${escapeHtml(artist)}</span>
      </label>
    `;
  }).join("");

  updateCdUmbrellaSelectedCount();
}

function openCdUmbrellaModal() {
  cdUmbrellaForm?.reset();
  cdUmbrellaSelectedArtists.clear();

  if (cdUmbrellaArtistPickerList) {
    cdUmbrellaArtistPickerList.innerHTML =
      `<div class="eoy-table-message">Type to search artists.</div>`;
  }

  updateCdUmbrellaSelectedCount();
  cdUmbrellaModal?.classList.remove("hidden");
}

function closeCdUmbrellaModal() {
  cdUmbrellaModal?.classList.add("hidden");
  cdUmbrellaForm?.reset();
  cdUmbrellaSelectedArtists.clear();
  updateCdUmbrellaSelectedCount();
}

function getArtistStats(artist, tracks) {
  const artistKey = normalizeKey(artist);

  let totalCount = 0;
  const years = new Set();

  tracks.forEach((track) => {
    const trackArtistKey = normalizeKey(track.artist);
    const trackYear = track.cd_year;

    if (!trackArtistKey || !trackYear) return;

    if (trackArtistKey === artistKey) {
      totalCount++;               // ✅ counts duplicates properly
      years.add(String(trackYear));
    }
  });

  return {
    totalCount,
    years: [...years].sort((a, b) => Number(a) - Number(b))
  };
}



openCdUmbrellaBtn?.addEventListener("click", openCdUmbrellaModal);
closeCdUmbrellaBtn?.addEventListener("click", closeCdUmbrellaModal);
cancelCdUmbrellaBtn?.addEventListener("click", closeCdUmbrellaModal);

cdUmbrellaModal?.addEventListener("click", (event) => {
  if (event.target === cdUmbrellaModal) {
    closeCdUmbrellaModal();
  }
});

cdUmbrellaArtistSearchInput?.addEventListener("input", renderCdUmbrellaArtistPicker);

cdUmbrellaArtistPickerList?.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".cd-umbrella-artist-checkbox");
  if (!checkbox) return;

  const artist = normalizeText(checkbox.getAttribute("data-artist"));
  if (!artist) return;

  if (checkbox.checked) {
    cdUmbrellaSelectedArtists.add(artist);
  } else {
    cdUmbrellaSelectedArtists.delete(artist);
  }

  updateCdUmbrellaSelectedCount();
});

cdUmbrellaForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const umbrellaName = normalizeText(cdUmbrellaNameInput?.value).toUpperCase();

  if (!umbrellaName) {
    alert("Please enter an umbrella name.");
    return;
  }

  if (cdUmbrellaSelectedArtists.size === 0) {
    alert("Please select at least one artist.");
    return;
  }

const rowsToInsert = [...cdUmbrellaSelectedArtists].map((artist) => ({
  user_id: user.id,
  umbrella_name: umbrellaName,
  artist: artist.toUpperCase()
}));

const { error } = await supabase
  .from("cd_umbrella_artists")
  .upsert(rowsToInsert, {
    onConflict: "user_id,umbrella_name,artist"
  });

  if (error) {
    console.error("Error saving CD umbrella artists:", error);
    alert(`Could not save CD umbrella artists: ${error.message}`);
    return;
  }

  closeCdUmbrellaModal();
  await loadEndOfYearPage();
});

const openAddEoyBtn = document.getElementById("openAddEoyBtn");
const closeAddEoyBtn = document.getElementById("closeAddEoyBtn");
const cancelAddEoyBtn = document.getElementById("cancelAddEoyBtn");
const addEoyModal = document.getElementById("addEoyModal");
const addEoyForm = document.getElementById("addEoyForm");
const eoyYearInput = document.getElementById("eoyYearInput");
const eoySongRows = document.getElementById("eoySongRows");
const addSongRowBtn = document.getElementById("addSongRowBtn");

function openAddEoyModal() {
  addEoyModal.classList.remove("hidden");
  eoyYearInput.focus();

  if (!eoySongRows.children.length) {
    addSongRow();
  }
}

function closeAddEoyModal() {
  addEoyModal.classList.add("hidden");
}

function addSongRow() {
  const rowNumber = eoySongRows.children.length + 1;

  const row = document.createElement("div");
  row.className = "eoy-song-row";

  row.innerHTML = `
    <label>
      #
      <input class="song-track-number" type="number" value="${rowNumber}" min="1" required />
    </label>

    <label>
      Artist
      <input class="song-artist" type="text" placeholder="Artist" required />
    </label>

    <label>
      Song
      <input class="song-title" type="text" placeholder="Song title" required />
    </label>

    <button type="button" class="remove-song-row">Remove</button>
  `;

  row.querySelector(".remove-song-row").addEventListener("click", () => {
    row.remove();
    renumberSongRows();
  });

  eoySongRows.appendChild(row);
}

function renumberSongRows() {
  [...eoySongRows.querySelectorAll(".song-track-number")].forEach((input, index) => {
    input.value = index + 1;
  });
}

openAddEoyBtn?.addEventListener("click", openAddEoyModal);
closeAddEoyBtn?.addEventListener("click", closeAddEoyModal);
cancelAddEoyBtn?.addEventListener("click", closeAddEoyModal);
addSongRowBtn?.addEventListener("click", addSongRow);

addEoyForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const year = Number(eoyYearInput.value);

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    alert("You need to be logged in to add an End of Year CD.");
    return;
  }

  const rows = [...eoySongRows.querySelectorAll(".eoy-song-row")].map((row) => ({
    track_number: Number(row.querySelector(".song-track-number").value),
    artist: row.querySelector(".song-artist").value.trim().toUpperCase(),
    track_title: row.querySelector(".song-title").value.trim()
  }));

  const validRows = rows.filter((row) => row.artist && row.track_title);

  if (!year || validRows.length === 0) {
    alert("Please add a year and at least one song.");
    return;
  }

  const { data: existingCd, error: checkError } = await supabase
    .from("end_of_year_cds")
    .select("id")
    .eq("user_id", user.id)
    .eq("year", year)
    .maybeSingle();

  if (checkError) {
    console.error(checkError);
    alert("Could not check whether this CD already exists.");
    return;
  }

  if (existingCd) {
    alert(`You already have an End of Year CD for ${year}.`);
    return;
  }

  const { data: cdData, error: cdError } = await supabase
  .from("end_of_year_cds")
  .insert({
    year,
    title: `End of Year CD ${year}`,
    user_id: user.id
  })
  .select("id")
  .single();

  if (cdError) {
    console.error(cdError);
    alert("Could not save the CD.");
    return;
  }

  const trackRows = validRows.map((row) => ({
    cd_id: cdData.id,
    user_id: user.id,
    track_number: row.track_number,
    artist: row.artist,
    track_title: row.track_title
  }));

  const { error: tracksError } = await supabase
    .from("end_of_year_cd_tracks")
    .insert(trackRows);

  if (tracksError) {
    console.error(tracksError);
    alert("The CD was created, but the songs could not be saved.");
    return;
  }

  alert("End of Year CD saved.");

  addEoyForm.reset();
  eoySongRows.innerHTML = "";
  closeAddEoyModal();

  window.location.reload();
});

loadEndOfYearPage();
