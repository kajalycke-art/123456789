const data = window.SHELF;
const list = document.getElementById("list");
const search = document.getElementById("search");
const score = document.getElementById("score");
const genre = document.getElementById("genre");
const suggest = document.getElementById("suggest");
const counts = document.getElementById("counts");
const empty = document.getElementById("empty");
const moreWrap = document.getElementById("more-wrap");
const more = document.getElementById("more");

const PAGE = 25;
const state = {
  sortKey: "title",
  sortDir: 1,
  open: new Set(),
  limit: PAGE,
  activeSuggest: -1,
};

function genresOf(item) {
  const set = new Set(item.genres || []);
  for (const option of item.options) for (const g of option.genres || []) set.add(g);
  return set;
}

function leadsOf(item) {
  const names = [...(item.leads || [])];
  for (const option of item.options) {
    for (const name of option.leads || []) {
      if (!names.includes(name)) names.push(name);
    }
  }
  return names;
}

const genres = new Set();
for (const item of data.titles) for (const g of genresOf(item)) genres.add(g);
for (const name of [...genres].sort()) {
  const opt = document.createElement("option");
  opt.value = name;
  opt.textContent = name;
  genre.appendChild(opt);
}

const UNIVERSES = {
  Alien: ["Alien", "Aliens", "Alien 3", "Alien Resurrection", "Alien vs. Predator"],
  Predator: ["Predator", "Predator 2", "The Predator", "Alien vs. Predator"],
  "Star Wars": ["Star Wars: The Complete Saga", "Star Wars: The Force Awakens", "Rogue One"],
  "Indiana Jones": ["Raiders of the Lost Ark", "Indiana Jones and the Temple of Doom", "Indiana Jones and the Last Crusade", "Indiana Jones and the Kingdom of the Crystal Skull"],
  Bourne: ["The Bourne Identity", "The Bourne Supremacy", "The Bourne Ultimatum", "The Bourne Legacy"],
  "Lord of the Rings": ["The Fellowship of the Ring", "The Two Towers", "The Return of the King", "Beyond the Lord of the Rings", "An Unexpected Journey", "The Desolation of Smaug", "The Battle of the Five Armies"],
  Hobbit: ["An Unexpected Journey", "The Desolation of Smaug", "The Battle of the Five Armies"],
  Twilight: ["twilight", "new moon", "eclipse"],
  Matrix: ["The Matrix", "The Matrix Reloaded", "The Matrix Revolutions"],
  Superman: ["Superman: The Movie", "Superman II", "Superman Returns"],
  "Pirates of the Caribbean": ["Pirates of the Caribbean", "Pirates of the Caribbean: The Curse of the Black Pearl", "Pirates of the Caribbean: Død mands kiste", "Pirates of the Caribbean: Ved verdens ende"],
  "Star Trek": ["Star Trek", "Star Trek Beyond"],
  "Starship Troopers": ["Starship Troopers", "Starship Troopers Invasion", "Starship Troopers 2"],
};

function universesOf(item) {
  return Object.keys(UNIVERSES).filter((name) => UNIVERSES[name].includes(item.title));
}

function yearsOf(item) {
  return [...new Set(item.options.map((o) => o.year).filter(Boolean))].sort((a, b) => a - b);
}

function yearOf(item) {
  const years = yearsOf(item);
  return years.length === 1 ? years[0] : null;
}

function yearLabel(item) {
  const years = yearsOf(item);
  if (years.length === 1) return String(years[0]);
  if (years.length > 1) return "Several";
  return "—";
}

function scoresOf(item) {
  return item.options.map((o) => o.imdbScore).filter((n) => n != null);
}

function bestScore(item) {
  const scores = scoresOf(item);
  return scores.length ? Math.max(...scores) : -1;
}

function textMatches(text, q) {
  const lower = (text || "").toLowerCase();
  if (q.length <= 3) {
    return lower.split(/[^a-z0-9æøå]+/).filter(Boolean).some((word) => word === q || word.startsWith(q));
  }
  return lower.includes(q);
}

function matches(item) {
  const q = search.value.trim().toLowerCase();
  if (q) {
    const universeNames = Object.keys(UNIVERSES).filter((name) => textMatches(name, q));
    if (universeNames.length) {
      if (!universeNames.some((name) => universesOf(item).includes(name))) return false;
    } else {
      const hay = [
        item.title,
        item.shelf,
        item.find,
        item.format,
        ...leadsOf(item),
        ...(q.length > 3 ? [item.description || "", ...(item.options.map((o) => o.description || ""))] : []),
        ...(item.options.map((o) => o.imdbTitle || "")),
        ...genresOf(item),
        ...universesOf(item),
      ].join(" ");
      if (!textMatches(hay, q)) return false;
    }
  }
  if (genre.value && !genresOf(item).has(genre.value)) return false;
  if (score.value === "none") return scoresOf(item).length !== 1;
  if (score.value) {
    const min = Number(score.value);
    if (!scoresOf(item).some((n) => n >= min)) return false;
  }
  return true;
}

function sortValue(item, key) {
  if (key === "title") return item.title || "";
  if (key === "year") return yearOf(item);
  if (key === "genre") return [...genresOf(item)].sort().join(", ");
  if (key === "leads") return leadsOf(item).join(", ");
  if (key === "imdb") return bestScore(item);
  if (key === "find") return item.find || "";
  return "";
}

function sorted(rows) {
  const dir = state.sortDir;
  return [...rows].sort((a, b) => {
    if (state.sortKey === "year") {
      const ay = yearOf(a);
      const by = yearOf(b);
      if (ay == null && by == null) return a.title.localeCompare(b.title, "en", { sensitivity: "base" });
      if (ay == null) return 1;
      if (by == null) return -1;
      return (ay - by) * dir || a.title.localeCompare(b.title, "en", { sensitivity: "base" });
    }
    const av = sortValue(a, state.sortKey);
    const bv = sortValue(b, state.sortKey);
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
    return String(av).localeCompare(String(bv), "en", { sensitivity: "base" }) * dir;
  });
}

function renderImdb(item) {
  if (!item.options.length) return '<span class="meta">No IMDb match</span>';
  return item.options.map((option) => {
    const scoreText = option.imdbScore == null ? "No score" : option.imdbScore.toFixed(1);
    const year = option.year ? " (" + option.year + ")" : "";
    const label = item.options.length > 1 ? option.imdbTitle + year + " · " : "";
    return `<div class="option"><span class="score">${scoreText}</span> <a href="${option.imdbUrl}" target="_blank" rel="noopener">${label}IMDb</a></div>`;
  }).join("");
}

function renderGenres(item) {
  const names = [...genresOf(item)];
  if (!names.length) return '<span class="meta">Genre not listed</span>';
  return names.map((name) => `<span class="genre">${name}</span>`).join(" ");
}

function renderLeads(item) {
  const names = leadsOf(item);
  if (!names.length) return '<span class="meta">Lead actors not listed</span>';
  return names.map((name) => `<span class="lead">${name}</span>`).join(" ");
}

function descriptionOf(item) {
  if (item.description) return item.description;
  const option = item.options.find((o) => o.description);
  return option ? option.description : "";
}

function updateSortUi() {
  document.querySelectorAll("th").forEach((th) => th.removeAttribute("aria-sort"));
  const buttons = [...document.querySelectorAll(`.sort[data-sort="${state.sortKey}"]`)];
  if (!buttons.length) return;
  const th = buttons[0].closest("th");
  if (th) th.setAttribute("aria-sort", state.sortDir === 1 ? "ascending" : "descending");
  document.querySelectorAll(".sort").forEach((other) => {
    const active = other.dataset.sort === state.sortKey;
    other.querySelector(".arrow").textContent = active ? (state.sortDir === 1 ? "↑" : "↓") : "↕";
  });
}

function suggestionPool() {
  const pool = [];
  const seen = new Set();
  function add(label, kind) {
    const key = kind + ":" + label.toLowerCase();
    if (!label || seen.has(key)) return;
    seen.add(key);
    pool.push({ label, kind });
  }
  for (const item of data.titles) {
    add(item.title, "Title");
    for (const name of leadsOf(item)) add(name, "Actor");
    for (const g of genresOf(item)) add(g, "Genre");
    for (const name of universesOf(item)) add(name, "Universe");
  }
  return pool;
}

const suggestions = suggestionPool();

function hideSuggest() {
  suggest.hidden = true;
  suggest.innerHTML = "";
  state.activeSuggest = -1;
}

function showSuggest() {
  const q = search.value.trim().toLowerCase();
  if (!q) {
    hideSuggest();
    return;
  }
  const hits = suggestions
    .filter((item) => item.label.toLowerCase().includes(q))
    .slice(0, 8);
  if (!hits.length) {
    hideSuggest();
    return;
  }
  suggest.innerHTML = hits
    .map((item, idx) => `<li><button type="button" data-idx="${idx}" data-value="${item.label.replaceAll('"', "&quot;")}">${item.label} <span class="kind">${item.kind}</span></button></li>`)
    .join("");
  suggest.hidden = false;
  state.activeSuggest = -1;
}

function applySuggestion(value) {
  search.value = value;
  hideSuggest();
  state.limit = PAGE;
  render();
}

function render() {
  const shown = sorted(data.titles.filter(matches));
  const visible = shown.slice(0, state.limit);
  list.innerHTML = "";
  for (const item of visible) {
    const open = state.open.has(item.id);
    const tr = document.createElement("tr");
    tr.className = open ? "is-open" : "";
    tr.dataset.id = item.id;
    const score = bestScore(item);
    const genreText = [...genresOf(item)].join(", ") || "Genre not listed";
    const leadText = leadsOf(item).join(", ") || "Lead actors not listed";
    tr.innerHTML = `
      <td class="title-cell">
        <div class="title"></div>
        <div class="desc"></div>
        <div class="mobile-card">
          <div class="mobile-card-duo">
            <div class="mobile-card-field">
              <span class="mobile-card-label">Year</span>
              <p class="mobile-card-value year-value"></p>
            </div>
            <div class="mobile-card-field">
              <span class="mobile-card-label">IMDb</span>
              <p class="mobile-card-value score-value"></p>
            </div>
            <div class="mobile-card-field">
              <span class="mobile-card-label">Genre</span>
              <p class="mobile-card-clamp genre-value"></p>
            </div>
            <div class="mobile-card-field">
              <span class="mobile-card-label">Find it here</span>
              <p class="mobile-card-clamp find-value"></p>
            </div>
          </div>
          <div class="mobile-card-block">
            <span class="mobile-card-label">Lead actors</span>
            <p class="mobile-card-clamp leads-value"></p>
          </div>
          <p class="mobile-card-clamp desc-value"></p>
        </div>
        <div class="mobile-expand">
          <p class="desc mobile-desc"></p>
          <div class="mobile-card-duo">
            <div class="mobile-card-field">
              <span class="mobile-card-label">Year</span>
              <p class="mobile-card-value year-value"></p>
            </div>
            <div class="mobile-card-field">
              <span class="mobile-card-label">Find it here</span>
              <p class="mobile-card-value find-value"></p>
            </div>
          </div>
          <div class="genres"></div>
          <div class="leads"></div>
          <div class="imdb"></div>
        </div>
      </td>
      <td class="year"></td>
      <td class="genres"></td>
      <td class="leads"></td>
      <td>${renderImdb(item)}</td>
      <td class="find"></td>
    `;
    tr.querySelector(".title").textContent = item.title;
    tr.querySelector("td.year").textContent = yearLabel(item);
    tr.querySelector("td.title-cell > .desc").textContent = descriptionOf(item);
    tr.querySelector("td.genres").innerHTML = renderGenres(item);
    tr.querySelector("td.leads").innerHTML = renderLeads(item);
    tr.querySelector("td.find").textContent = item.find;
    tr.querySelectorAll(".year-value").forEach((el) => { el.textContent = yearLabel(item); });
    tr.querySelectorAll(".find-value").forEach((el) => { el.textContent = item.find || "—"; });
    tr.querySelector(".genre-value").textContent = genreText;
    tr.querySelector(".leads-value").textContent = leadText;
    tr.querySelector(".desc-value").textContent = descriptionOf(item);
    tr.querySelector(".score-value").textContent = score < 0 ? "—" : score.toFixed(1);
    tr.querySelector(".mobile-desc").textContent = descriptionOf(item);
    tr.querySelector(".mobile-expand .genres").innerHTML = renderGenres(item);
    tr.querySelector(".mobile-expand .leads").innerHTML = renderLeads(item);
    tr.querySelector(".mobile-expand .imdb").innerHTML = renderImdb(item);
    list.appendChild(tr);
  }
  counts.textContent = shown.length
    ? `${Math.min(state.limit, shown.length)} of ${shown.length} shown`
    : "0 titles shown";
  empty.hidden = shown.length > 0;
  const remaining = shown.length - visible.length;
  moreWrap.hidden = remaining <= 0;
  if (remaining > 0) more.textContent = `Show ${Math.min(PAGE, remaining)} more`;
  updateSortUi();
}

search.addEventListener("input", () => {
  state.limit = PAGE;
  showSuggest();
  render();
});
search.addEventListener("keydown", (event) => {
  const buttons = [...suggest.querySelectorAll("button")];
  if (suggest.hidden || !buttons.length) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.activeSuggest = (state.activeSuggest + 1) % buttons.length;
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.activeSuggest = (state.activeSuggest - 1 + buttons.length) % buttons.length;
  } else if (event.key === "Enter" && state.activeSuggest >= 0) {
    event.preventDefault();
    applySuggestion(buttons[state.activeSuggest].dataset.value);
    return;
  } else if (event.key === "Escape") {
    hideSuggest();
    return;
  } else {
    return;
  }
  buttons.forEach((btn, idx) => btn.setAttribute("aria-selected", String(idx === state.activeSuggest)));
});
suggest.addEventListener("mousedown", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  event.preventDefault();
  applySuggestion(button.dataset.value);
});
search.addEventListener("blur", () => setTimeout(hideSuggest, 120));

for (const el of [score, genre]) {
  const applyFilter = () => {
    state.limit = PAGE;
    render();
  };
  el.addEventListener("input", applyFilter);
  el.addEventListener("change", applyFilter);
}

document.querySelectorAll(".sort").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.sort;
    state.sortDir = state.sortKey === key ? -state.sortDir : 1;
    state.sortKey = key;
    state.limit = PAGE;
    render();
  });
});

list.addEventListener("click", (event) => {
  if (event.target.closest("a")) return;
  const tr = event.target.closest("tr");
  if (!tr) return;
  if (state.open.has(tr.dataset.id)) state.open.delete(tr.dataset.id);
  else state.open.add(tr.dataset.id);
  render();
});

more.addEventListener("click", () => {
  state.limit += PAGE;
  render();
});

render();
