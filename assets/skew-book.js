/*
 * SKEW BOOK — a stepper whose steps move your quotes on a live-looking order book.
 *
 * Markup: wrap an ordinary .stepper; each <li> describes one book state.
 *   <div class="widget skew-book" data-fair="1" data-edge="5" data-entry="0.5"
 *        data-exit="0.5" data-max="4" data-qty="1000">
 *     <ol class="stepper">
 *       <li data-pos="0" data-skew="none">…</li>              flat
 *       <li data-pos="2" data-skew="entry">…</li>             only entry skew applied
 *       <li data-pos="2" data-skew="both">…</li>              entry + exit skew
 *       <li data-sweep="0,3" data-skew="both">…</li>          animate position 0 → 3
 *     </ol>
 *   </div>
 *
 * Long positions only (bid = entry side, ask = exit side). Formula from
 * https://www.monte.trade/concepts/actors/ with iterations_widen = iterations_max:
 *   p = min(pos / max, 1); bid edge = edge × (1 + entry × p); ask edge = edge × (1 − exit × p)
 *   pos ≥ max → no bid.
 */
(function () {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function init(root) {
    const fair = +(root.dataset.fair || 1), edge = +(root.dataset.edge || 5);
    const en = +(root.dataset.entry || 0.5), ex = +(root.dataset.exit || 0.5);
    const max = +(root.dataset.max || 4), qty = +(root.dataset.qty || 1000);
    const ol = root.querySelector("ol.stepper");
    const steps = [...ol.children];
    const R = Math.ceil(edge * (1 + en) + 1.5); // half-range of the ladder, in bps

    root.innerHTML = "";
    const book = document.createElement("div");
    book.className = "sb-book";
    let rows = "";
    for (let k = R; k >= 1; k--) rows += row("ask", k);
    for (let k = 1; k <= R; k++) rows += row("bid", k);
    function row(side, k) {
      const y = Y(side === "ask" ? k : -k);
      const depth = 25 + ((k * 37 + (side === "ask" ? 11 : 3)) % 60); // fixed, book-like
      const px = (fair * (1 + (side === "ask" ? k : -k) / 1e4)).toFixed(4);
      return `<div class="sb-row ${side}" style="top:${y}%"><span>${px}</span><i style="width:${depth}%"></i></div>`;
    }
    book.innerHTML = `
      <div class="sb-ladder">
        ${rows}
        <div class="sb-fair" style="top:50%"><span>fair value $${fair.toFixed(4)}</span></div>
        <div class="sb-gap ask"></div><div class="sb-gap bid"></div>
        <div class="sb-q ask"><b>YOUR ASK</b><span class="px"></span><em class="bp"></em></div>
        <div class="sb-q bid"><b>YOUR BID</b><span class="px"></span><em class="bp"></em></div>
      </div>
      <div class="sb-pos"><span class="lab"></span><span class="blocks">${"<i></i>".repeat(max)}</span></div>
      <div class="sb-nav">
        <button class="ghost prev">← Prev</button>
        <span class="count"></span>
        <button class="next">Next →</button>
      </div>`;
    const stepsCol = document.createElement("div");
    stepsCol.className = "sb-steps";
    stepsCol.appendChild(ol);
    root.append(stepsCol, book);

    const $ = (s) => book.querySelector(s);
    function Y(bps) { return 50 - (bps / R) * 43; } // % from top; asks above, bids below

    function draw(pos, skew) {
      const p = Math.min(pos / max, 1);
      const bidEdge = edge * (1 + (skew !== "none" ? en * p : 0));
      const askEdge = edge * (1 - (skew === "both" ? ex * p : 0));
      const bidOff = pos >= max;
      const set = (side, e, off) => {
        const q = $(".sb-q." + side), g = $(".sb-gap." + side);
        const y = Y(side === "ask" ? e : -e);
        q.style.top = y + "%";
        q.classList.toggle("off", off);
        q.querySelector(".px").textContent = off ? "none" : "$" + (fair * (1 + (side === "ask" ? e : -e) / 1e4)).toFixed(6);
        q.querySelector(".bp").textContent = off ? "entry stopped" : e.toFixed(2) + " bps";
        g.style.top = Math.min(y, 50) + "%";
        g.style.height = Math.abs(50 - y) + "%";
        g.classList.toggle("off", off);
      };
      set("ask", askEdge, false);
      set("bid", bidEdge, bidOff);
      const held = pos * qty;
      $(".sb-pos .lab").innerHTML = pos === 0
        ? `Position: <b>flat</b>`
        : `Position: <b>long ${held.toLocaleString()} MON</b> · ${pos} of ${max} orders`;
      book.querySelectorAll(".sb-pos .blocks i").forEach((b, i) => b.classList.toggle("on", i < pos));
    }

    let cur = 0, timer = null;
    function go(i) {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      clearInterval(timer);
      steps.forEach((li, j) => { li.classList.toggle("on", j === cur); li.classList.toggle("past", j < cur); });
      $(".count").textContent = `Step ${cur + 1} of ${steps.length}`;
      $(".prev").disabled = cur === 0;
      $(".next").disabled = cur === steps.length - 1;
      const li = steps[cur], skew = li.dataset.skew || "both";
      if (li.dataset.sweep && !reduced) {
        const [a, b] = li.dataset.sweep.split(",").map(Number);
        let pos = a;
        draw(pos, skew);
        timer = setInterval(() => { pos++; draw(pos, skew); if (pos >= b) clearInterval(timer); }, 900);
      } else {
        draw(li.dataset.sweep ? +li.dataset.sweep.split(",")[1] : +(li.dataset.pos || 0), skew);
      }
    }

    steps.forEach((li, j) => {
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.addEventListener("click", (e) => { if (!e.target.closest("a, .term")) go(j); });
      li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(j); } });
    });
    $(".prev").addEventListener("click", () => go(cur - 1));
    $(".next").addEventListener("click", () => go(cur + 1));
    go(0);
  }

  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll(".widget.skew-book").forEach(init));
})();
