/*
 * SIGNAL LAB — two interactive views of monte's Signal concepts.
 *
 * 1) One book, three ways to read it (Midpoint / Microprice / PriceForSize):
 *    <div class="widget signal-lab" data-mode="book"></div>
 *
 * 2) A tiny signal graph: two venue midpoints -> LinearCombination -> Quoter,
 *    with a "feed down" toggle that shows validity propagating:
 *    <div class="widget signal-lab" data-mode="graph"></div>
 *
 * Formulas follow monte's docs:
 *   https://www.monte.trade/signals/microprice
 *   https://www.monte.trade/signals/price-for-size
 *   https://www.monte.trade/signals/linear-combination
 */
(function () {
  const f5 = (x) => "$" + x.toFixed(5);
  const n = (x) => Math.round(x).toLocaleString();

  /* ---------- mode: book ---------- */
  function initBook(el) {
    const asks = [[1.001, 1000], [1.002, 2500], [1.003, 4000]]; // [price, qty], best first
    const bids = [[0.999, 1500], [0.998, 3000], [0.997, 5000]];
    el.innerHTML = `
      <h4>One book, three readings</h4>
      <p>Drag the sizes at the top of the book and watch how each Signal reacts.</p>
      <label>Size at best <b style="color:var(--bid)">bid</b>: <b class="b-out"></b> MON</label>
      <input type="range" class="bq" min="10" max="10000" step="10" value="1500">
      <label>Size at best <b style="color:var(--ask)">ask</b>: <b class="a-out"></b> MON</label>
      <input type="range" class="aq" min="10" max="10000" step="10" value="1000">
      <label>PriceForSize target: <b class="t-out"></b> MON</label>
      <input type="range" class="tq" min="500" max="15000" step="500" value="5000">
      <div class="lab-grid">
        <div class="book"></div>
        <div class="sig-list"></div>
      </div>
      <div class="feedback show lab-note"></div>`;
    const $ = (s) => el.querySelector(s);

    // average price to fill `qty` walking `levels`; null if not enough depth
    const walk = (levels, qty) => {
      let left = qty, cost = 0;
      for (const [p, q] of levels) {
        const take = Math.min(left, q);
        cost += take * p; left -= take;
        if (left <= 1e-9) return cost / qty;
      }
      return null;
    };

    const update = () => {
      const bq = +$(".bq").value, aq = +$(".aq").value, tq = +$(".tq").value;
      bids[0][1] = bq; asks[0][1] = aq;
      $(".b-out").textContent = n(bq); $(".a-out").textContent = n(aq); $(".t-out").textContent = n(tq);

      const bb = bids[0][0], ba = asks[0][0];
      const mid = (bb + ba) / 2;
      const micro = (bb * aq + ba * bq) / (bq + aq);
      const pBid = walk(bids, tq), pAsk = walk(asks, tq);
      const pfsValid = pBid !== null && pAsk !== null;
      const pfs = pfsValid ? (pBid + pAsk) / 2 : null;

      const maxQ = Math.max(...asks.map((r) => r[1]), ...bids.map((r) => r[1]));
      const bar = (q, side) => `<i class="depth ${side}" style="width:${(q / maxQ) * 100}%"></i>`;
      $(".book").innerHTML =
        asks.slice().reverse().map(([p, q], i) =>
          `<div class="row ask">${bar(q, "ask")}<span>${i === 2 ? "<b>best ask</b>" : "ask"}</span><span>${p.toFixed(3)} × ${n(q)}</span></div>`).join("") +
        `<div class="mid">midpoint ${f5(mid)}</div>` +
        bids.map(([p, q], i) =>
          `<div class="row bid">${bar(q, "bid")}<span>${i === 0 ? "<b>best bid</b>" : "bid"}</span><span>${p.toFixed(3)} × ${n(q)}</span></div>`).join("");

      const row = (name, val, valid, sub) => `
        <div class="sig ${valid ? "" : "invalid"}">
          <div class="sig-name">${name}<small>${sub}</small></div>
          <div class="sig-val">${valid ? f5(val) : "invalid"}</div>
        </div>`;
      $(".sig-list").innerHTML =
        row("Midpoint", mid, true, "halfway between best bid and best ask") +
        row("Microprice", micro, true, "leans toward the thinner side") +
        row(`PriceForSize(${n(tq)})`, pfs, pfsValid, pfsValid ? `buy-side avg ${f5(pAsk)} · sell-side avg ${f5(pBid)}` : "not enough displayed depth for this size");

      const note = $(".lab-note");
      const lean = micro - mid;
      if (!pfsValid) {
        note.className = "feedback show bad lab-note";
        note.innerHTML = `<b>PriceForSize went invalid.</b> The book doesn't hold ${n(tq)} MON on one side, so there is no honest answer to "what would this size cost?". monte flags the value <i>invalid</i> instead of guessing. Anything built on top of it goes invalid too.`;
      } else if (Math.abs(lean) < 0.00005) {
        note.className = "feedback show good lab-note";
        note.innerHTML = `Top of book is roughly balanced, so Microprice ≈ Midpoint. Now make one side much thinner than the other.`;
      } else {
        note.className = "feedback show good lab-note";
        note.innerHTML = `Microprice sits <b>${(Math.abs(lean) / mid * 1e4).toFixed(1)} bps ${lean > 0 ? "above" : "below"}</b> the midpoint. The ${lean > 0 ? "ask" : "bid"} is thinner, so it's more likely to be eaten next, and the next price is more likely ${lean > 0 ? "up" : "down"}.`;
      }
    };
    el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
    update();
  }

  /* ---------- mode: graph ---------- */
  function initGraph(el) {
    const base = 1.0;
    el.innerHTML = `
      <h4>A tiny signal graph</h4>
      <p>Two venue prices feed one fair value, which drives a Quoter on Kuru. Change an input and watch what recomputes.</p>
      <label>Coinbase moves by <b class="cb-out"></b> bps</label>
      <input type="range" class="cb" min="-30" max="30" value="0">
      <label>Binance perp moves by <b class="bn-out"></b> bps</label>
      <input type="range" class="bn" min="-30" max="30" value="0">
      <label>Weight on Coinbase: <b class="w-out"></b> (Binance gets the rest)</label>
      <input type="range" class="w" min="0" max="100" value="60">
      <label style="margin-top:.8rem"><input type="checkbox" class="down"> Binance feed disconnects (its book goes empty)</label>
      <div class="graph"></div>
      <div class="feedback show graph-note"></div>`;
    const $ = (s) => el.querySelector(s);
    let prev = {};

    const update = () => {
      const cbm = +$(".cb").value, bnm = +$(".bn").value, w = +$(".w").value / 100, down = $(".down").checked;
      $(".cb-out").textContent = (cbm > 0 ? "+" : "") + cbm;
      $(".bn-out").textContent = (bnm > 0 ? "+" : "") + bnm;
      $(".w-out").textContent = w.toFixed(2);

      const s0 = { v: base * (1 + cbm / 1e4), ok: true };
      const s1 = { v: base * (1 + bnm / 1e4), ok: !down };
      const fv = { v: w * s0.v + (1 - w) * s1.v, ok: s0.ok && s1.ok };
      const edge = 5;
      const q = fv.ok
        ? { bid: Math.floor(fv.v * (1 - edge / 1e4) * 1e4) / 1e4, ask: Math.ceil(fv.v * (1 + edge / 1e4) * 1e4) / 1e4 }
        : null;

      const cur = { s0: s0.ok ? s0.v.toFixed(5) : "x", s1: s1.ok ? s1.v.toFixed(5) : "x", fv: fv.ok ? fv.v.toFixed(5) : "x", q: q ? q.bid + "/" + q.ask : "x" };
      const changed = (k) => prev[k] !== undefined && prev[k] !== cur[k] ? " changed" : "";
      const node = (k, label, type, val, ok) => `
        <div class="gnode${ok ? "" : " invalid"}${changed(k)}">
          <span class="gtype">${type}</span>
          <span class="glabel">${label}</span>
          <span class="gval">${ok ? val : "invalid"}</span>
        </div>`;

      $(".graph").innerHTML = `
        <div class="glayer">
          ${node("s0", "COINBASE.MONUSD", "Midpoint", f5(s0.v), s0.ok)}
          ${node("s1", "BINANCE.MONUSDTP", "Midpoint", f5(s1.v), s1.ok)}
        </div>
        <div class="garrow">↓ weights [${w.toFixed(2)}, ${(1 - w).toFixed(2)}]</div>
        <div class="glayer">${node("fv", "fair value", "LinearCombination", f5(fv.v), fv.ok)}</div>
        <div class="garrow">↓ ± 5 bps edge</div>
        <div class="glayer">
          <div class="gnode actor${q ? "" : " invalid"}${changed("q")}">
            <span class="gtype">Quoter · KURU2.MONUSDC</span>
            ${q ? `<span class="gquote"><b style="color:var(--bid)">bid ${q.bid.toFixed(4)}</b> &nbsp; <b style="color:var(--ask)">ask ${q.ask.toFixed(4)}</b></span>`
                : `<span class="gquote"><b>no orders</b>: resting quotes cancelled</span>`}
          </div>
        </div>`;
      prev = cur;

      const note = $(".graph-note");
      if (down) {
        note.className = "feedback show bad graph-note";
        note.innerHTML = `<b>Validity flows downstream.</b> One input went invalid, so the LinearCombination is invalid, so the Quoter stops quoting. That's the safe default: <i>no fair value, no orders</i>, rather than quoting off a half-blind number.`;
      } else {
        note.className = "feedback show good graph-note";
        note.innerHTML = `Highlighted boxes are the ones that recomputed on your last change, like cells in a spreadsheet. The Quoter on Kuru re-centres on fair value <i>before</i> the move shows up on Kuru itself.`;
      }
    };
    el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
    update();
  }

  document.addEventListener("DOMContentLoaded", () =>
    document.querySelectorAll(".widget.signal-lab").forEach((el) =>
      (el.dataset.mode === "graph" ? initGraph : initBook)(el)));
})();
