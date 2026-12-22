/*
 * TERMINAL STEPS — copy buttons for commands, plus a "did it work?" check.
 *
 * Command block (adds a Copy button):
 *   <div class="cmd"><pre>python3 examples/local_quickstart.py</pre></div>
 *   Lines starting with "# " are shown as comments and are not copied.
 *
 * Expected output (collapsible, never copied):
 *   <details class="expect"><summary>Expected output</summary><pre>...</pre></details>
 *
 * Self-check (ticks are saved per lesson in localStorage):
 *   <label class="did"><input type="checkbox" data-key="clone"> I see ...</label>
 */
(function () {
  const store = "monte-course-checks";
  const load = () => { try { return JSON.parse(localStorage.getItem(store)) || {}; } catch { return {}; } };
  const save = (d) => localStorage.setItem(store, JSON.stringify(d));

  function initCmd(el) {
    const pre = el.querySelector("pre");
    const raw = pre.textContent.replace(/^\n+|\s+$/g, "");
    const lines = raw.split("\n");
    pre.innerHTML = lines.map((l) => l.startsWith("# ")
      ? `<span class="c">${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`
      : `<span class="l">${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join("\n");
    const text = lines.filter((l) => !l.startsWith("# ") && l.trim()).join("\n");
    const btn = document.createElement("button");
    btn.className = "copy";
    btn.type = "button";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); btn.textContent = "Copied ✓"; }
      catch { btn.textContent = "Select & copy manually"; }
      setTimeout(() => (btn.textContent = "Copy"), 1600);
    });
    el.appendChild(btn);
  }

  function initDid(label) {
    const box = label.querySelector("input");
    const lesson = document.body.dataset.lesson || "x";
    const key = lesson + ":" + box.dataset.key;
    const d = load();
    box.checked = !!d[key];
    label.classList.toggle("on", box.checked);
    box.addEventListener("change", () => {
      const d2 = load(); d2[key] = box.checked; save(d2);
      label.classList.toggle("on", box.checked);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".cmd").forEach(initCmd);
    document.querySelectorAll("label.did").forEach(initDid);
  });
})();
