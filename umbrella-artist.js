import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const supabaseUrl = "https://kzcambbsdsfcmxsflqvr.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6Y2FtYmJzZHNmY214c2ZscXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNTc1ODYsImV4cCI6MjA5MTkzMzU4Nn0.5mjWfO8nZ--Pov3b-mFux5uUhrXS66KrgIippPlYz0A";
const supabase = createClient(supabaseUrl, supabaseKey);
const { data: { user }, error: userError } = await supabase.auth.getUser();

if (userError || !user) {
  window.location.href = "login.html";
}

const umbrellaList = document.getElementById("umbrellaList");
const umbrellaSearchInput = document.getElementById("umbrellaSearchInput");

const umbrellaDetailEmpty = document.getElementById("umbrellaDetailEmpty");
const umbrellaDetailContent = document.getElementById("umbrellaDetailContent");

const selectedUmbrellaName = document.getElementById("selectedUmbrellaName");
const selectedUmbrellaArtistCount = document.getElementById("selectedUmbrellaArtistCount");
const selectedUmbrellaAlbumCount = document.getElementById("selectedUmbrellaAlbumCount");
const umbrellaArtistsList = document.getElementById("umbrellaArtistsList");
const umbrellaAlbumsList = document.getElementById("umbrellaAlbumsList");

const openAddUmbrellaBtn = document.getElementById("openAddUmbrellaBtn");
const editUmbrellaBtn = document.getElementById("editUmbrellaBtn");
const addUmbrellaModal = document.getElementById("addUmbrellaModal");
const closeAddUmbrellaBtn = document.getElementById("closeAddUmbrellaBtn");
const cancelAddUmbrellaBtn = document.getElementById("cancelAddUmbrellaBtn");
const addUmbrellaForm = document.getElementById("addUmbrellaForm");
const umbrellaNameInput = document.getElementById("umbrellaNameInput");
const umbrellaModalTitle = document.getElementById("umbrellaModalTitle");
const umbrellaSaveBtn = document.getElementById("umbrellaSaveBtn");

const umbrellaAlbumSearchInput = document.getElementById("umbrellaAlbumSearchInput");
const umbrellaAlbumPickerList = document.getElementById("umbrellaAlbumPickerList");
const tickAllUmbrellaAlbums = document.getElementById("tickAllUmbrellaAlbums");
const umbrellaSelectedCount = document.getElementById("umbrellaSelectedCount");

const deleteUmbrellaBtn = document.getElementById("deleteUmbrellaBtn");

let allAlbums = [];
let allUmbrellaLinks = [];
let umbrellaNames = [];
let activeUmbrella = "";
let filteredPickerAlbums = [];
const selectedAlbumIds = new Set();

let isEditingUmbrella = false;
let editingOriginalUmbrellaName = "";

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

function rowOrEmpty(value) {
  return value ?? "";
}

function getAlbumById(albumId) {
  return allAlbums.find((album) => Number(album.id) === Number(albumId)) || null;
}

function getUniqueUmbrellas() {
  const map = new Map();

  allUmbrellaLinks.forEach((row) => {
    const umbrella = normalizeText(row.umbrella_name);
    if (!umbrella) return;

    const key = normalizeKey(umbrella);
    if (!map.has(key)) {
      map.set(key, umbrella);
    }
  });

  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

function getUmbrellaLinks(name) {
  const target = normalizeKey(name);
  return allUmbrellaLinks.filter((row) => normalizeKey(row.umbrella_name) === target);
}

function getUmbrellaAlbums(name) {
  const albums = [];
  const seen = new Set();

  getUmbrellaLinks(name).forEach((link) => {
    if (!link.album_id) return;

    const album = getAlbumById(link.album_id);
    if (!album) return;

    const key = String(album.id);
    if (seen.has(key)) return;

    seen.add(key);
    albums.push(album);
  });

  return albums.sort((a, b) => {
    const artistCompare = normalizeText(a.artist).localeCompare(normalizeText(b.artist));
    if (artistCompare !== 0) return artistCompare;

    const yearA = Number(rowOrEmpty(a.year));
    const yearB = Number(rowOrEmpty(b.year));

    if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) {
      return yearA - yearB;
    }

    return normalizeText(a.album).localeCompare(normalizeText(b.album));
  });
}

function getUmbrellaArtists(name) {
  const artistMap = new Map();

  getUmbrellaAlbums(name).forEach((album) => {
    const artist = normalizeText(album.artist);
    if (!artist) return;

    const key = normalizeKey(artist);
    if (!artistMap.has(key)) {
      artistMap.set(key, artist);
    }
  });

  return [...artistMap.values()].sort((a, b) => a.localeCompare(b));
}

function getCurrentUmbrellaAlbumIds(name) {
  return new Set(
    getUmbrellaLinks(name)
      .map((row) => Number(row.album_id))
      .filter((id) => Number.isFinite(id))
  );
}

function renderUmbrellaList() {
  if (!umbrellaList) return;

  const searchTerm = normalizeKey(umbrellaSearchInput?.value);

  const filtered = umbrellaNames.filter((name) =>
    normalizeKey(name).includes(searchTerm)
  );

  if (!filtered.length) {
    umbrellaList.innerHTML = `<div class="umbrella-empty">No umbrella artists found.</div>`;
    return;
  }

  umbrellaList.innerHTML = filtered.map((name) => {
    const albumCount = getUmbrellaAlbums(name).length;
    const artistCount = getUmbrellaArtists(name).length;
    const isActive = normalizeKey(name) === normalizeKey(activeUmbrella);

    return `
      <button
        type="button"
        class="umbrella-list-item ${isActive ? "active" : ""}"
        data-umbrella-name="${escapeHtml(name)}"
      >
        <span class="umbrella-list-name">${escapeHtml(name)}</span>
        <span class="umbrella-list-meta">
          ${artistCount} artist${artistCount === 1 ? "" : "s"} • ${albumCount} album${albumCount === 1 ? "" : "s"}
        </span>
      </button>
    `;
  }).join("");
}

function renderUmbrellaDetail(name) {
  if (!umbrellaDetailEmpty || !umbrellaDetailContent) return;

  activeUmbrella = name;

  const albums = getUmbrellaAlbums(name);
  const artists = getUmbrellaArtists(name);

  umbrellaDetailEmpty.classList.add("hidden");
  umbrellaDetailContent.classList.remove("hidden");

  if (selectedUmbrellaName) selectedUmbrellaName.textContent = name;
  if (selectedUmbrellaArtistCount) selectedUmbrellaArtistCount.textContent = String(artists.length);
  if (selectedUmbrellaAlbumCount) selectedUmbrellaAlbumCount.textContent = String(albums.length);

  if (umbrellaArtistsList) {
    umbrellaArtistsList.innerHTML = artists.length
      ? artists.map((artist) => `<span class="umbrella-chip">${escapeHtml(artist)}</span>`).join("")
      : `<div class="umbrella-empty">No artists linked to this umbrella yet.</div>`;
  }

  if (umbrellaAlbumsList) {
    umbrellaAlbumsList.innerHTML = albums.length
      ? albums.map((row) => `
          <div class="umbrella-album-item">
            <p class="umbrella-album-title">${escapeHtml(row.album || "Untitled album")}</p>
            <p class="umbrella-album-meta">
              ${escapeHtml(row.artist || "Unknown artist")}${row.year ? ` • ${escapeHtml(row.year)}` : ""}
            </p>
          </div>
        `).join("")
      : `<div class="umbrella-empty">No albums linked to this umbrella yet.</div>`;
  }

  renderUmbrellaList();
}

async function fetchAlbums() {
  let allRows = [];
  let from = 0;
  const batchSize = 1000;
  let keepGoing = true;

  while (keepGoing) {
    const to = from + batchSize - 1;

    const { data, error } = await supabase
      .from("albums")
      .select("id, album, artist, year")
      .eq("user_id", user.id)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      console.error("Error loading albums:", error);
      alert(`Albums load error: ${error.message}`);

      if (umbrellaList) {
        umbrellaList.innerHTML = `<div class="umbrella-empty">Could not load albums.</div>`;
      }

      return false;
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

  allAlbums = allRows;
  return true;
}

async function fetchUmbrellaLinks() {
  const { data, error } = await supabase
    .from("umbrella_artists")
    .select("id, umbrella_name, artist, album_id")
    .eq("user_id", user.id)
    .order("umbrella_name", { ascending: true });

  if (error) {
    console.error("Error loading umbrella_artists:", error);
    alert(`Umbrella load error: ${error.message}`);

    if (umbrellaList) {
      umbrellaList.innerHTML = `<div class="umbrella-empty">Could not load umbrella artists.</div>`;
    }

    return false;
  }

  allUmbrellaLinks = data || [];
  return true;
}

function rebuildUmbrellaPage() {
  umbrellaNames = getUniqueUmbrellas();

  if (!umbrellaNames.length) {
    if (umbrellaList) {
      umbrellaList.innerHTML = `<div class="umbrella-empty">No umbrella artists found yet.</div>`;
    }

    if (umbrellaDetailEmpty) umbrellaDetailEmpty.classList.remove("hidden");
    if (umbrellaDetailContent) umbrellaDetailContent.classList.add("hidden");

    return;
  }

  if (!activeUmbrella || !umbrellaNames.some((name) => normalizeKey(name) === normalizeKey(activeUmbrella))) {
    activeUmbrella = umbrellaNames[0];
  }

  renderUmbrellaList();
  renderUmbrellaDetail(activeUmbrella);
}

function updateSelectedCount() {
  if (umbrellaSelectedCount) {
    umbrellaSelectedCount.textContent = `${selectedAlbumIds.size} selected`;
  }
}

function renderAlbumPicker() {
  if (!umbrellaAlbumPickerList) return;

  const searchTerm = normalizeKey(umbrellaAlbumSearchInput?.value);

  if (!searchTerm) {
    if (isEditingUmbrella) {
      const selectedIds = getCurrentUmbrellaAlbumIds(editingOriginalUmbrellaName);
      filteredPickerAlbums = allAlbums.filter((album) => selectedIds.has(Number(album.id)));
    } else {
      filteredPickerAlbums = [];
    }
  } else {
    filteredPickerAlbums = allAlbums
      .filter((album) => {
        const searchable = [
          album.album,
          album.artist,
          album.year
        ].join(" ").toLowerCase();

        return searchable.includes(searchTerm);
      })
      .sort((a, b) => {
        const artistCompare = normalizeText(a.artist).localeCompare(normalizeText(b.artist));
        if (artistCompare !== 0) return artistCompare;

        const yearA = Number(rowOrEmpty(a.year));
        const yearB = Number(rowOrEmpty(b.year));

        if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) {
          return yearA - yearB;
        }

        return normalizeText(a.album).localeCompare(normalizeText(b.album));
      })
      .slice(0, 150);
  }

  if (!filteredPickerAlbums.length) {
    umbrellaAlbumPickerList.innerHTML = `<div class="umbrella-empty">Search for an album or artist to begin.</div>`;

    if (tickAllUmbrellaAlbums) tickAllUmbrellaAlbums.checked = false;

    updateSelectedCount();
    return;
  }

  umbrellaAlbumPickerList.innerHTML = filteredPickerAlbums.map((album) => {
    const albumId = Number(album.id);
    const checked = selectedAlbumIds.has(albumId) ? "checked" : "";

    return `
      <label class="umbrella-picker-item">
        <input
          type="checkbox"
          class="umbrella-album-checkbox"
          data-album-id="${albumId}"
          ${checked}
        />
        <div class="umbrella-picker-main">
          <p class="umbrella-picker-title">${escapeHtml(album.album || "Untitled album")}</p>
          <p class="umbrella-picker-meta">
            ${escapeHtml(album.artist || "Unknown artist")}${album.year ? ` • ${escapeHtml(album.year)}` : ""}
          </p>
        </div>
      </label>
    `;
  }).join("");

  const allVisibleSelected =
    filteredPickerAlbums.length > 0 &&
    filteredPickerAlbums.every((album) => selectedAlbumIds.has(Number(album.id)));

  if (tickAllUmbrellaAlbums) tickAllUmbrellaAlbums.checked = allVisibleSelected;

  updateSelectedCount();
}

function resetModalState() {
  isEditingUmbrella = false;
  editingOriginalUmbrellaName = "";
  selectedAlbumIds.clear();
  filteredPickerAlbums = [];

  if (tickAllUmbrellaAlbums) tickAllUmbrellaAlbums.checked = false;

  if (umbrellaAlbumPickerList) {
    umbrellaAlbumPickerList.innerHTML = `<div class="umbrella-empty">Search for an album or artist to begin.</div>`;
  }

  updateSelectedCount();
}

function openAddUmbrellaModal() {
  if (!addUmbrellaModal) return;

  addUmbrellaForm?.reset();
  resetModalState();

  if (umbrellaModalTitle) umbrellaModalTitle.textContent = "Add Umbrella Artist";
  if (umbrellaSaveBtn) umbrellaSaveBtn.textContent = "Save";

  addUmbrellaModal.classList.remove("hidden");
}

function openEditUmbrellaModal() {
  if (!addUmbrellaModal || !activeUmbrella) return;

  addUmbrellaForm?.reset();
  resetModalState();

  isEditingUmbrella = true;
  editingOriginalUmbrellaName = activeUmbrella;

  const currentAlbumIds = getCurrentUmbrellaAlbumIds(activeUmbrella);
  currentAlbumIds.forEach((albumId) => selectedAlbumIds.add(albumId));

  if (umbrellaNameInput) umbrellaNameInput.value = activeUmbrella;
  if (umbrellaModalTitle) umbrellaModalTitle.textContent = "Edit Umbrella Artist";
  if (umbrellaSaveBtn) umbrellaSaveBtn.textContent = "Update";

  updateSelectedCount();
  renderAlbumPicker();

  addUmbrellaModal.classList.remove("hidden");
}

function closeAddUmbrellaModal() {
  if (!addUmbrellaModal) return;

  addUmbrellaModal.classList.add("hidden");
  addUmbrellaForm?.reset();
  resetModalState();
}

async function saveUmbrellaAssignments() {
  const umbrellaName = normalizeText(umbrellaNameInput?.value);

  if (!umbrellaName) {
    alert("Please enter an umbrella name.");
    return;
  }

  if (selectedAlbumIds.size === 0) {
    alert("Please select at least one album.");
    return;
  }

  const selectedIds = [...selectedAlbumIds];

  if (!isEditingUmbrella) {
    const rowsToInsert = selectedIds.map((albumId) => {
      const album = getAlbumById(albumId);

      return {
        umbrella_name: umbrellaName,
        artist: album?.artist || "",
        album_id: albumId,
        user_id: user.id
      };
    });

    const { error } = await supabase
      .from("umbrella_artists")
      .upsert(rowsToInsert, { onConflict: "artist,album_id,umbrella_name,user_id" });

    if (error) {
      console.error("Error saving umbrella assignments:", error);
      alert(`Could not save umbrella artist: ${error.message}`);
      return;
    }
  } else {
    const oldAlbumIds = getCurrentUmbrellaAlbumIds(editingOriginalUmbrellaName);

    const albumsToRemove = [...oldAlbumIds].filter((albumId) => !selectedAlbumIds.has(albumId));
    const albumsToKeep = [...oldAlbumIds].filter((albumId) => selectedAlbumIds.has(albumId));
    const albumsToAdd = selectedIds.filter((albumId) => !oldAlbumIds.has(albumId));

    if (albumsToRemove.length) {
      const { error: removeError } = await supabase
        .from("umbrella_artists")
        .delete()
        .eq("user_id", user.id)
        .eq("umbrella_name", editingOriginalUmbrellaName)
        .in("album_id", albumsToRemove);

      if (removeError) {
        console.error("Error removing umbrella links:", removeError);
        alert(`Could not update umbrella artist: ${removeError.message}`);
        return;
      }
    }

    if (editingOriginalUmbrellaName !== umbrellaName && albumsToKeep.length) {
      const { error: renameError } = await supabase
        .from("umbrella_artists")
        .update({ umbrella_name: umbrellaName })
        .eq("user_id", user.id)
        .eq("umbrella_name", editingOriginalUmbrellaName)
        .in("album_id", albumsToKeep);

      if (renameError) {
        console.error("Error renaming umbrella links:", renameError);
        alert(`Could not rename umbrella artist: ${renameError.message}`);
        return;
      }
    }

    if (albumsToAdd.length) {
      const rowsToInsert = albumsToAdd.map((albumId) => {
        const album = getAlbumById(albumId);

        return {
          umbrella_name: umbrellaName,
          artist: album?.artist || "",
          album_id: albumId,
          user_id: user.id
        };
      });

      const { error: addError } = await supabase
        .from("umbrella_artists")
        .upsert(rowsToInsert, { onConflict: "artist,album_id,umbrella_name,user_id" });

      if (addError) {
        console.error("Error adding new umbrella links:", addError);
        alert(`Could not update umbrella artist: ${addError.message}`);
        return;
      }
    }
  }

  const loadedAlbums = await fetchAlbums();
  const loadedUmbrellas = await fetchUmbrellaLinks();

  if (!loadedAlbums || !loadedUmbrellas) return;

  closeAddUmbrellaModal();
  rebuildUmbrellaPage();
  renderUmbrellaDetail(umbrellaName);
}

umbrellaList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-umbrella-name]");
  if (!button) return;

  const name = button.getAttribute("data-umbrella-name");
  renderUmbrellaDetail(name);
});

umbrellaSearchInput?.addEventListener("input", renderUmbrellaList);

openAddUmbrellaBtn?.addEventListener("click", openAddUmbrellaModal);
editUmbrellaBtn?.addEventListener("click", openEditUmbrellaModal);
closeAddUmbrellaBtn?.addEventListener("click", closeAddUmbrellaModal);
cancelAddUmbrellaBtn?.addEventListener("click", closeAddUmbrellaModal);

umbrellaAlbumSearchInput?.addEventListener("input", renderAlbumPicker);

umbrellaAlbumPickerList?.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".umbrella-album-checkbox");
  if (!checkbox) return;

  const albumId = Number(checkbox.getAttribute("data-album-id"));
  if (!Number.isFinite(albumId)) return;

  if (checkbox.checked) {
    selectedAlbumIds.add(albumId);
  } else {
    selectedAlbumIds.delete(albumId);
  }

  const allVisibleSelected =
    filteredPickerAlbums.length > 0 &&
    filteredPickerAlbums.every((album) => selectedAlbumIds.has(Number(album.id)));

  if (tickAllUmbrellaAlbums) tickAllUmbrellaAlbums.checked = allVisibleSelected;

  updateSelectedCount();
});

tickAllUmbrellaAlbums?.addEventListener("change", () => {
  filteredPickerAlbums.forEach((album) => {
    const albumId = Number(album.id);

    if (tickAllUmbrellaAlbums.checked) {
      selectedAlbumIds.add(albumId);
    } else {
      selectedAlbumIds.delete(albumId);
    }
  });

  renderAlbumPicker();
});

addUmbrellaForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await saveUmbrellaAssignments();
});

deleteUmbrellaBtn?.addEventListener("click", async () => {
  if (!activeUmbrella) return;

  const confirmed = window.confirm(
    `Remove the umbrella "${activeUmbrella}" from all linked albums?`
  );

  if (!confirmed) return;

  const { error } = await supabase
    .from("umbrella_artists")
    .delete()
    .eq("user_id", user.id)
    .eq("umbrella_name", activeUmbrella);

  if (error) {
    console.error("Error removing umbrella:", error);
    alert(`Could not remove umbrella artist: ${error.message}`);
    return;
  }

  const loadedAlbums = await fetchAlbums();
  const loadedUmbrellas = await fetchUmbrellaLinks();

  if (!loadedAlbums || !loadedUmbrellas) return;

  activeUmbrella = "";
  rebuildUmbrellaPage();
});

async function init() {
  const loadedAlbums = await fetchAlbums();
  const loadedUmbrellas = await fetchUmbrellaLinks();

  if (!loadedAlbums || !loadedUmbrellas) return;

  rebuildUmbrellaPage();
}

init();