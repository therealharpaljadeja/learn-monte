/*
 * Reusable components for the monte course.
 *
 * QUIZ — one question at a time inside a card. Markup:
 *   <div class="quiz" data-title="Quick check">
 *     <div class="q" data-explain="Why the answer is right">
 *       <p class="prompt">Question?</p>
 *       <button class="opt">wrong</button>
 *       <button class="opt" data-correct>right</button>
 *     </div>
 *     …more .q
 *   </div>
 *
 * NUMERIC EXERCISE — markup:
 *   <div class="widget numeric" data-answer="20" data-tolerance="0.5"
 *        data-explain="Shown on success" data-hint="Shown on miss">
 *     <p>Prompt</p><input type="number"> <button>Check</button>
 *   </div>
 */
(function () {
  const LETTERS = "ABCDEFG";

  function initQuiz(quiz) {
    const qs = [...quiz.querySelectorAll(".q")];
    quiz.querySelectorAll(".score").forEach((s) => s.remove());
    const n = qs.length;
    let current = 0, right = 0;
    const results = [];

    // header: kicker, counter, progress dots
    const head = document.createElement("div");
    head.className = "quiz-head";
    head.innerHTML = `
      <span class="quiz-kicker">${quiz.dataset.title || "Quick check"}</span>
      <span class="quiz-count"></span>
      <span class="quiz-dots">${qs.map(() => "<i></i>").join("")}</span>`;
    quiz.prepend(head);
    const dots = [...head.querySelectorAll(".quiz-dots i")];

    // footer: next / finish
    const foot = document.createElement("div");
    foot.className = "quiz-foot";
    const next = document.createElement("button");
    next.className = "quiz-next";
    next.type = "button";
    foot.appendChild(next);
    quiz.appendChild(foot);

    // summary panel
    const summary = document.createElement("div");
    summary.className = "quiz-summary";
    quiz.insertBefore(summary, foot);

    qs.forEach((q, qi) => {
      const fb = document.createElement("div");
      fb.className = "feedback";
      q.appendChild(fb);
      [...q.querySelectorAll(".opt")].forEach((btn, i) => {
        btn.type = "button";
        btn.insertAdjacentHTML("afterbegin", `<span class="letter">${LETTERS[i]}</span>`);
        btn.addEventListener("click", () => {
          if (q.dataset.done) return;
          q.dataset.done = "1";
          const ok = btn.hasAttribute("data-correct");
          results[qi] = ok;
          if (ok) right++;
          btn.classList.add(ok ? "correct" : "wrong");
          q.querySelector(".opt[data-correct]").classList.add("correct");
          q.querySelectorAll(".opt").forEach((o) => (o.disabled = true));
          dots[qi].className = ok ? "ok" : "no";
          fb.className = "feedback show " + (ok ? "good" : "bad");
          fb.innerHTML = `<b>${ok ? "Correct." : "Not quite."}</b> ${q.dataset.explain || ""}`;
          next.textContent = qi < n - 1 ? "Next question →" : "See results";
          next.hidden = false;
          next.focus();
        });
      });
    });

    function show(i) {
      current = i;
      qs.forEach((q, j) => (q.hidden = j !== i));
      dots.forEach((d, j) => d.classList.toggle("cur", j === i));
      head.querySelector(".quiz-count").textContent = `Question ${i + 1} of ${n}`;
      summary.hidden = true;
      next.hidden = true;
    }

    function finish() {
      qs.forEach((q) => (q.hidden = true));
      head.querySelector(".quiz-count").textContent = "Done";
      dots.forEach((d) => d.classList.remove("cur"));
      const perfect = right === n;
      summary.hidden = false;
      summary.innerHTML = `
        <div class="quiz-score">${right}<span>/${n}</span></div>
        <p>${perfect ? "Solid. Come back in a few days and try again without re-reading; that's what makes it stick."
                     : "Re-read the sections behind the ones you missed, then retry. Retrieval, not re-reading, builds memory."}</p>`;
      next.textContent = "Retry quiz";
      next.hidden = false;
      next.dataset.mode = "retry";
      if (window.CourseProgress && document.body.dataset.lesson) {
        window.CourseProgress.recordQuiz(document.body.dataset.lesson, right, n);
      }
    }

    function reset() {
      right = 0;
      qs.forEach((q) => {
        delete q.dataset.done;
        q.querySelectorAll(".opt").forEach((o) => { o.disabled = false; o.classList.remove("correct", "wrong"); });
        q.querySelector(".feedback").className = "feedback";
      });
      dots.forEach((d) => (d.className = ""));
      delete next.dataset.mode;
      show(0);
    }

    next.addEventListener("click", () => {
      if (next.dataset.mode === "retry") return reset();
      if (current < n - 1) show(current + 1); else finish();
    });

    show(0);
  }

  function initNumeric(w) {
    const input = w.querySelector("input");
    const btn = w.querySelector("button");
    const fb = document.createElement("div");
    fb.className = "feedback";
    w.appendChild(fb);
    const check = () => {
      const v = parseFloat(input.value);
      const ans = parseFloat(w.dataset.answer);
      const tol = parseFloat(w.dataset.tolerance || "0");
      const ok = !isNaN(v) && Math.abs(v - ans) <= tol;
      fb.className = "feedback show " + (ok ? "good" : "bad");
      fb.textContent = ok ? "Correct. " + (w.dataset.explain || "") : (w.dataset.hint || "Try again.");
    };
    btn.addEventListener("click", check);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".quiz").forEach(initQuiz);
    document.querySelectorAll(".widget.numeric").forEach(initNumeric);
  });
})();
