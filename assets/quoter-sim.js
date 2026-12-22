/*
 * QUOTER SIMULATOR — edge, inventory skew and iterations_max, step by step.
 * Markup: <div class="widget quoter-sim" data-fair="1.0000" data-qty="1000" data-tick="0.0001"></div>
 *
 * Implements the Actor formulas from https://www.monte.trade/concepts/actors/
 * with iterations_widen = iterations_max and prop_skew_entry_widen = 0
 * (the docs: "With the two equal, the Quoter skews and stops").
 *   iterations = |position| / quantity
 *   p          = min(iterations / iterations_widen, 1)
 *   entry      = +prop_skew_entry * p   (side that grows the position)
 *   exit       = -prop_skew_exit  * p   (side that shrinks it)
 *   edge_side  = baseline_edge_bps * (1 + skew_side)
 *   bid = round_down(fair * (1 - bid_edge/1e4)), ask = round_up(fair * (1 + ask_edge/1e4))
 */
(function () {
  function init(el) {
    const fair = parseFloat(el.dataset.fair || "1");
    const qty = parseFloat(el.dataset.qty || "1000");
    const tick = parseFloat(el.dataset.tick || "0.0001");
    const dp = Math.max(0, -Math.floor(Math.log10(tick)));
    let pos = 0, cash = 0;

    el.innerHTML = `
      <h4>Quoter simulator</h4>
      <p>Fair value is fixed at <b>$${fair.toFixed(dp)}</b>. Each fill is <b>${qty.toLocaleString()} MON</b> (the Quoter's <code>quantity</code>). Set the parameters, then play the market: send fills at your quotes and watch the Quoter react.</p>
      <div class="qs-params">
        <label><code>baseline_edge_bps</code> <b class="o-edge"></b><input type="range" class="p-edge" min="1" max="20" value="5"></label>
        <label><code>prop_skew_entry</code> <b class="o-en"></b><input type="range" class="p-en" min="0" max="100" step="5" value="50"></label>
        <label><code>prop_skew_exit</code> <b class="o-ex"></b><input type="range" class="p-ex" min="0" max="100" step="5" value="50"></label>
        <label><code>iterations_max</code> <b class="o-max"></b><input type="range" class="p-max" min="1" max="8" value="4"></label>
      </div>
      <div class="qs-board">
        <div class="qs-quote ask"><span>YOUR ASK</span><b class="v-ask"></b><small class="e-ask"></small></div>
        <div class="qs-fair">fair value $${fair.toFixed(dp)}</div>
        <div class="qs-quote bid"><span>YOUR BID</span><b class="v-bid"></b><small class="e-bid"></small></div>
      </div>
      <div class="qs-pos">
        <div class="qs-meter"><i class="qs-fill"></i><i class="qs-zero"></i></div>
        <div class="qs-stats"></div>
      </div>
      <div class="qs-actions">
        <button class="hit">Someone sells to you (bid fills)</button>
        <button class="lift">Someone buys from you (ask fills)</button>
        <button class="reset ghost">Reset</button>
      </div>
      <div class="feedback show qs-note"></div>`;
    const $ = (s) => el.querySelector(s);

    const params = () => ({
      edge: +$(".p-edge").value,
      en: +$(".p-en").value / 100,
      ex: +$(".p-ex").value / 100,
      max: +$(".p-max").value,
    });

    const quotes = () => {
      const P = params();
      const it = Math.abs(pos) / qty;
      const p = Math.min(it / P.max, 1);
      const entry = P.en * p, exit = -P.ex * p;
      const skewBid = pos < 0 ? exit : entry;   // long or flat: bid is entry side
      const skewAsk = pos > 0 ? exit : entry;   // short or flat: ask is entry side
      const bidEdge = P.edge * (1 + skewBid), askEdge = P.edge * (1 + skewAsk);
      const atMax = it >= P.max - 1e-9;
      const bidOn = !(pos > 0 && atMax), askOn = !(pos < 0 && atMax);
      const bid = Math.floor(fair * (1 - bidEdge / 1e4) / tick + 1e-9) * tick;
      const ask = Math.ceil(fair * (1 + askEdge / 1e4) / tick - 1e-9) * tick;
      return { P, it, p, bidEdge, askEdge, bidOn, askOn, bid, ask };
    };

    const render = (msg) => {
      const Q = quotes(), P = Q.P;
      $(".o-edge").textContent = P.edge;
      $(".o-en").textContent = P.en.toFixed(2);
      $(".o-ex").textContent = P.ex.toFixed(2);
      $(".o-max").textContent = P.max;

      $(".v-bid").textContent = Q.bidOn ? "$" + Q.bid.toFixed(dp) : "stopped";
      $(".v-ask").textContent = Q.askOn ? "$" + Q.ask.toFixed(dp) : "stopped";
      $(".e-bid").textContent = Q.bidOn ? Q.bidEdge.toFixed(2) + " bps from fair" : "at iterations_max";
      $(".e-ask").textContent = Q.askOn ? Q.askEdge.toFixed(2) + " bps from fair" : "at iterations_max";
      el.querySelector(".qs-quote.bid").classList.toggle("off", !Q.bidOn);
      el.querySelector(".qs-quote.ask").classList.toggle("off", !Q.askOn);
      $(".hit").disabled = !Q.bidOn;
      $(".lift").disabled = !Q.askOn;

      const frac = Math.max(-1, Math.min(1, pos / (P.max * qty)));
      const fill = $(".qs-fill");
      fill.style.left = (frac < 0 ? 50 + frac * 50 : 50) + "%";
      fill.style.width = Math.abs(frac) * 50 + "%";
      fill.className = "qs-fill " + (pos > 0 ? "long" : pos < 0 ? "short" : "");

      const pnl = cash + pos * fair;
      const state = pos > 0 ? "long" : pos < 0 ? "short" : "flat";
      $(".qs-stats").innerHTML = `
        <span>position <b>${pos > 0 ? "+" : ""}${pos.toLocaleString()} MON</b> (${state})</span>
        <span>iterations <b>${Q.it.toFixed(0)} / ${P.max}</b></span>
        <span>PnL at fair <b>${pnl < 0 ? "−" : ""}$${Math.abs(pnl).toFixed(2)}</b></span>`;

      const note = $(".qs-note");
      note.className = "feedback show qs-note " + (msg && msg.bad ? "bad" : "good");
      note.innerHTML = msg ? msg.html : defaultMsg(Q);
    };

    const defaultMsg = (Q) => {
      if (pos === 0) return `Flat: both sides sit ${Q.bidEdge.toFixed(2)} bps from fair. Click a button to get filled.`;
      const side = pos > 0 ? "long" : "short";
      const stop = (pos > 0 && !Q.bidOn) || (pos < 0 && !Q.askOn);
      if (stop) return `You're ${side} ${Q.it.toFixed(0)} iterations, which is <code>iterations_max</code>. The side that would grow the position has <b>stopped</b>. Only the exit side keeps quoting.`;
      return `You're ${side}. The ${pos > 0 ? "bid" : "ask"} (entry side) widened to ${(pos > 0 ? Q.bidEdge : Q.askEdge).toFixed(2)} bps, and the ${pos > 0 ? "ask" : "bid"} (exit side) tightened to ${(pos > 0 ? Q.askEdge : Q.bidEdge).toFixed(2)} bps. The Quoter is leaning back toward flat.`;
    };

    $(".hit").addEventListener("click", () => {
      const Q = quotes();
      if (!Q.bidOn) return;
      pos += qty; cash -= Q.bid * qty;
      render();
    });
    $(".lift").addEventListener("click", () => {
      const Q = quotes();
      if (!Q.askOn) return;
      pos -= qty; cash += Q.ask * qty;
      render();
    });
    $(".reset").addEventListener("click", () => { pos = 0; cash = 0; render(); });
    el.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => render()));
    render();
  }
  document.addEventListener("DOMContentLoaded", () =>
    document.querySelectorAll(".widget.quoter-sim").forEach(init));
})();
