// Live search and filters on /exercises/. The page works without this: every exercise is listed, grouped by movement.
// The rule is core's filterLibrary (packages/core/src/exercise-index.ts) for which exercises match; the page keeps its
// own grouped order. apps/site/tests/exercises.test.ts checks both against core for every exercise. No packages, no
// network, nothing stored.

/** Core's searchText: lower case, no accents or apostrophes, a hyphen read as a space. */
export function searchText(s) {
  return String(s)
    .toLocaleLowerCase("en-GB")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "")
    .replace(/[-‐‑–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const squashed = (s) => s.replace(/ /g, "");

/**
 * Whether one row matches: every filter given, and the search in its name, or in a muscle, equipment or movement name.
 * `row` holds what the page writes on each list item (data-*): name and other already in searchText form.
 */
export function matches(row, f) {
  if (f.equipment && row.equipment !== f.equipment) return false;
  if (f.movement && row.movement !== f.movement) return false;
  if (f.difficulty && row.difficulty !== f.difficulty) return false;
  if (f.muscle && !row.primary.includes(f.muscle) && !row.secondary.includes(f.muscle)) return false;
  const q = squashed(searchText(f.query ?? ""));
  if (!q) return true;
  return squashed(row.name).includes(q) || row.other.some((s) => squashed(s).includes(q));
}

/** A list item's data, as matches reads it. */
export const rowOf = (li) => ({
  name: li.dataset.name,
  other: li.dataset.other ? li.dataset.other.split("|") : [],
  equipment: li.dataset.equipment,
  movement: li.dataset.movement,
  difficulty: li.dataset.difficulty,
  primary: li.dataset.primary ? li.dataset.primary.split(" ") : [],
  secondary: li.dataset.secondary ? li.dataset.secondary.split(" ") : [],
});

const FIELDS = ["q", "muscle", "equipment", "movement", "difficulty"];

function start() {
  const form = document.querySelector(".finder");
  const count = document.getElementById("count");
  const clear = document.getElementById("clear");
  const words = JSON.parse(document.getElementById("library-words").textContent);
  if (!form || !count) return;
  const rows = [...document.querySelectorAll("#results li")].map((li) => ({ li, row: rowOf(li) }));
  const groups = [...document.querySelectorAll("#results .group")];
  const field = (name) => form.elements.namedItem(name);

  // Start from the address, so a filtered list can be shared and Back returns to it.
  const params = new URLSearchParams(location.search);
  for (const name of FIELDS) {
    const el = field(name);
    const value = params.get(name);
    if (el && value && (el.tagName !== "SELECT" || [...el.options].some((o) => o.value === value))) el.value = value;
  }

  let last = "";
  const apply = () => {
    const f = { query: field("q").value, muscle: field("muscle").value, equipment: field("equipment").value, movement: field("movement").value, difficulty: field("difficulty").value };
    let shown = 0;
    for (const { li, row } of rows) {
      const ok = matches(row, f);
      li.hidden = !ok;
      if (ok) shown++;
    }
    for (const g of groups) g.hidden = !g.querySelector("li:not([hidden])");
    const text = shown ? words.counts[shown] : words.nothing;
    // Said once per change, politely: the status line only changes when the result does.
    if (text !== last) count.textContent = last = text;
    count.classList.toggle("nothing", !shown);
    const next = new URLSearchParams();
    for (const name of FIELDS) if (field(name).value.trim()) next.set(name, field(name).value.trim());
    const query = next.toString();
    // The clear button shows while anything is set, so it is also there when nothing matches.
    if (clear) clear.hidden = !query;
    history.replaceState(null, "", query ? `?${query}` : location.pathname);
  };

  // Empties the search and every filter, then puts the focus back in the search box; the count says the new total.
  clear?.addEventListener("click", () => {
    for (const name of FIELDS) field(name).value = "";
    apply();
    field("q").focus();
  });
  form.addEventListener("input", apply);
  form.addEventListener("change", apply);
  form.addEventListener("submit", (event) => event.preventDefault());
  form.hidden = false;
  last = count.textContent;
  apply();
}

if (typeof document !== "undefined") start();
