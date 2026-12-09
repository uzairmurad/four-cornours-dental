/* Four Corners Dental — shared site script (loaded on every page) */

// ---------- Office hours (0 = Sunday); minutes from midnight, null = closed ----------
const HOURS = {
  0: null,
  1: [8 * 60, 17 * 60],
  2: [8 * 60, 17 * 60],
  3: [8 * 60, 17 * 60],
  4: [8 * 60, 17 * 60],
  5: [8 * 60, 17 * 60],
  6: [8 * 60, 16 * 60],
};
const SLOT_MINUTES = 30;
const BOOK_AHEAD_DAYS = 90;
const MIN_NOTICE_MINUTES = 60;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const fmtTime = (mins) => {
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const longDate = (d) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

const today = startOfDay(new Date());
const maxDate = new Date(today); maxDate.setDate(maxDate.getDate() + BOOK_AHEAD_DAYS);

const slotsFor = (date) => {
  const h = HOURS[date.getDay()];
  if (!h) return [];
  const now = new Date();
  const isToday = toISO(date) === toISO(now);
  const cutoff = now.getHours() * 60 + now.getMinutes() + MIN_NOTICE_MINUTES;
  const out = [];
  for (let m = h[0]; m <= h[1] - SLOT_MINUTES; m += SLOT_MINUTES) out.push({ m, disabled: isToday && m < cutoff });
  return out;
};
const openDays = (() => {
  const days = [];
  for (let d = new Date(today); d <= maxDate; d.setDate(d.getDate() + 1)) {
    const day = new Date(d);
    if (slotsFor(day).some((s) => !s.disabled)) days.push(day);
  }
  return days;
})();

const dayChip = (d, selected) => `
  <span class="text-[11px] font-semibold uppercase tracking-wider opacity-70">${d.toLocaleDateString("en-US", { weekday: "short" })}</span>
  <span class="font-display text-2xl leading-none">${d.getDate()}</span>
  <span class="text-[11px] opacity-70">${d.toLocaleDateString("en-US", { month: "short" })}</span>`;

// ---------- Header, progress bar, back-to-top ----------
const header = $("#header"), progress = $("#progress"), toTop = $("#toTop");
const onScroll = () => {
  const y = window.scrollY;
  header?.classList.toggle("scrolled", y > 30);
  const max = document.documentElement.scrollHeight - innerHeight;
  if (progress) progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  if (toTop) {
    const show = y > 700;
    toTop.classList.toggle("opacity-0", !show);
    toTop.classList.toggle("translate-y-20", !show);
    toTop.classList.toggle("pointer-events-none", !show);
  }
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();

const menuBtn = $("#menuBtn"), mobileMenu = $("#mobileMenu");
menuBtn?.addEventListener("click", () => {
  const open = mobileMenu.classList.toggle("hidden") === false;
  menuBtn.setAttribute("aria-expanded", open);
});

$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

// ---------- Headline word-by-word reveal ----------
$$("[data-split]").forEach((el) => {
  let i = 0;
  const wrap = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(" ");
          const w = document.createElement("span");
          w.className = "word";
          const inner = document.createElement("span");
          inner.style.setProperty("--d", `${0.15 + i++ * 0.07}s`);
          inner.textContent = part;
          w.append(inner);
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) wrap(child);
    });
  };
  wrap(el);
});
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("loaded")));

// ---------- Scroll reveal + count-up ----------
const countUp = (el) => {
  const target = +el.dataset.count, dur = 1400, t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const show = (el) => {
  if (el.classList.contains("in")) return;
  el.classList.add("in");
  if (el.dataset.count) countUp(el);
  $$("[data-count]", el).forEach(countUp);
};
const revealables = [
  ...$$(".reveal, .reveal-img"),
  ...$$("[data-count]").filter((el) => !el.closest(".reveal, .reveal-img")),
];
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      show(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  revealables.forEach((el) => io.observe(el));
  // Fail-safe: anything on screen shortly after load is revealed even if the observer missed it
  addEventListener("load", () => setTimeout(() => revealables.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) show(el);
  }), 1200));
} else {
  revealables.forEach(show);
}

// ---------- Marquees: duplicate content for a seamless loop ----------
$$("[data-marquee]").forEach((track) => {
  const clone = track.firstElementChild.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  track.append(clone);
});

// ---------- Today's hours ----------
(() => {
  const h = HOURS[new Date().getDay()];
  const hoursEl = $("#todayHours"), labelEl = $("#todayLabel");
  if (hoursEl) hoursEl.textContent = h ? `${fmtTime(h[0])} – ${fmtTime(h[1])}` : "Emergencies only";
  if (labelEl && !h) labelEl.textContent = "Closed today";
  highlightDay(new Date().getDay(), "today");
})();
function highlightDay(dow, mode = "selected") {
  $$("[data-hours-list] li").forEach((li) => {
    const match = +li.dataset.day === dow;
    if (mode === "today") li.classList.toggle("bg-cream", match);
    else { li.classList.toggle("bg-teal-wash", match); li.classList.toggle("font-semibold", match); }
  });
}

// ---------- Home: quick day picker → appointment page ----------
const quickDays = $("#quickDays");
if (quickDays) {
  openDays.slice(0, 7).forEach((d, i) => {
    const a = document.createElement("a");
    a.href = `appointment.html?date=${toISO(d)}`;
    a.className = "chip flex flex-col items-center gap-0.5 py-3" + (i >= 4 ? " hidden sm:flex" : "");
    a.innerHTML = dayChip(d);
    quickDays.append(a);
  });
}

// ---------- Appointment booking (day, date & time) ----------
const form = $("#apptForm");
if (form) {
  const dateInput = $("#apptDate"), dayStrip = $("#dayStrip"), slotsEl = $("#timeSlots");
  const summary = $("#apptSummary"), summaryText = $("#summaryText"), errEl = $("#formError");
  const PER_PAGE = 7;
  const state = { date: null, time: null, page: 0 };
  dateInput.min = toISO(today);
  dateInput.max = toISO(maxDate);

  const emptySlots = (msg) => `<p class="col-span-full rounded-2xl border border-dashed border-line bg-cream p-5 text-center text-sm text-muted">${msg}</p>`;

  const setStep = () => {
    const step = !state.date ? 1 : state.time == null ? 2 : 3;
    $$("#steps .step").forEach((li) => {
      const active = +li.dataset.step <= step;
      li.classList.toggle("bg-teal", active);
      li.classList.toggle("text-white", active);
      li.classList.toggle("bg-cream", !active);
      li.classList.toggle("text-muted", !active);
    });
  };

  const renderDays = () => {
    const start = state.page * PER_PAGE;
    const days = openDays.slice(start, start + PER_PAGE);
    dayStrip.innerHTML = "";
    days.forEach((d, i) => {
      const iso = toISO(d);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip flex flex-col items-center gap-0.5 py-3" + (i >= 4 ? " hidden sm:flex" : "");
      b.setAttribute("aria-pressed", state.date === iso);
      b.setAttribute("aria-label", longDate(d));
      b.innerHTML = dayChip(d);
      b.addEventListener("click", () => selectDate(iso));
      dayStrip.append(b);
    });
    const first = days[0], last = days[days.length - 1];
    $("#monthLabel").textContent = first && last
      ? [...new Set([first, last].map((d) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" })))].join(" – ")
      : "";
    const atStart = state.page === 0, atEnd = start + PER_PAGE >= openDays.length;
    $("#dayPrev").disabled = atStart; $("#dayPrev").classList.toggle("opacity-30", atStart);
    $("#dayNext").disabled = atEnd; $("#dayNext").classList.toggle("opacity-30", atEnd);
  };
  $("#dayPrev").addEventListener("click", () => { state.page = Math.max(0, state.page - 1); renderDays(); });
  $("#dayNext").addEventListener("click", () => { state.page++; renderDays(); });

  const renderSlots = () => {
    slotsEl.innerHTML = "";
    if (!state.date) { slotsEl.innerHTML = emptySlots("Select a day above to see available times."); return; }
    const d = fromISO(state.date);
    const slots = slotsFor(d);
    if (!slots.some((s) => !s.disabled)) {
      slotsEl.innerHTML = d.getDay() === 0
        ? `<p class="col-span-full rounded-2xl border border-dashed border-tan/50 bg-sand p-5 text-center text-sm">We're closed on Sundays for regular appointments. For an emergency, call <a class="font-semibold text-teal" href="tel:19076879366">907-687-9366</a>.</p>`
        : emptySlots("No times left on this day. Please choose another date.");
      return;
    }
    [["Morning", (m) => m < 12 * 60], ["Afternoon", (m) => m >= 12 * 60]].forEach(([label, test]) => {
      const g = slots.filter((s) => test(s.m));
      if (!g.length) return;
      const h = document.createElement("p");
      h.className = "col-span-full mt-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted first:mt-0";
      h.textContent = label;
      slotsEl.append(h);
      g.forEach(({ m, disabled }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = fmtTime(m);
        b.disabled = disabled;
        b.setAttribute("aria-pressed", state.time === m);
        b.addEventListener("click", () => { state.time = m; renderSlots(); renderSummary(); });
        slotsEl.append(b);
      });
    });
  };

  const renderSummary = () => {
    setStep();
    if (!state.date) { summary.classList.replace("flex", "hidden"); highlightDay(-1); return; }
    const d = fromISO(state.date);
    highlightDay(d.getDay());
    summary.classList.replace("hidden", "flex");
    summaryText.textContent = state.time != null ? `${longDate(d)} at ${fmtTime(state.time)}` : `${longDate(d)}, now choose a time`;
  };

  function selectDate(iso) {
    const d = fromISO(iso);
    if (isNaN(d) || d < today || d > maxDate) return;
    state.date = iso;
    state.time = null;
    dateInput.value = iso;
    const idx = openDays.findIndex((x) => toISO(x) === iso);
    if (idx >= 0) state.page = Math.floor(idx / PER_PAGE);
    renderDays(); renderSlots(); renderSummary();
  }
  dateInput.addEventListener("change", () => dateInput.value && selectDate(dateInput.value));

  renderDays(); renderSlots(); renderSummary();
  const pre = new URLSearchParams(location.search).get("date");
  if (pre && /^\d{4}-\d{2}-\d{2}$/.test(pre)) selectDate(pre);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const problems = [];
    if (!state.date) problems.push("a day");
    else if (state.time == null) problems.push("a time");
    $$("[required]", form).forEach((f) => {
      const bad = !f.checkValidity();
      f.classList.toggle("!border-red-400", bad);
      if (bad) problems.push((f.placeholder || "reason for visit").toLowerCase());
    });
    if (problems.length) {
      errEl.textContent = `Please add ${problems.join(", ")}.`;
      errEl.classList.remove("hidden");
      return;
    }
    errEl.classList.add("hidden");

    const d = fromISO(state.date);
    const data = Object.assign(Object.fromEntries(new FormData(form)), {
      day: d.toLocaleDateString("en-US", { weekday: "long" }),
      date: state.date,
      time: fmtTime(state.time),
    });

    // Connect a backend by adding data-endpoint="https://..." to the form (e.g. Formspree).
    if (form.dataset.endpoint) {
      try {
        await fetch(form.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) });
      } catch { /* office will follow up by phone */ }
    }

    $("#successWhen").textContent = `${longDate(d)} at ${data.time}`;
    const modal = $("#successModal"), card = $("#successCard");
    modal.classList.replace("hidden", "grid");
    requestAnimationFrame(() => card.classList.remove("scale-95", "opacity-0"));
    form.reset();
    state.date = null; state.time = null; state.page = 0;
    renderDays(); renderSlots(); renderSummary();
  });

  $("#closeModal").addEventListener("click", () => {
    const modal = $("#successModal"), card = $("#successCard");
    card.classList.add("scale-95", "opacity-0");
    setTimeout(() => modal.classList.replace("grid", "hidden"), 250);
  });
}

// ---------- Simple forms (contact) ----------
$$("[data-simple-form]").forEach((f) => {
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $(".form-error", f), ok = $(".form-ok", f);
    const bad = $$("[required]", f).filter((el) => {
      const invalid = !el.checkValidity();
      el.classList.toggle("!border-red-400", invalid);
      return invalid;
    });
    if (bad.length) {
      err.textContent = `Please add ${bad.map((el) => el.placeholder.toLowerCase()).join(", ")}.`;
      err.classList.remove("hidden"); ok.classList.add("hidden");
      return;
    }
    if (f.dataset.endpoint) {
      try { await fetch(f.dataset.endpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(f) }); } catch {}
    }
    err.classList.add("hidden"); ok.classList.remove("hidden");
    f.reset();
  });
});
