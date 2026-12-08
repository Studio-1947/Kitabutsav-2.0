/*
 * Kitab Utsav forms: the city invite and partnership forms (src/components/InviteForm.astro)
 * and the city poll (src/components/CityPoll.astro).
 * Entries go to the Google Apps Script in integrations/google-sheet/ (data-endpoint). With no
 * endpoint set, a form opens a filled-in email instead, and the poll only thanks the visitor.
 */
(function () {
  "use strict";

  function post(endpoint, data) {
    // A form-encoded POST is a "simple" request, so Apps Script answers it without a CORS preflight.
    return fetch(endpoint, { method: "POST", body: new URLSearchParams(data) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || "failed"); return j; });
  }

  function sayer(el) {
    return function (text, tone) {
      el.textContent = text || "";
      el.classList.toggle("is-ok", tone === "ok");
      el.classList.toggle("is-err", tone === "err");
    };
  }

  /* ---- forms ---- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-kform]"), function (form) {
    var say = sayer(form.querySelector("[data-kform-status]"));
    var btn = form.querySelector('button[type="submit"]');
    var label = btn.textContent;
    var d = form.dataset;

    // The browser has already checked the required fields before "submit" fires.
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(form);
      if (data.get("website")) { form.reset(); say(d.done, "ok"); return; }

      if (!d.endpoint) {
        var lines = [];
        Array.prototype.forEach.call(form.querySelectorAll("input:not([type=hidden]), select, textarea"), function (el) {
          if (el.name === "website" || !el.value.trim()) return;
          var l = form.querySelector('label[for="' + el.id + '"]');
          // a choice is written as the visitor saw it, in the page's language, not as its stored value
          var v = el.tagName === "SELECT" ? el.options[el.selectedIndex].text : el.value;
          lines.push((l ? l.textContent.replace("*", "").trim() : el.name) + ": " + v.trim());
        });
        location.href = "mailto:" + d.mail + "?subject=" + encodeURIComponent(d.subject) + "&body=" + encodeURIComponent(lines.join("\n"));
        say(d.mailed, "ok");
        return;
      }

      btn.disabled = true;
      btn.textContent = d.sending;
      say("");
      post(d.endpoint, data)
        .then(function () { form.reset(); say(d.done, "ok"); })
        .catch(function () { say(d.fail, "err"); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });

  /* ---- city poll ---- */
  var KEY = "ku-poll-vote";
  Array.prototype.forEach.call(document.querySelectorAll("[data-kpoll]"), function (poll) {
    var d = poll.dataset;
    var say = sayer(poll.querySelector("[data-kpoll-status]"));
    var btn = poll.querySelector('button[type="submit"]');
    var other = poll.querySelector(".kpoll__other");
    var radios = poll.querySelectorAll('input[name="city"]');
    var otherRadio = poll.querySelector('input[name="city"][value="other"]');

    // Typing a city picks "Another city".
    other.addEventListener("input", function () { if (other.value.trim()) otherRadio.checked = true; });

    function results(mine) {
      poll.classList.add("is-voted");
      Array.prototype.forEach.call(radios, function (r) { r.disabled = true; if (r.value === mine) r.checked = true; });
      other.disabled = true;
      btn.hidden = true;
      if (!d.endpoint) return;
      fetch(d.endpoint + "?action=poll")
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var counts = (j && j.counts) || {};
          var spans = poll.querySelectorAll("[data-n]");
          var max = 1;
          Array.prototype.forEach.call(spans, function (s) { max = Math.max(max, counts[s.dataset.n] || 0); });
          Array.prototype.forEach.call(spans, function (s) {
            var n = counts[s.dataset.n] || 0;
            s.textContent = n + " " + (n === 1 ? d.vote1 : d.votes);
            s.closest(".kpoll__opt").style.setProperty("--v", (n / max).toFixed(3));
          });
          poll.classList.add("has-counts");
        })
        .catch(function () {});
    }

    // A vote is only remembered once it has been recorded, so with no endpoint there is nothing to restore.
    var prev = null;
    if (d.endpoint) { try { prev = localStorage.getItem(KEY); } catch (e) {} }
    if (prev) { say(d.voted, "ok"); results(prev); }

    poll.addEventListener("submit", function (e) {
      e.preventDefault();
      var choice = poll.querySelector('input[name="city"]:checked');
      if (!choice) { say(d.pick, "err"); radios[0].focus(); return; }
      var city = choice.value;
      var text = other.value.trim();
      if (city === "other" && !text) { say(d.otherNeed, "err"); other.focus(); return; }

      var save = function () {
        try { localStorage.setItem(KEY, city); } catch (e) {}
        say(d.thanks, "ok");
        results(city);
      };
      if (!d.endpoint) { say(d.soon, "ok"); return; }
      btn.disabled = true;
      post(d.endpoint, { form: "poll", city: city, other: city === "other" ? text : "", lang: d.lang, page: location.pathname })
        .then(save)
        .catch(function () { say(d.fail, "err"); btn.disabled = false; });
    });
  });
})();
