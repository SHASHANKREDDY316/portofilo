const themeButton = document.querySelector(".theme");
const themeKey = "portfolio-theme";
let preferredTheme;

try {
  preferredTheme = localStorage.getItem(themeKey);
} catch {
  // Theme selection still works in the current page.
}

function applyTheme() {
  const isDark = preferredTheme !== "light";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeButton.setAttribute("aria-pressed", String(isDark));
}

applyTheme();
themeButton.hidden = false;
themeButton.addEventListener("click", () => {
  preferredTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme();

  try {
    localStorage.setItem(themeKey, preferredTheme);
  } catch {
    // Keep the selected theme for the current page.
  }
});

const filters = document.querySelector(".filters");
const filterButtons = filters.querySelectorAll("button");
const projects = document.querySelectorAll(".project");
const filterStatus = document.querySelector("#filter-status");

function showAllProjects() {
  for (const project of projects) project.hidden = false;
  for (const button of filterButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === "all"));
  }
  filterStatus.textContent = `${projects.length} projects shown.`;
}

function openLinkedProject(event) {
  showAllProjects();
  const details = document.getElementById(event.currentTarget.hash.slice(1))?.querySelector("details");
  if (details) details.open = true;
}

document.querySelector("#world-project").addEventListener("click", openLinkedProject);
document.querySelector("#featured-project").addEventListener("click", openLinkedProject);

filters.hidden = false;
filters.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (!button) return;

  const category = button.dataset.filter;
  let visibleCount = 0;
  for (const project of projects) {
    const visible = category === "all" || project.dataset.categories.split(" ").includes(category);
    project.hidden = !visible;
    visibleCount += Number(visible);
  }

  for (const filterButton of filterButtons) {
    filterButton.setAttribute("aria-pressed", String(filterButton === button));
  }

  filterStatus.textContent = visibleCount === 1 ? "1 project shown." : `${visibleCount} projects shown.`;
});

const header = document.querySelector(".header");
const navStops = [...header.querySelectorAll("nav a")].map(link => ({
  link,
  section: document.getElementById(link.hash.slice(1))
}));
let navFrame = 0;

function updateNavigation() {
  navFrame = 0;
  const range = document.documentElement.scrollHeight - innerHeight;
  const atEnd = range > 0 && range - scrollY < 4;
  const threshold = header.offsetHeight + Math.min(innerHeight * .23, 140);
  let current;
  for (const stop of navStops) {
    if (stop.section.getBoundingClientRect().top <= threshold || atEnd) current = stop;
  }

  for (const stop of navStops) {
    if (stop === current) stop.link.setAttribute("aria-current", "location");
    else stop.link.removeAttribute("aria-current");
  }

  header.style.setProperty("--progress", range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0);
}

function scheduleNavigation() {
  if (!navFrame) navFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener("scroll", scheduleNavigation, { passive: true });
window.addEventListener("resize", scheduleNavigation);
if ("ResizeObserver" in window) new ResizeObserver(scheduleNavigation).observe(document.body);
updateNavigation();
