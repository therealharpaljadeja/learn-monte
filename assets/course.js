/*
 * COURSE RUNTIME — include on every lesson and reference page, after glossary-data.js.
 *
 * Features (all keep the reader on the page):
 *  1. Term popovers    <span class="term">spread</span>  → hover / tap / focus shows the definition
 *  2. Citation previews <sup class="cite"><a href="URL" data-quote="excerpt" data-src="Name">[x]</a></sup>
 *                       → hover shows the quoted source passage; click still opens it
 *  3. Sidenotes        <span class="sidenote" data-label="Why?">…</span>
 *                       → margin note on wide screens, tap-to-expand inline on narrow
 *  4. Progress         <body data-lesson="0001"> + <button class="complete-btn"> → saved in localStorage
 *  5. Reading bar      thin progress bar at the top of the page
 */
(function () {
  const G = window.GLOSSARY || {};
  const root = document.currentScript && document.currentScript.src.replace(/assets\/course\.js.*$/, "");

  // ── lookup ─────────────────────────────────────────────
  const index = {};
  for (const [key, e] of Object.entries(G)) {
    [e.term, key, ...(e.aliases || [])].forEach((n) => (index[n.toLowerCase()] = key));
  }
  const findKey = (el) => el.dataset.term || index[el.textContent.trim().toLowerCase()];

  // ── shared popover ─────────────────────────────────────
  let pop, pinned = null, hideT;
  function ensurePop() {
    if (pop) return pop;
    pop = document.createElement("div");
    pop.className = "popover";
    pop.setAttribute("role", "tooltip");
    pop.addEventListener("mouseenter", () => clearTimeout(hideT));
    pop.addEventListener("mouseleave", () => !pinned && hide());
    document.body.appendChild(pop);
    return pop;
  }
  function show(anchor, html) {
    clearTimeout(hideT);
    const p = ensurePop();
    p.innerHTML = html;
    p.classList.add("show");
    const r = anchor.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 24);
    p.style.width = w + "px";
    let left = r.left + window.scrollX + r.width / 2 - w / 2;
    left = Math.max(12 + window.scrollX, Math.min(left, window.scrollX + window.innerWidth - w - 12));
    p.style.left = left + "px";
    const below = r.bottom + window.scrollY + 8;
    p.style.top = below + "px";
    const ph = p.offsetHeight;
    if (r.bottom + ph + 16 > window.innerHeight && r.top > ph + 16) {
      p.style.top = r.top + window.scrollY - ph - 8 + "px";
    }
  }
  function hide() { hideT = setTimeout(() => { pop && pop.classList.remove("show"); pinned = null; }, 120); }

  function bind(el, render) {
    el.tabIndex = 0;
    el.addEventListener("mouseenter", () => !pinned && show(el, render()));
    el.addEventListener("mouseleave", () => !pinned && hide());
    el.addEventListener("focus", () => show(el, render()));
    el.addEventListener("blur", () => !pinned && hide());
    el.addEventListener("click", (e) => {
      // tap on touch screens: pin the popover open; links in cites still work on second click
      if (el.tagName === "A" && pinned === el) return;
      e.preventDefault();
      if (pinned === el) { pinned = null; hide(); return; }
      pinned = el; show(el, render());
    });
  }
  document.addEventListener("click", (e) => {
    if (pinned && !pop.contains(e.target) && !pinned.contains(e.target)) { pinned = null; hide(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; pop && pop.classList.remove("show"); } });

  // ── 1. terms ───────────────────────────────────────────
  function initTerms() {
    document.querySelectorAll(".term").forEach((el) => {
      const key = findKey(el);
      const e = G[key];
      if (!e) { console.warn("[course] no glossary entry for", el.textContent); el.classList.add("term-missing"); return; }
      el.setAttribute("aria-describedby", "popover");
      bind(el, () => `
        <div class="pop-kicker">Glossary</div>
        <div class="pop-title">${e.term}</div>
        <p>${e.def}</p>
        ${e.example ? `<p class="pop-example">${e.example}</p>` : ""}
        <a class="pop-link" href="${root}reference/glossary.html#${key}" target="_blank">Open full glossary ↗</a>`);
    });
  }

  // ── 2. citations ───────────────────────────────────────
  function initCites() {
    document.querySelectorAll("sup.cite a").forEach((a) => {
      const host = (() => { try { return new URL(a.href).hostname.replace(/^www\./, ""); } catch { return ""; } })();
      a.target = "_blank";
      a.rel = "noopener";
      bind(a, () => `
        <div class="pop-kicker">Source · ${host}</div>
        <div class="pop-title">${a.dataset.src || a.textContent.replace(/[\[\]]/g, "")}</div>
        ${a.dataset.quote ? `<blockquote>${a.dataset.quote}</blockquote>` : ""}
        <a class="pop-link" href="${a.href}" target="_blank" rel="noopener">Read the source ↗</a>`);
    });
  }

  // ── 3. sidenotes ───────────────────────────────────────
  function initSidenotes() {
    document.querySelectorAll(".sidenote").forEach((n, i) => {
      const btn = document.createElement("button");
      btn.className = "sidenote-toggle";
      btn.type = "button";
      btn.textContent = n.dataset.label || "aside";
      btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", () => {
        const open = n.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(open));
      });
      n.parentNode.insertBefore(btn, n);
    });
  }

  // ── 4. progress ────────────────────────────────────────
  const KEY = "monte-course-progress";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = (p) => localStorage.setItem(KEY, JSON.stringify(p));
  window.CourseProgress = {
    get: load,
    markComplete(id) { const p = load(); p[id] = { ...(p[id] || {}), done: true, at: Date.now() }; save(p); },
    recordQuiz(id, right, total) { const p = load(); p[id] = { ...(p[id] || {}), quiz: `${right}/${total}` }; save(p); },
  };
  function initProgress() {
    const id = document.body.dataset.lesson;
    if (!id) return;
    document.querySelectorAll(".complete-btn").forEach((b) => {
      const sync = () => {
        const done = load()[id]?.done;
        b.textContent = done ? "✓ Lesson complete" : "Mark lesson complete";
        b.classList.toggle("done", !!done);
      };
      b.addEventListener("click", () => { window.CourseProgress.markComplete(id); sync(); });
      sync();
    });
  }

  // ── 5. reading bar ─────────────────────────────────────
  function initReadingBar() {
    if (!document.body.dataset.lesson) return;
    const bar = document.createElement("div");
    bar.className = "reading-bar";
    document.body.appendChild(bar);
    const upd = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 1})`;
    };
    window.addEventListener("scroll", upd, { passive: true });
    upd();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTerms(); initCites(); initSidenotes(); initProgress(); initReadingBar();
  });
})();
