/*
 * Kitab Utsav registration (src/views/Register.astro).
 *  - Google sign-in (when the form has a client ID): fills in the name and email, and sends the
 *    Google ID token along so the sheet script can mark the email as verified.
 *  - Sends the registration to the Google Apps Script (data-endpoint), which replies with a code;
 *    the pass then shows the code and the holder, and this browser remembers it.
 *  - With no endpoint set, opens a filled-in email instead.
 */
(function () {
  "use strict";
  var form = document.querySelector("[data-rg]");
  if (!form) return;
  var d = form.dataset;
  var KEY = "ku-reg-" + d.edition;
  var statusEl = form.querySelector("[data-rg-status]");
  var btn = form.querySelector('button[type="submit"]');
  var label = btn.textContent;
  var done = document.querySelector("[data-rg-done]");
  var pass = document.querySelector("[data-rg-pass]");
  var codeEl = pass.querySelector("[data-rg-code]");
  var codeBlank = codeEl.textContent;
  var holder = pass.querySelector("[data-rg-holder]");
  var cred = form.querySelector("[data-rg-cred]");
  var nameIn = form.querySelector("#rg-name");
  var emailIn = form.querySelector("#rg-email");
  var phoneIn = form.querySelector("#rg-phone");
  var wa = form.querySelector("[data-rg-wa]");
  var signed = form.querySelector("[data-rg-signed]");
  var gBox = form.querySelector("[data-rg-google]");

  function say(text, tone) {
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-ok", tone === "ok");
    statusEl.classList.toggle("is-err", tone === "err");
  }

  // WhatsApp updates need a number.
  function syncPhone() { phoneIn.required = wa.checked; }
  wa.addEventListener("change", syncPhone);

  /* ---- the pass ---- */
  function showPass(r, kind) {
    codeEl.textContent = r.code;
    holder.hidden = false;
    holder.querySelector("[data-rg-holdername]").textContent = r.name + (r.people > 1 ? " + " + (r.people - 1) : "");
    pass.classList.add("is-issued");
    var p = done.querySelector("[data-rg-done-p]");
    var ds = p.dataset;
    var text = (kind === "existing" ? ds.existing : kind === "back" ? ds.back : r.held ? ds.held : r.mailed === false ? ds.later : ds.new).replace("{email}", r.email);
    // only when the server says the WhatsApp message went out
    if (kind === "new" && r.whatsapp && !r.held) text += ds.wa;
    p.textContent = text;
    done.querySelector("[data-rg-done-code]").textContent = r.code;
    form.hidden = true;
    done.hidden = false;
  }

  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && saved.code) showPass(saved, "back");
  } catch (e) {}

  done.querySelector("[data-rg-again]").addEventListener("click", function () {
    // a shared phone or a help desk: the next person mustn't see this pass after a reload
    try { localStorage.removeItem(KEY); } catch (e) {}
    form.reset();
    clearGoogle();
    syncPhone();
    say("");
    codeEl.textContent = codeBlank;
    holder.hidden = true;
    pass.classList.remove("is-issued");
    done.hidden = true;
    form.hidden = false;
    nameIn.focus();
  });

  /* ---- sending ---- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = new FormData(form);
    if (data.get("website")) return;

    if (!d.endpoint) {
      var lines = [];
      Array.prototype.forEach.call(form.querySelectorAll("input:not([type=hidden]):not([type=checkbox]), select"), function (el) {
        if (el.name === "website" || !el.value.trim()) return;
        var l = form.querySelector('label[for="' + el.id + '"]');
        lines.push((l ? l.textContent.replace("*", "").trim() : el.name) + ": " + el.value.trim());
      });
      if (wa.checked) lines.push(d.lang === "hi" ? "WhatsApp पर सूचना: हाँ" : "WhatsApp updates: yes");
      location.href = "mailto:" + d.mail + "?subject=" + encodeURIComponent(d.subject) + "&body=" + encodeURIComponent(lines.join("\n"));
      say(d.mailed, "ok");
      return;
    }

    btn.disabled = true;
    btn.textContent = d.sending;
    say("");
    fetch(d.endpoint, { method: "POST", body: new URLSearchParams(data) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.error === "bad name") { say(d.badname, "err"); nameIn.focus(); return; }
        // Already registered, without a Google sign-in to prove it's them: the code goes to that
        // email address again, never to this page.
        if (j && j.ok && j.existing && !j.code) { say((j.resent ? d.resent : d.already).replace("{email}", j.email || emailIn.value.trim()), "ok"); return; }
        if (j && j.error === "registration closed") { say(d.closed, "err"); return; }
        if (!j || !j.ok || !j.code) throw new Error((j && j.error) || "failed");
        var r = {
          code: j.code,
          name: j.name || nameIn.value.trim(),
          email: j.email || emailIn.value.trim(),
          people: parseInt(j.people, 10) || parseInt(data.get("people"), 10) || 1,
          whatsapp: !!j.whatsapp,
          mailed: j.mailed !== false,
          held: !!j.held,
        };
        try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (err) {}
        showPass(r, j.existing ? "existing" : "new");
        done.querySelector("[data-rg-done-t]").focus();
      })
      .catch(function () { say(d.fail, "err"); })
      .then(function () {
        btn.disabled = false;
        btn.textContent = label;
        // disabling the button dropped focus to the page; give it back while the form is still in view
        if (!form.hidden && (document.activeElement === document.body || !document.activeElement)) btn.focus();
      });
  });

  /* ---- Google sign-in ---- */
  function payload(token) {
    var s = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    s += "===".slice((s.length + 3) % 4);
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function onCredential(resp) {
    var c;
    try { c = payload(resp.credential); } catch (e) { return; }
    if (!c.email) return;
    cred.value = resp.credential;
    if (c.name) nameIn.value = c.name;
    emailIn.value = c.email;
    emailIn.readOnly = true;
    form.querySelector("[data-rg-gemail]").textContent = c.email;
    signed.hidden = false;
    if (gBox) gBox.hidden = true;
    phoneIn.focus();
  }

  function clearGoogle() {
    if (!cred.value) return;
    cred.value = "";
    emailIn.readOnly = false;
    signed.hidden = true;
    if (gBox) gBox.hidden = false;
    if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect();
  }

  signed.querySelector("[data-rg-gout]").addEventListener("click", function () {
    clearGoogle();
    emailIn.value = "";
    emailIn.focus();
  });

  function initGoogle() {
    if (!d.client || !gBox || !window.google || !window.google.accounts) return;
    window.google.accounts.id.initialize({ client_id: d.client, callback: onCredential, ux_mode: "popup", context: "signup" });
    window.google.accounts.id.renderButton(gBox.querySelector("[data-rg-gbtn]"), {
      type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with",
      locale: d.lang === "hi" ? "hi" : "en", width: Math.max(200, Math.min(280, gBox.clientWidth || 280)),
    });
  }
  if (d.client) {
    if (window.google && window.google.accounts) initGoogle();
    else window.onGoogleLibraryLoad = initGoogle;
  }
})();
