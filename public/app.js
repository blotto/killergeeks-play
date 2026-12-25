const ICONS = {
  quest: `
    <svg viewBox="0 0 220 140" fill="none" role="img" aria-label="Prime Quest isometric dungeon emblem" xmlns="http://www.w3.org/2000/svg">
      <!-- Subtle isometric prime-walk grid -->
      <g stroke="#f1f2f5" stroke-width="1.5" opacity="0.14">
        <path d="M110 18L186 58L110 98L34 58Z" />
        <path d="M72 38L148 78" />
        <path d="M148 38L72 78" />
        <path d="M53 48L129 88" />
        <path d="M167 48L91 88" />
      </g>
      <!-- Carved prime-walk corridor path -->
      <path d="M62 72L92 56L110 66L134 52L156 64" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      <!-- Isometric stone dungeon wall block -->
      <path d="M110 34L132 46L110 58L88 46Z" fill="#1e293b" stroke="#f1f2f5" stroke-width="2" />
      <path d="M88 46V64L110 76V58Z" fill="#0f172a" stroke="#f1f2f5" stroke-width="1.6" opacity="0.85" />
      <path d="M132 46V64L110 76V58Z" fill="#162033" stroke="#f1f2f5" stroke-width="1.6" opacity="0.85" />
      <!-- Hero torch & twin-prime treasure beacon -->
      <circle cx="62" cy="72" r="6" fill="#34d399" />
      <circle cx="62" cy="72" r="11" stroke="#34d399" stroke-width="1.5" opacity="0.45" />
      <polygon points="156,54 164,64 156,74 148,64" fill="#e06a45" stroke="#fde68a" stroke-width="1.6" />
      <!-- 26,861 Boss Crown marker -->
      <path d="M98 112H122L125 103L116 108L110 100L104 108L95 103L98 112Z" fill="#f5b952" />
    </svg>
  `,
  arcade: `
    <svg viewBox="0 0 120 100" fill="none" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <rect x="14" y="14" width="92" height="72" rx="10" stroke="#343b4d" stroke-width="2.5" />
      <path d="M36 44H56M46 34V54" stroke="#f1f2f5" stroke-width="4" stroke-linecap="round" />
      <circle cx="78" cy="40" r="5" fill="#e06a45" />
      <circle cx="88" cy="52" r="5" fill="#38bdf8" />
    </svg>
  `,
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderGameCard(game, idx) {
  const index = game.index || String(idx + 1).padStart(2, "0");
  const status = game.status || "live";
  const tagsHtml = Array.isArray(game.tags)
    ? `<ul class="tile-tags">${game.tags.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`
    : "";
  const editionsHtml =
    Array.isArray(game.editions) && game.editions.length > 0
      ? `
        <div class="edition-strip" aria-label="${escapeHtml(game.name)} editions">
          <span class="edition-label">Editions</span>
          ${game.editions
            .map(
              (ed) =>
                `<a class="edition-pill" href="${escapeHtml(ed.url)}">${escapeHtml(ed.label)}</a>`,
            )
            .join("")}
        </div>
      `
      : "";

  return `
    <article class="game-card">
      <a class="project-tile" href="${escapeHtml(game.url)}">
        <div class="tile-meta">
          <span class="tile-index-wrap">
            <span class="tile-index">${escapeHtml(index)}</span>
            <span class="tile-host">${escapeHtml(game.path || game.url)}</span>
          </span>
          <span class="tile-status">
            <span class="status-dot" aria-hidden="true"></span>
            ${escapeHtml(status)}
          </span>
        </div>
        <div class="tile-stage">${ICONS[game.icon] || ICONS.arcade}</div>
        <div class="tile-head">
          <h2 class="tile-title">${escapeHtml(game.name)}</h2>
          <span class="tile-arrow" aria-hidden="true">&#8599;</span>
        </div>
        <p class="tile-desc">${escapeHtml(game.description)}</p>
        ${tagsHtml}
      </a>
      ${editionsHtml}
    </article>
  `;
}

async function hydrateGames() {
  const grid = document.getElementById("games-grid");
  const countEl = document.getElementById("game-count");
  if (!grid) return;

  try {
    const res = await fetch("./games.json", { cache: "no-cache" });
    if (!res.ok) return;
    const games = await res.json();
    if (!Array.isArray(games) || games.length === 0) return;

    grid.dataset.count = String(games.length);
    grid.innerHTML = games.map(renderGameCard).join("");

    if (countEl) {
      const padded = String(games.length).padStart(2, "0");
      countEl.textContent = `${padded} ${games.length === 1 ? "Game" : "Games"}`;
    }
  } catch {
    // Keep pre-rendered static HTML fallback
  }
}

hydrateGames();
