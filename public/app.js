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
  space: `
    <svg viewBox="0 0 220 140" fill="none" role="img" aria-label="Prime Desert space survival starfighter emblem" xmlns="http://www.w3.org/2000/svg">
      <g fill="#f1f2f5" opacity="0.4">
        <circle cx="38" cy="28" r="1.6" />
        <circle cx="178" cy="24" r="1.8" />
        <circle cx="192" cy="96" r="1.4" />
        <circle cx="44" cy="112" r="1.6" />
        <circle cx="142" cy="18" r="1.2" />
      </g>
      <!-- Amber solar desert rift ring -->
      <ellipse cx="110" cy="74" rx="74" ry="30" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 5" opacity="0.55" />
      <!-- Fuel Oasis orb -->
      <circle cx="164" cy="54" r="9" fill="#f59e0b" opacity="0.25" />
      <circle cx="164" cy="54" r="5" fill="#fde047" stroke="#f59e0b" stroke-width="1.5" />
      <!-- Thruster trail -->
      <path d="M54 96L88 78" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" opacity="0.8" />
      <path d="M64 91L88 78" stroke="#fef08a" stroke-width="2" stroke-linecap="round" />
      <!-- Sleek Starfighter hull -->
      <path d="M138 48L98 64L84 78L98 86L120 78L138 48Z" fill="#38bdf8" stroke="#f8fafc" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M98 64L80 62L88 74Z" fill="#f59e0b" />
      <path d="M108 82L108 98L94 86Z" fill="#f59e0b" />
      <circle cx="114" cy="66" r="4.5" fill="#0f172a" stroke="#e0f2fe" stroke-width="1.5" />
      <!-- 31,397 Supernova beacon -->
      <polygon points="110,110 114,118 122,120 114,122 110,130 106,122 98,120 106,118" fill="#a78bfa" />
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

function initShareModal() {
  const openBtn = document.getElementById("share-site-btn");
  const modal = document.getElementById("share-modal");
  const closeBtn = document.getElementById("share-modal-close");
  const urlInput = document.getElementById("share-url-input");
  const copyBtn = document.getElementById("share-copy-link");
  const nativeBtn = document.getElementById("share-native-btn");
  const discordBtn = document.getElementById("share-discord");
  const feedback = document.getElementById("share-feedback");
  if (!openBtn || !modal) return;

  const shareUrl = `${window.location.origin}/`;
  const shareTitle = "KillerGeeks Play — Zero-Sign-In Browser Arcade";
  const shareText =
    "Play deterministic zero-RNG math & roguelike games straight in your browser at KillerGeeks Play:";
  const discordMd = `**${shareTitle}**\n> ${shareText}\n${shareUrl}`;

  if (urlInput) urlInput.value = shareUrl;

  const setHref = (id, href) => {
    const el = document.getElementById(id);
    if (el) el.setAttribute("href", href);
  };
  setHref(
    "share-x",
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}&hashtags=KillerGeeks,IndieGames`,
  );
  setHref(
    "share-fb",
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
  );
  setHref(
    "share-reddit",
    `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareTitle)}`,
  );
  setHref(
    "share-bsky",
    `https://bsky.app/intent/compose?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`,
  );
  setHref(
    "share-wa",
    `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`,
  );
  setHref("share-sms", `sms:?&body=${encodeURIComponent(`${shareText} ${shareUrl}`)}`);

  const flash = (msg) => {
    if (!feedback) return;
    feedback.textContent = msg;
    window.setTimeout(() => {
      if (feedback.textContent === msg) feedback.textContent = "";
    }, 2400);
  };

  const openModal = () => {
    modal.hidden = false;
    closeBtn?.focus();
  };
  const closeModal = () => {
    modal.hidden = true;
    openBtn.focus();
  };

  openBtn.addEventListener("click", openModal);
  closeBtn?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      flash("Site link copied to clipboard!");
    } catch {
      urlInput?.select();
      flash("Select & copy the link above.");
    }
  });

  discordBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(discordMd);
      flash("Discord message copied — paste in any channel!");
    } catch {
      flash("Clipboard blocked — copy the link above.");
    }
  });

  if (nativeBtn && typeof navigator.share === "function") {
    nativeBtn.hidden = false;
    nativeBtn.addEventListener("click", async () => {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        flash("Shared!");
      } catch {
        // User canceled OS share sheet
      }
    });
  }
}

initShareModal();

