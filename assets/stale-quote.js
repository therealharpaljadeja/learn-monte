/*
 * STALE QUOTE SIMULATOR — shows edge vs. adverse selection.
 * Markup: <div class="widget stale-quote" data-fair="1.0000" data-qty="10000"></div>
 * Optional: data-show-reprice="1" adds the "fair-value signal" toggle.
 */
(function () {
  const fmt = (x) => x.toFixed(4);
  const usd = (x) => (x < 0 ? "−$" : "$") + Math.abs(x).toFixed(2);

  function init(el) {
    const fair0 = parseFloat(el.dataset.fair || "1");
    const qty = parseFloat(el.dataset.qty || "10000");
    const showReprice = el.dataset.showReprice === "1";
    el.innerHTML = `
      <h4>Stale-quote simulator</h4>
      <p>You quote <b>${qty.toLocaleString()} MON</b> on each side around a fair value of <b>$${fmt(fair0)}</b>.</p>
      <label>Your edge: <b class="e-out"></b> bps per side</label>
      <input type="range" class="edge" min="1" max="30" value="5">
      <label>Meanwhile, Binance and Coinbase move by <b class="m-out"></b> bps</label>
      <input type="range" class="move" min="-40" max="40" value="0">
      ${showReprice ? `<label style="display:block;margin:.6rem 0"><input type="checkbox" class="reprice"> I have a <b>fair-value signal</b> that sees the other venues and reprices my quotes in time</label>` : ""}
      <div class="book"></div>
      <div class="feedback show"></div>`;
    const $ = (s) => el.querySelector(s);
    const update = () => {
      const edge = +$(".edge").value, move = +$(".move").value;
      const reprice = showReprice && $(".reprice").checked;
      $(".e-out").textContent = edge;
      $(".m-out").textContent = (move > 0 ? "+" : "") + move;
      const newFair = fair0 * (1 + move / 1e4);
      const center = reprice ? newFair : fair0;
      const bid = center * (1 - edge / 1e4), ask = center * (1 + edge / 1e4);
      $(".book").innerHTML = `
        <div class="row ask mine"><span>YOUR ASK</span><span>${fmt(ask)}</span></div>
        <div class="mid">true price now: ${fmt(newFair)}</div>
        <div class="row bid mine"><span>YOUR BID</span><span>${fmt(bid)}</span></div>`;
      const fb = $(".feedback");
      if (newFair > ask) {
        const loss = (newFair - ask) * qty;
        fb.className = "feedback show bad";
        fb.innerHTML = `<b>Picked off.</b> Your ask ($${fmt(ask)}) is now below the true price. An informed trader buys all ${qty.toLocaleString()} MON from you and is instantly up. You lost <b>${usd(-loss)}</b>. This is <i>adverse selection</i>.`;
      } else if (newFair < bid) {
        const loss = (bid - newFair) * qty;
        fb.className = "feedback show bad";
        fb.innerHTML = `<b>Picked off.</b> Your bid ($${fmt(bid)}) is now above the true price. An informed trader sells to you and is instantly up. You lost <b>${usd(-loss)}</b>. This is <i>adverse selection</i>.`;
      } else {
        const gain = (ask - bid) * qty;
        fb.className = "feedback show good";
        fb.innerHTML = `<b>Safe.</b> Your quotes still bracket the true price. If one trader buys from you and another sells to you, you end flat and earn the round trip: <b>${usd(gain)}</b> before fees.` +
          (edge >= 20 ? " But quotes this wide rarely get filled at all, because others quote tighter." : "");
      }
    };
    el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
    update();
  }
  document.addEventListener("DOMContentLoaded", () =>
    document.querySelectorAll(".widget.stale-quote").forEach(init));
})();
