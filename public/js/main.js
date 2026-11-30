/* Page behaviour: scroll reveal + contact and application form submission. */
(function () {
  /* ---------- scroll reveal ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }

  /* ---------- form helpers ---------- */
  function setError(field, msg) {
    var wrap = field.closest('.field');
    if (!wrap) return;
    wrap.classList.toggle('invalid', !!msg);
    var err = wrap.querySelector('.field-error');
    if (!err) {
      err = document.createElement('div');
      err.className = 'field-error';
      err.setAttribute('aria-live', 'polite');
      wrap.appendChild(err);
    }
    err.textContent = msg || '';
  }

  function validate(form) {
    var firstBad = null;
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.type === 'hidden' || el.closest('.hp')) return;
      var msg = '';
      if (el.required && el.type === 'file' && !el.files.length) msg = 'Please attach your résumé or CV.';
      else if (el.required && el.type === 'checkbox' && !el.checked) msg = 'Please confirm to continue.';
      else if (el.required && !String(el.value).trim()) msg = 'This field is required.';
      else if (el.type === 'email' && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value)) msg = 'Please enter a valid email address.';
      setError(el, msg);
      if (msg && !firstBad) firstBad = el;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  function showStatus(form, msg) {
    var box = form.querySelector('.form-status');
    box.textContent = msg;
    box.className = 'form-status error show';
  }

  function showSuccess(form, title, text) {
    var card = form.closest('.form-card');
    card.querySelector('.form-body').hidden = true;
    var panel = card.querySelector('.success-panel');
    panel.querySelector('h3').textContent = title;
    panel.querySelector('p').textContent = text;
    panel.hidden = false;
    panel.setAttribute('tabindex', '-1');
    panel.focus();
  }

  function wire(form, opts) {
    form.addEventListener('input', function (e) {
      if (e.target.closest('.field.invalid')) setError(e.target, '');
    });
    form.addEventListener('change', function (e) {
      if (e.target.closest('.field.invalid')) setError(e.target, '');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.querySelector('.form-status').className = 'form-status';
      if (!validate(form)) return;

      var btn = form.querySelector('[type=submit]');
      var label = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Sending…';

      fetch(opts.url, opts.build(form))
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.data.error || 'Something went wrong.');
          showSuccess(form, opts.successTitle, opts.successText);
        })
        .catch(function (err) {
          showStatus(form, err.message || 'We could not send your submission. Please try again.');
        })
        .finally(function () { btn.disabled = false; btn.textContent = label; });
    });
  }

  /* ---------- contact form ---------- */
  var contact = document.getElementById('contact-form');
  if (contact) {
    wire(contact, {
      url: '/api/contact',
      build: function (form) {
        var data = Object.fromEntries(new FormData(form).entries());
        return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
      },
      successTitle: 'Thank you for reaching out',
      successText: 'Your message has been received. A member of our care team will respond within one to two business days.',
    });
  }

  /* ---------- clinician application ---------- */
  var appForm = document.getElementById('application-form');
  if (appForm) {
    var input = appForm.querySelector('#resume');
    var zone = appForm.querySelector('.dropzone');
    var nameEl = zone.querySelector('.file-name');
    var MAX = 5 * 1024 * 1024;

    function showFile() {
      var f = input.files[0];
      if (!f) { nameEl.textContent = ''; return; }
      if (!/\.(pdf|docx?)$/i.test(f.name)) {
        input.value = ''; nameEl.textContent = '';
        setError(input, 'Please upload a PDF, DOC or DOCX file.');
        return;
      }
      if (f.size > MAX) {
        input.value = ''; nameEl.textContent = '';
        setError(input, 'File is larger than 5 MB.');
        return;
      }
      setError(input, '');
      nameEl.textContent = '✓ ' + f.name;
    }

    zone.querySelector('.btn-upload').addEventListener('click', function () { input.click(); });
    input.addEventListener('change', showFile);
    ['dragenter', 'dragover'].forEach(function (t) {
      zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (t) {
      zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.remove('dragover'); });
    });
    zone.addEventListener('drop', function (e) {
      if (e.dataTransfer.files.length) {
        input.files = e.dataTransfer.files;
        showFile();
      }
    });

    wire(appForm, {
      url: '/api/applications',
      build: function (form) { return { method: 'POST', body: new FormData(form) }; },
      successTitle: 'Application received',
      successText: 'Thank you for your interest in joining The Hundred Healings. Our clinical director reviews every application and will be in touch within five business days.',
    });
  }
})();
