/*
 * FILLS ANALYZER — read a simulation's fills.csv + summary.json like a quant.
 * Markup: <div class="widget fills-analyzer" data-run="fitted_nnls"></div>
 * Needs:  <script src="../assets/sample-quickstart-run.js"></script>  (window.SAMPLE_RUNS)
 *
 * Shows, per run:
 *   - three aligned mini-charts over the fills: fair value, position, PnL-at-fair
 *   - the PnL decomposition  PnL = closed cash + position × mark
 *     (closed_usd = realised cash flow from fills, fees included; see
 *      https://www.monte.trade/core-workflow/build-a-strategy#outputs)
 *   - a "final price moves by" slider that re-marks the open position
 *   - fill quality: maker/taker split (from the fee rate), average fill edge, fees
 */
(function () {
  const fmt$ = (v, d = 2) => (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtN = (v) => (v < 0 ? "−" : "") + Math.round(Math.abs(v)).toLocaleString();
  const signed$ = (v) => (v >= 0 ? "+" : "") + fmt$(v);

  function analyse(run) {
    const f = run.fills, t0 = f[0].timestamp;
    let cash = 0;
    const pts = f.map((r) => {
      const notional = r.price * r.quantity;
      cash += (r.side === "sell" ? notional : -notional) - r.fee_quote;
      const feeBps = (r.fee_quote / notional) * 1e4;
      return {
        t: (r.timestamp - t0) / 6e10, // minutes
        fv: r.fair_value, pos: r.position_instr_after_fill,
        pnl: cash + r.position_instr_after_fill * r.fair_value,
        taker: feeBps > 1.5, qty: r.quantity, edge: r.fill_edge_bps, fee: r.fee_quote, side: r.side,
      };
    });
    const maker = pts.filter((p) => !p.taker), taker = pts.filter((p) => p.taker);
    const sum = (a, k) => a.reduce((s, p) => s + p[k], 0);
    return {
      pts,
      makerN: maker.length, takerN: taker.length,
      makerQty: sum(maker, "qty"), takerQty: sum(taker, "qty"),
      avgEdge: sum(pts, "edge") / pts.length,
      fees: sum(pts, "fee"),
      buys: pts.filter((p) => p.side === "buy").length,
    };
  }

  function panel(pts, key, label, fmt, color, y0, h, W, zero) {
    const xs = pts.map((p) => p.t), ys = pts.map((p) => p[key]);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    const L = 8, R = W - 8, xmax = Math.max(...xs) || 1;
    const X = (t) => L + (t / xmax) * (R - L);
    const Y = (v) => y0 + h - ((v - lo) / (hi - lo)) * h;
    // step line (value holds until the next fill)
    let d = `M${X(xs[0])},${Y(ys[0])}`;
    for (let i = 1; i < pts.length; i++) d += ` H${X(xs[i])} V${Y(ys[i])}`;
    let s = `<text x="${L}" y="${y0 - 4}" class="fa-lab">${label}</text>`;
    s += `<text x="${R}" y="${y0 - 4}" class="fa-lab end" text-anchor="end">${fmt(ys[ys.length - 1])}</text>`;
    if (zero) s += `<line x1="${L}" x2="${R}" y1="${Y(0)}" y2="${Y(0)}" class="fa-zero"/><text x="${R}" y="${Y(0) - 3}" class="fa-tick" text-anchor="end">0</text>`;
    s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    pts.forEach((p, i) => { s += `<circle cx="${X(xs[i])}" cy="${Y(ys[i])}" r="2.2" fill="${color}"><title>fill ${i + 1}: ${fmt(ys[i])}</title></circle>`; });
    return s;
  }

  function init(el) {
    const runs = window.SAMPLE_RUNS;
    if (!runs) { el.textContent = "Sample data missing: include sample-quickstart-run.js."; return; }
    let name = el.dataset.run || Object.keys(runs)[0];

    el.innerHTML = `
      <h4>Results reader · your quickstart run</h4>
      <div class="fa-tabs">${Object.keys(runs).map((k) => `<button class="fa-tab ghost" data-k="${k}"><code>${k}</code></button>`).join("")}</div>
      <svg class="fa-chart" viewBox="0 0 600 270" role="img" aria-label="Fair value, position and PnL over the run"></svg>
      <p class="fa-axis"></p>
      <div class="fa-eq"></div>
      <label class="fa-slide">What if the final price were <b class="o-move"></b> different?
        <input type="range" class="p-move" min="-20" max="20" value="0"></label>
      <div class="fa-quality"></div>
      <div class="feedback show fa-note"></div>`;
    const $ = (s) => el.querySelector(s);

    function render() {
      const run = runs[name], S = run.summary, A = analyse(run);
      el.querySelectorAll(".fa-tab").forEach((b) => b.classList.toggle("on", b.dataset.k === name));

      const css = getComputedStyle(el);
      const brand = css.getPropertyValue("--brand").trim() || "#6e54ff";
      const ink = css.getPropertyValue("--ink-2").trim() || "#888";
      const posColor = S.ending_position >= 0 ? (css.getPropertyValue("--bid").trim() || "#33b266") : (css.getPropertyValue("--ask").trim() || "#cc3340");
      $(".fa-chart").innerHTML =
        panel(A.pts, "fv", "Fair value (MON price)", (v) => "$" + v.toFixed(6), ink, 16, 56, 600, false) +
        panel(A.pts, "pos", "Position after fill (MON)", fmtN, posColor, 104, 56, 600, true) +
        panel(A.pts, "pnl", "PnL if the position were valued at fair value", (v) => signed$(v), brand, 192, 62, 600, true);

      const last = A.pts[A.pts.length - 1].pnl;
      $(".fa-axis").innerHTML = `Each dot is one fill; the x-axis covers about ${Math.round(A.pts[A.pts.length - 1].t)} minutes from the first fill to the last. The last dot (${signed$(last)}) isn't the final ${signed$(S.pnl)}: the run kept going after the last fill, and the price kept moving the value of the position.`;
      const move = +$(".p-move").value / 10; // percent
      $(".o-move").textContent = (move > 0 ? "+" : move < 0 ? "−" : "") + Math.abs(move).toFixed(1) + "%";
      const mark = S.ending_mark_price * (1 + move / 100);
      const open = S.ending_position * mark;
      const pnl = S.closed_usd + open;
      const breakeven = (-S.closed_usd / S.ending_position / S.ending_mark_price - 1) * 100;
      $(".fa-eq").innerHTML = `
        <div><span>Closed cash</span><b class="${S.closed_usd < 0 ? "neg" : "pos"}">${signed$(S.closed_usd)}</b><small>money in − money out − fees (<code>closed_usd</code>)</small></div>
        <i>+</i>
        <div><span>Open position</span><b class="${open < 0 ? "neg" : "pos"}">${signed$(open)}</b><small>${fmtN(S.ending_position)} MON × $${mark.toFixed(6)}</small></div>
        <i>=</i>
        <div class="tot"><span>PnL</span><b class="${pnl < 0 ? "neg" : "pos"}">${signed$(pnl)}</b><small>${move === 0 ? "what the results table printed" : "after the price move"}</small></div>`;

      $(".fa-quality").innerHTML = `
        <div><span>Fills</span><b>${A.pts.length}</b><small>${A.buys} buys · ${A.pts.length - A.buys} sells</small></div>
        <div><span>Maker / taker</span><b>${A.makerN} / ${A.takerN}</b><small>${fmtN(A.makerQty)} / ${fmtN(A.takerQty)} MON</small></div>
        <div><span>Avg fill edge</span><b>${A.avgEdge >= 0 ? "+" : "−"}${Math.abs(A.avgEdge).toFixed(2)} bps</b><small>vs its own fair value</small></div>
        <div><span>Fees paid</span><b>${fmt$(A.fees)}</b><small>1 bps maker · 2 bps taker</small></div>`;

      const dir = S.ending_position > 0 ? "long" : "short";
      let note;
      if (move === 0) {
        note = `This run ended <b>${dir} ${fmtN(Math.abs(S.ending_position))} MON</b>. The open position is worth ${fmt$(Math.abs(open))}, about ${Math.round(Math.abs(open / pnl))}× the final PnL, so the price at the end decides the result. Drag the slider to see how much.`;
      } else if (Math.sign(pnl) !== Math.sign(S.pnl)) {
        note = `A ${Math.abs(move).toFixed(1)}% move flips the result from ${signed$(S.pnl)} to ${signed$(pnl)}. The break-even move for this run is <b>${breakeven >= 0 ? "+" : "−"}${Math.abs(breakeven).toFixed(2)}%</b>. The fills didn't change, only the price used to value what's still held.`;
      } else {
        note = `PnL is now ${signed$(pnl)}. The fills are identical; only the price used to value the ${fmtN(Math.abs(S.ending_position))} MON still held has changed. Break-even is a <b>${breakeven >= 0 ? "+" : "−"}${Math.abs(breakeven).toFixed(2)}%</b> move.`;
      }
      $(".fa-note").innerHTML = note;
    }

    el.querySelectorAll(".fa-tab").forEach((b) => b.addEventListener("click", () => { name = b.dataset.k; $(".p-move").value = 0; render(); }));
    $(".p-move").addEventListener("input", render);
    render();
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", render);
  }

  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll(".widget.fills-analyzer").forEach(init));
})();
