/* Verse & Quote of the Day
   Copyright (C) 2026  Kevin Bell
   Licensed under the GNU Affero General Public License v3 or later.

   Enhancement only. Today's readings are already in the HTML, baked in when
   the page was built, so the site is complete and correct with scripts
   switched off. This file does four things:

     1. offers a theme toggle, for a reader who wants the other theme rather
        than the one their system asks for;
     2. hands a card to the reader's own share sheet, or to their clipboard;
     3. swaps in the right day from the prebuilt calendar for a reader whose
        own date has moved past the date the page was built for -- someone
        ahead of the build timezone, or looking at a copy served from cache;
     4. turns the page back to an earlier day, as far as the calendar still
        keeps them, and forward again to today.

   No network calls to anyone else; nothing is tracked or sent. The only thing
   stored is the theme choice, in this browser, and only once one is made. */

(function () {
  "use strict";

  /* ---------- theme ----------

     The system setting decides on its own until the reader says otherwise,
     so the cycle runs Auto -> Light -> Dark -> Auto: choosing a theme is
     always reversible, back to simply following the system again. */

  var MODES = ["auto", "light", "dark"];
  var LABELS = { auto: "Auto", light: "Light", dark: "Dark" };
  var HINTS = {
    auto: "Following your system setting. Click for light.",
    light: "Light. Click for dark.",
    dark: "Dark. Click to follow your system setting again."
  };

  function storedMode() {
    try {
      var saved = localStorage.getItem("theme");
      return saved === "light" || saved === "dark" ? saved : "auto";
    } catch (e) {
      return "auto";
    }
  }

  /* The browser paints its own chrome -- the address bar on a phone -- the
     colour the theme-color metas in <head> name, one per scheme, and chooses
     between them by the system setting alone. So an override has to be told
     to it as well, or a reader who chose dark on a light system gets a dark
     page under a cream address bar. The colour is read off the stylesheet
     once the attribute is set, so it is never written down a fourth time. */
  var CHROME = Array.prototype.map.call(
    document.querySelectorAll('meta[name="theme-color"]'),
    function (meta) { return { meta: meta, own: meta.getAttribute("content") }; }
  );

  function paintChrome(mode) {
    var paper = mode === "auto" ? "" :
      getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
    CHROME.forEach(function (entry) {
      entry.meta.setAttribute("content", paper || entry.own);
    });
  }

  function applyMode(mode, button) {
    var root = document.documentElement;
    // Auto is the absence of a choice, so it clears both the attribute the
    // stylesheet reads and the stored value the next page load reads.
    if (mode === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", mode);
    paintChrome(mode);

    try {
      if (mode === "auto") localStorage.removeItem("theme");
      else localStorage.setItem("theme", mode);
    } catch (e) { /* storage blocked -- the choice just won't outlast the page */ }

    document.getElementById("theme-mode").textContent = LABELS[mode];
    button.title = HINTS[mode];
  }

  var toggle = document.getElementById("theme-toggle");
  if (toggle) {
    applyMode(storedMode(), toggle);
    toggle.hidden = false;
    toggle.addEventListener("click", function () {
      applyMode(MODES[(MODES.indexOf(storedMode()) + 1) % MODES.length], toggle);
    });
  }

  /* ---------- sharing ----------

     A card can be passed on as it stands: the reading, whose words they are,
     and the link back to the official source. Handing that to the reader's
     own share sheet is the whole of it -- the sheet is the operating system's,
     the apps in it are theirs, and nothing about what was shared is sent
     anywhere by this page.

     Each card is read at the moment its button is clicked rather than up
     front, so a card the day-swap below has since rewritten shares the
     reading the reader is actually looking at.

     The markup carries its own share block for a reader without scripts --
     the passage in a field, ready to select and copy. Where this runs, the
     button below replaces it, so the block is put away rather than left
     standing as a second copy of the same offer. */

  var SHAREABLE = [
    { button: "share-bom",   text: "bom-text",   credit: "bom-ref",       link: "bom-link",   fallback: "share-fallback-bom" },
    { button: "share-cfm",   text: "cfm-text",   credit: "cfm-ref",       link: "cfm-link",   fallback: "share-fallback-cfm" },
    { button: "share-quote", text: "quote-text", credit: "quote-speaker", link: "quote-link", fallback: "share-fallback-quote" }
  ];

  function textOf(id) {
    var el = document.getElementById(id);
    // textContent, so the decorative quotation mark and the separators the
    // stylesheet draws around the speaker stay out of what gets shared.
    return el ? el.textContent.trim() : "";
  }

  /* Reading, attribution, link -- the shape a passage arrives in when it is
     shared from the Church's own app, so one pasted from here sits in a thread
     beside one from there without looking out of place. */
  function passage(spec) {
    var link = document.getElementById(spec.link);
    return [textOf(spec.text), textOf(spec.credit), link ? link.href : ""]
      .filter(Boolean).join("\n\n");
  }

  /* The way back for a browser with no share sheet, which mostly means a
     desktop one. The clipboard API needs a secure context, so a page opened
     over plain http or straight off disk falls through to a scratch textarea
     -- the older way, still the only one that works there. */
  function copy(payload) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(payload);
    }
    return new Promise(function (resolve, reject) {
      var field = document.createElement("textarea");
      field.value = payload;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.top = "0";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (e) {
        copied = false;
      }
      document.body.removeChild(field);
      if (copied) resolve();
      else reject(new Error("copy unavailable"));
    });
  }

  /* Say what happened on the button itself, then put it back. The button has
     focus at this point, having just been clicked, so the changed label is
     read out as well as seen. */
  function flash(button, message) {
    button.textContent = message;
    window.clearTimeout(button.resetLabel);
    button.resetLabel = window.setTimeout(function () {
      button.textContent = "Share";
    }, 2000);
  }

  SHAREABLE.forEach(function (spec) {
    var button = document.getElementById(spec.button);
    if (!button) return;
    button.hidden = false;

    // Only now that the button is up: if this line is never reached the
    // markup's own share block stays where it is, still working.
    var fallback = document.getElementById(spec.fallback);
    if (fallback) fallback.hidden = true;

    button.addEventListener("click", function () {
      var payload = passage(spec);
      if (!payload) return;
      if (navigator.share) {
        // Backing out of the share sheet rejects the promise. That is a
        // reader changing their mind, not a failure to report to them.
        navigator.share({ title: document.title, text: payload })
                 .catch(function () {});
        return;
      }
      copy(payload).then(
        function () { flash(button, "Copied"); },
        function () { flash(button, "Couldn't copy"); }
      );
    });
  });

  /* ---------- the day ----------

     The page changes day in two ways: once by itself, for a reader whose today
     it was not built for, and then whenever the reader asks, back through the
     days the calendar still keeps and forward again as far as their own today.
     The calendar also holds two years of days to come, and those are not on
     offer: each is a verse for its own morning. */

  var builtFor = document.body.getAttribute("data-built-for");
  if (!builtFor) return;
  var keptFrom = document.body.getAttribute("data-kept-from") || builtFor;

  /* Today in the reader's own timezone. Asked for each time rather than once,
     because a tab can be left open past midnight. */
  function localToday() {
    var now = new Date();
    return [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");
  }

  /* Whole days, counted in UTC, where every one of them is 24 hours long. */
  var DAY = 86400000;

  function dayAfter(iso, days) {
    return new Date(Date.parse(iso + "T00:00:00Z") + days * DAY)
      .toISOString().slice(0, 10);
  }

  function daysFrom(iso, later) {
    return Math.round(
      (Date.parse(later + "T00:00:00Z") - Date.parse(iso + "T00:00:00Z")) / DAY
    );
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value || "";
  }

  function setLink(id, href) {
    var el = document.getElementById(id);
    if (el && href) el.href = href;
  }

  /* A scripture mastery passage is quoted whole and can run to several verses,
     and a talk taught in long paragraphs is quoted at length, so a long reading
     is set a step smaller -- the same threshold the builder uses when it bakes
     the markup, so a swapped-in day looks like a built one. */
  var LONG_READING = 420;

  function setReading(id, text, kind) {
    var el = document.getElementById(id);
    if (!el) return;
    kind = kind || "scripture";
    el.textContent = text || "";
    el.className = (text || "").length > LONG_READING
      ? kind + " " + kind + "--long"
      : kind;
  }

  function setHidden(id, hidden) {
    var el = document.getElementById(id);
    if (el) el.hidden = hidden;
  }

  /* The speaker's photo lives in this repository, so this is a local swap --
     still no request to anyone else. A talk without one hides the figure
     rather than showing a broken image, and so does a photo that never comes.

     The old photo is taken down before the new one is asked for. Left to
     itself the browser keeps showing it until the new one arrives, which on a
     slow connection is one speaker's face beside another speaker's name. */
  function setPhoto(quote) {
    var img = document.getElementById("quote-photo");
    if (!img) return;
    img.removeAttribute("src");
    if (quote.image) {
      img.src = quote.image;
      img.alt = quote.speaker + " speaking at general conference";
      img.onerror = function () { setHidden("quote-portrait", true); };
    } else {
      img.alt = "";
    }
    setHidden("quote-portrait", !quote.image);
  }

  /* If the reader has run past the last prebuilt day, cycle through the
     calendar rather than showing nothing. The scheduled rebuild normally
     extends it long before this matters. */
  function entryFor(data, iso) {
    if (data.days[iso]) return data.days[iso];

    var keys = Object.keys(data.days).sort();
    if (!keys.length) return null;

    var day = 86400000;
    var offset = Math.round(
      (Date.parse(iso + "T00:00:00Z") - Date.parse(keys[0] + "T00:00:00Z")) / day
    );
    // Modulo that stays positive for dates before the calendar starts.
    return data.days[keys[((offset % keys.length) + keys.length) % keys.length]];
  }

  function inWords(iso, format) {
    var parts = iso.split("-");
    try {
      return new Date(+parts[0], +parts[1] - 1, +parts[2])
        .toLocaleDateString(undefined, format);
    } catch (e) {
      return iso;
    }
  }

  function longDate(iso) {
    return inWords(iso, {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
  }

  /* Kept in one piece, so a narrow screen never leaves the number alone on a
     line of its own. */
  function shortDate(iso) {
    return inWords(iso, { month: "long", day: "numeric" }).replace(/ /g, "\u00a0");
  }

  function renderDate(iso) {
    var el = document.getElementById("today-date");
    if (!el) return;
    el.setAttribute("datetime", iso);
    el.textContent = longDate(iso);
  }

  function render(entry) {
    if (entry.bom) {
      setReading("bom-text", entry.bom.text);
      setText("bom-ref", entry.bom.reference);
      setLink("bom-link", entry.bom.url);
    }

    // The Come, Follow Me card only applies to dates the published manual
    // covers, so it is hidden rather than shown empty.
    if (entry.cfm) {
      setReading("cfm-text", entry.cfm.text);
      setText("cfm-ref", entry.cfm.reference);
      setLink("cfm-link", entry.cfm.url);
      setText("cfm-week", entry.cfm.week);
      setLink("cfm-week-link", entry.cfm.weekUrl);
      setHidden("card-cfm", false);
    } else {
      setHidden("card-cfm", true);
    }

    if (entry.quote) {
      setReading("quote-text", entry.quote.text, "quote");
      setText("quote-speaker", entry.quote.speaker);
      setText("quote-talk", entry.quote.talk);
      setText("quote-session", entry.quote.session);
      setLink("quote-link", entry.quote.url);
      setPhoto(entry.quote);
    }
  }

  /* The readings in the markup, in the shape the calendar has them in, so that
     coming back to the day the page was built for asks for nothing and works
     with no connection at all. */
  function readPage() {
    function href(id) {
      var el = document.getElementById(id);
      return el ? el.getAttribute("href") : "";
    }
    var photo = document.getElementById("quote-photo");
    var cfm = document.getElementById("card-cfm");
    return {
      bom: { text: textOf("bom-text"), reference: textOf("bom-ref"), url: href("bom-link") },
      cfm: cfm && !cfm.hidden ? {
        text: textOf("cfm-text"), reference: textOf("cfm-ref"), url: href("cfm-link"),
        week: textOf("cfm-week"), weekUrl: href("cfm-week-link")
      } : null,
      quote: {
        text: textOf("quote-text"), speaker: textOf("quote-speaker"),
        talk: textOf("quote-talk"), session: textOf("quote-session"),
        url: href("quote-link"), image: photo ? photo.getAttribute("src") : ""
      }
    };
  }

  /* A request that neither arrives nor fails would leave the page waiting on it
     for minutes, so it is given `patience` milliseconds and then counts as
     failed. */
  function load(url, patience) {
    var answer = fetch(url, { cache: "no-cache" }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    });
    return Promise.race([answer, new Promise(function (resolve, reject) {
      window.setTimeout(reject, patience, new Error("too slow"));
    })]);
  }

  /* The calendar is published twice: whole, and sliced by month under
     data/months/. One day at a time is all that is wanted here, so it is the
     month that is asked for -- a tenth of the size, and the days before this
     one are nearly always in it too, so looking back a second day asks for
     nothing. One that failed is forgotten, so that asking again asks again. */
  var months = {};

  function month(name) {
    if (!months[name]) {
      months[name] = load("data/months/" + name + ".json", 20000);
      months[name].catch(function () { delete months[name]; });
    }
    return months[name];
  }

  var known = {};
  known[builtFor] = readPage();

  /* The readings for a day. Today has to be answered with something, so when
     the month cannot answer for it -- a day past the end of what was built,
     which the cycling above handles, or a month file that never arrived -- the
     whole calendar is asked. An earlier day is either kept or it is not. */
  function find(iso) {
    if (known[iso]) return Promise.resolve(known[iso]);

    var entry = month(iso.slice(0, 7)).then(function (data) {
      return (data.days && data.days[iso]) || null;
    });
    if (iso === localToday()) {
      var fromCalendar = function () {
        return load("data/daily.json", 60000).then(function (data) {
          return entryFor(data, iso);
        });
      };
      entry = entry.then(function (found) { return found || fromCalendar(); },
                         fromCalendar);
    }
    return entry.then(function (found) {
      if (!found) throw new Error("no readings for " + iso);
      known[iso] = found;
      return found;
    });
  }

  /* ---------- looking back ----------

     The same buttons stand under the date and after the last card. What they
     offer goes by the day asked for, so pressing twice goes back two days even
     while the first is still loading; what they say goes by the day on the
     page. */

  var wanted = builtFor;
  var shown = builtFor;

  function all(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  var lookBacks = all(".days").map(function (el) {
    return {
      el: el,
      back: el.querySelector('[data-go="back"]'),
      next: el.querySelector('[data-go="next"]'),
      today: el.querySelector('[data-go="today"]'),
      note: el.querySelector(".days__note")
    };
  });

  var labels = all(".card__label span").map(function (el) {
    return { el: el, own: el.textContent };
  });

  /* Marked with aria-disabled and not disabled, so a button that has just been
     pressed for the last time keeps the keyboard's focus. */
  function paintButtons() {
    var today = localToday();
    lookBacks.forEach(function (at) {
      at.back.setAttribute("aria-disabled", String(wanted <= keptFrom));
      at.next.setAttribute("aria-disabled", String(wanted >= today));
      if (wanted === today && document.activeElement === at.today) {
        at.back.focus({ preventScroll: true });
      }
      at.today.hidden = wanted === today;
    });
  }

  function say(message) {
    lookBacks.forEach(function (at) {
      at.note.textContent = message;
      at.note.hidden = !message;
    });
  }

  /* Everything on the page that says which day it shows, apart from the date
     itself. The date is at the top and the quote is two screens down on a
     phone, so on an earlier day every card carries it as well. */
  function paintDay() {
    var today = localToday();
    var ago = daysFrom(shown, today);

    document.body.classList.toggle("looking-back", ago > 0);
    labels.forEach(function (label) {
      label.el.textContent = ago > 0 ? label.own + ", " + shortDate(shown) : label.own;
    });

    // Yesterday is usually in the week being studied now, and then "This week"
    // is still the word for it.
    var week = (known[shown] && known[shown].cfm || {}).week;
    var now = (known[today] && known[today].cfm || {}).week;
    setText("cfm-when", ago > 0 && week !== now ? "That week:" : "This week:");

    say(ago <= 0 ? "" :
        (ago === 1 ? "Looking back to yesterday, " : "Looking back " + ago + " days, to ") +
        shortDate(shown) + "." +
        (shown <= keptFrom ? " This is the earliest day kept here." : ""));
  }

  /* Turn the page to a day. `at` is the set of buttons it was asked from, if a
     reader asked, and it keeps its place on the screen while the cards above it
     change length -- so a reader at the foot of the page can press again
     without going looking for the button, with the quote still above it. */
  function go(iso, at) {
    var status = document.getElementById("day-status");
    wanted = iso;
    paintButtons();

    var waiting = at && window.setTimeout(function () {
      if (wanted !== iso || shown === iso) return;
      say("Getting " + shortDate(iso) + "\u2026");
      if (status) status.textContent = at.note.textContent;
    }, 300);

    return find(iso).then(function (entry) {
      if (wanted !== iso) return;
      var before = at ? at.back.getBoundingClientRect().top : 0;
      shown = iso;
      render(entry);
      renderDate(iso);
      paintDay();
      setHidden("card-error", true);
      if (!at) return;
      window.scrollBy(0, at.back.getBoundingClientRect().top - before);
      if (status) {
        status.textContent = at.note.textContent ||
          "Today's readings, " + longDate(iso) + ".";
      }
    }).catch(function (error) {
      if (wanted !== iso) return;
      wanted = shown;
      paintButtons();
      paintDay();
      if (!at) throw error;
      say(shortDate(iso) + " couldn't be loaded. Check your connection and try again.");
      if (status) status.textContent = at.note.textContent;
    }).then(function () {
      window.clearTimeout(waiting);
    });
  }

  lookBacks.forEach(function (at) {
    at.el.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      var today = localToday();
      var to = button === at.today ? today
             : dayAfter(wanted, button === at.back ? -1 : 1);
      if (to < keptFrom || to > today) return;
      go(to, at);
    });
    at.el.hidden = false;
  });

  /* A tab left open overnight is looking back by the time it is opened again,
     so it says so and offers today. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    paintButtons();
    paintDay();
  });

  // The common case: the page was built for the reader's today, so the markup
  // already says the right thing and there is nothing to fetch.
  if (builtFor === localToday()) {
    paintButtons();
    return;
  }

  go(localToday()).catch(function () {
    /* Leave the baked-in readings in place -- they are real readings, and
       the date shown alongside them is the date they belong to, so the page
       stays truthful even when this fails. */
    setText("error-detail",
            "These are the readings for " + builtFor +
            ". Today's could not be loaded, so the page is showing the day " +
            "it was last built for.");
    setHidden("card-error", false);
  });
})();
