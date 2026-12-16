(() => {
  "use strict";
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const all = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(hover: hover) and (min-width: 961px)");
  const hero = $(".hero");
  const header = $(".site-header");
  const pad = n => String(n).padStart(2, "0");

  // The JSON-LD schedule and the live status use the same local business hours.
  function initHours() {
    const schedule = JSON.parse($('script[type="application/ld+json"]').textContent).openingHoursSpecification;
    const clock = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const rows = all(".visit-hours > div");
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const hours = day => schedule.findIndex(s => s.dayOfWeek.includes(day));
    const pretty = time => {
      const [hour, minutes] = time.split(":");
      return (hour % 12 || 12) + (minutes === "00" ? "" : ":" + minutes) + (hour >= 12 ? "pm" : "am");
    };
    function tick() {
      const { weekday, hour, minute } = Object.fromEntries(clock.formatToParts(new Date()).map(p => [p.type, p.value]));
      const now = hour + ":" + minute;
      const index = hours(weekday);
      const { opens, closes } = schedule[index];
      const open = now >= opens && now < closes;
      const tomorrow = days[(days.indexOf(weekday) + 1) % 7];
      const next = now < opens ? opens : schedule[hours(tomorrow)].opens;
      $(".open-status").classList.toggle("closed", !open);
      $("#open-status-text").textContent = open ? "Open until " + pretty(closes) : "Closed · opens " + pretty(next);
      $("#local-time").textContent = now;
      rows.forEach((el, i) => el.classList.toggle("is-today", i === index));
    }
    tick();
    setInterval(tick, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  }

  function initNavigation() {
    const toggle = $(".nav-toggle");
    const setOpen = open => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      header.classList.toggle("expanded", open);
      if (open) $(".nav a").focus({ preventScroll: true });
    };
    toggle.addEventListener("click", () => setOpen(!header.classList.contains("expanded")));
    document.addEventListener("click", event => {
      if (!toggle.contains(event.target) && header.classList.contains("expanded")) setOpen(false);
    });
    document.addEventListener("focusin", event => {
      if (!header.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && header.classList.contains("expanded")) {
        setOpen(false);
        toggle.focus();
      }
    });
    matchMedia("(max-width: 760px)").addEventListener("change", () => setOpen(false));
    $(".back").addEventListener("click", () => $("#main").focus({ preventScroll: true }));
  }

  // Keep vertical pans and zoom gestures native.
  function swipe(area, step) {
    let start;
    area.addEventListener("touchstart", e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    area.addEventListener("touchcancel", () => { start = null; });
    area.addEventListener("touchend", e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > 1.65 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function initDrinks() {
    const thumbs = all("[data-drink-thumb]");
    const cups = all("[data-cup]");
    const particles = all(".dust img");
    const title = $("#drink-name");
    const description = $(".description");
    let current = 0;
    hero.classList.add("intro");
    cups[0].addEventListener("animationend", () => hero.classList.remove("intro"), { once: true });
    function change(index) {
      const next = (index + thumbs.length) % thumbs.length;
      if (current === next) return;
      const { drinkThumb: key, first, last, copy } = thumbs[next].dataset;
      hero.classList.remove("intro");
      hero.dataset.drink = key;
      thumbs.forEach((thumb, i) => thumb.setAttribute("aria-pressed", String(i === next)));
      cups.forEach((cup, i) => {
        cup.classList.toggle("leaving", i === current);
        cup.classList.toggle("current", i === next);
      });
      const price = $('[data-product="' + key + '"] .price').textContent;
      title.firstChild.textContent = first + " ";
      $("em", title).textContent = last;
      description.textContent = copy;
      $(".cost").textContent = price;
      $(".count span").textContent = pad(next + 1);
      $(".count").style.setProperty("--position", (next + 1) / thumbs.length * 100 + "%");
      $("#announce").textContent = [first + " " + last, price, copy].join(". ");
      particles.forEach(img => { img.src = "assets/glace/particles/" + cups[next].dataset.ingredient + ".webp"; });
      if (!motion.matches) {
        [title, description, $(".cost"), $(".dust")].forEach((el,i) => {
          el.getAnimations().filter(a => a.id === "swap").forEach(a => a.cancel());
          el.animate([{ opacity: 0, translate: "0 15px" }, { opacity: 1, translate: "0 0" }],
            { id: "swap", duration: 470 + i * 60, easing: "cubic-bezier(.18,.8,.2,1)" });
        });
      }
      current = next;
    }
    const step = offset => change(current + offset);
    $(".controls .prev").addEventListener("click", () => step(-1));
    $(".controls .next").addEventListener("click", () => step(1));
    thumbs.forEach((btn, index) => btn.addEventListener("click", () => change(index)));
    $(".controls").addEventListener("keydown", e => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        step(e.key === "ArrowLeft" ? -1 : 1);
        thumbs[current].focus({ preventScroll: true });
      }
    });
    swipe($(".art"), step);

    // Menu entries link to the same drink and price displayed in the hero.
    const preview = $(".preview");
    const label = $(".menu-photo figcaption");
    const original = label.textContent;
    all("[data-product]").forEach(row => {
      const index = thumbs.findIndex(btn => btn.dataset.drinkThumb === row.dataset.product);
      const a = document.createElement("a");
      a.href = "#top";
      const name = row.firstElementChild.textContent;
      a.setAttribute("aria-label", "Show " + name + ", " + $(".price", row).textContent + " in the iced collection");
      a.append(...row.childNodes);
      a.firstElementChild.append($(".header-tools .icon").cloneNode(true));
      row.append(a);
      const photo = thumbs[index].firstElementChild.cloneNode();
      preview.append(photo);
      const show = () => {
        if (!desktop.matches) return;
        all("img",preview).forEach(img => img.classList.toggle("active",img === photo));
        label.textContent = name + " · " + $(".price", row).textContent;
        preview.classList.add("show");
      };
      const hide = () => {
        preview.classList.remove("show");
        label.textContent = original;
      };
      a.addEventListener("pointerenter", show);
      a.addEventListener("pointerleave", hide);
      a.addEventListener("focus", show);
      a.addEventListener("blur", hide);
      a.addEventListener("click", () => {
        change(index);
        hide();
        thumbs[index].focus({ preventScroll: true });
      });
    });
    desktop.addEventListener("change", () => {
      preview.classList.remove("show");
      label.textContent = original;
    });

    let frame = 0;
    hero.addEventListener("pointermove", event => {
      if (!desktop.matches || motion.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        hero.style.setProperty("--px", (event.clientX / innerWidth - .5) * 26 + "px");
        hero.style.setProperty("--py", (event.clientY / innerHeight - .5) * 16 + "px");
      });
    });
    function center() {
      cancelAnimationFrame(frame);
      frame = 0;
      hero.style.removeProperty("--px");
      hero.style.removeProperty("--py");
    }
    hero.addEventListener("pointerleave", center);
    desktop.addEventListener("change", center);
    motion.addEventListener("change", center);
  }

  function initGallery() {
    const dialog = $("#lightbox");
    if (!dialog.showModal) return;
    const links = all(".gallery-open");
    const image = $("#lightbox-img");
    let index = 0;
    let opener;
    function display(next) {
      index = (next + links.length) % links.length;
      const link = links[index];
      image.src = link.href;
      image.alt = $("img", link).alt;
      $("#lightbox-caption").textContent = link.nextElementSibling.textContent;
      if (!motion.matches) image.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 300 });
    }
    links.forEach((link, i) => link.addEventListener("click", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      opener = link;
      display(i);
      dialog.showModal();
    }));
    $(".prev", dialog).onclick = () => display(index - 1);
    $(".next", dialog).onclick = () => display(index + 1);
    $(".close", dialog).onclick = () => dialog.close();
    dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") display(index - 1);
      if (e.key === "ArrowRight") display(index + 1);
    });
    swipe($("figure", dialog), offset => display(index + offset));
    dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  }

  function initMap() {
    const toggle = $(".map-toggle");
    const map = $("#map");
    const frame = $("iframe", map);
    toggle.onclick = () => {
      const open = map.hidden;
      const offline = !navigator.onLine;
      frame.hidden = offline;
      $(".map-offline").hidden = !offline;
      if (open && !offline && !frame.hasAttribute("src")) frame.src = frame.dataset.src;
      map.hidden = !open;
      $(".location figure").hidden = open;
      toggle.setAttribute("aria-expanded",String(open));
      toggle.textContent = open ? "Hide map" : "Show map";
      if (open && innerWidth <= 760) toggle.scrollIntoView({block:"start"});
    };
  }

  function initScroll() {
    const links = all('.masthead a[href^="#"]:not(.brand)');
    const sections = links.map(link => $(link.hash));
    const bar = $("#scroll-progress-bar");
    const layers = all("[data-parallax]");
    let pending = false;
    function draw() {
      pending = false;
      const vh = innerHeight;
      const progress = scrollY / Math.max(1,document.documentElement.scrollHeight - vh);
      const active = sections.findIndex(section => {
        const rect = section.getBoundingClientRect();
        return rect.top <= vh * .35 && rect.bottom > vh * .35;
      });
      const shifts = desktop.matches && !motion.matches ? layers.map(img => {
        const rect = img.parentElement.getBoundingClientRect();
        if (rect.top > vh || rect.bottom < 0) return null;
        const limit = Math.min(26, rect.height * .05);
        return Math.min(limit, Math.max(-limit,(vh/2 - rect.top - rect.height/2) * img.dataset.parallax));
      }) : [];
      header.classList.toggle("is-scrolled",scrollY > 12);
      bar.style.transform = "scaleX(" + Math.min(1,Math.max(0,progress)) + ")";
      links.forEach((a,i) => {
        if (i === active) a.setAttribute("aria-current","location");
        else a.removeAttribute("aria-current");
      });
      layers.forEach((img,i) => {
        if (shifts[i] === null) return;
        img.style.transform = shifts.length ? "translateY(" + shifts[i].toFixed(2) + "px) scale(1.11)" : "";
      });
    }
    function schedule() {
      if (!pending) requestAnimationFrame(draw);
      pending = true;
    }
    window.addEventListener("scroll",schedule,{ passive: true });
    window.addEventListener("resize",schedule);
    motion.addEventListener("change",schedule);
    desktop.addEventListener("change",schedule);
    draw();
  }

  function initTicker() {
    const ticker = $(".ticker");
    const pause = $(".pause");
    const clone = $(".ticker ul").cloneNode(true);
    clone.setAttribute("aria-hidden","true");
    $(".ticker-track").append(clone);
    ticker.classList.add("running");
    pause.onclick = () => {
      const paused = ticker.classList.toggle("paused");
      pause.setAttribute("aria-pressed", String(paused));
      pause.setAttribute("aria-label", paused ? "Resume scrolling text" : "Pause scrolling text");
    };
  }

  function initReveals() {
    if (!("IntersectionObserver" in window)) return;
    all(".price-list,.bake-list").forEach(list => all("li", list).forEach((item,i) => {
      item.style.setProperty("--delay",i * 55 + "ms");
    }));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const el = entry.target;
        if (el === hero || el.matches(".ticker")) {
          el.classList.toggle("asleep",!entry.isIntersecting);
        } else if (entry.isIntersecting) {
          el.classList.add("in-view");
          observer.unobserve(el);
        }
      });
    }, { rootMargin: "35px 0px" });
    all("[data-reveal],.bake-timeline,.hero,.ticker").forEach(el => observer.observe(el));
    document.body.classList.add("observing");
    document.addEventListener("focusin", e => {
      const parent = e.target.closest("[data-reveal]");
      if (parent) parent.classList.add("in-view");
    });
  }

  document.documentElement.classList.add("js");
  for (const init of [initNavigation,initHours,initDrinks,initGallery,initMap,initScroll,initTicker,initReveals]) {
    try {
      init();
    } catch (error) {
      if (init === initReveals) document.body.classList.remove("observing");
      console.warn(init.name + " unavailable",error);
    }
  }
})();
