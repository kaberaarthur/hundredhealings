/* Admin dashboard: sign-in, contact messages and clinician applications. */
(function () {
  var TOKEN_KEY = 'hh_admin_token';
  var token = sessionStorage.getItem(TOKEN_KEY);

  var CONFIG = {
    messages: {
      title: 'Contact messages',
      sub: 'Messages sent from the Contact Us page',
      statuses: ['new', 'read', 'replied', 'archived'],
      columns: ['From', 'Topic', 'Message', 'Received', 'Status'],
      search: function (m) { return [m.name, m.email, m.phone, m.topic, m.message].join(' '); },
      row: function (m) {
        return [
          cellName(m.name, m.email),
          text(m.topic || '—'),
          el('div', { className: 'cell-preview' }, m.message),
          el('span', { className: 'nowrap' }, fmtDate(m.createdAt)),
          statusBadge(m.status),
        ];
      },
      csv: ['createdAt', 'status', 'name', 'email', 'phone', 'preferredContact', 'topic', 'message'],
    },
    applications: {
      title: 'Clinician applications',
      sub: 'Submissions from the Careers page',
      statuses: ['new', 'reviewing', 'interview', 'hired', 'declined'],
      columns: ['Applicant', 'Role', 'License', 'State', 'Submitted', 'Status'],
      search: function (a) { return [a.fullName, a.email, a.phone, a.role, a.licenseType, a.licensingState, a.notes].join(' '); },
      row: function (a) {
        return [
          cellName(a.fullName, a.email),
          text(a.role),
          text(a.licenseType),
          text(a.licensingState),
          el('span', { className: 'nowrap' }, fmtDate(a.createdAt)),
          statusBadge(a.status),
        ];
      },
      csv: ['createdAt', 'status', 'fullName', 'email', 'phone', 'role', 'licenseType', 'licensingState', 'notes'],
    },
  };

  var state = { tab: 'messages', data: { messages: [], applications: [] }, current: null };

  /* ---------------- DOM helpers (always use textContent — never innerHTML with user data) ---------------- */
  function $(id) { return document.getElementById(id); }
  function text(s) { return document.createTextNode(s == null ? '' : String(s)); }
  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) { node[k] = props[k]; });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null) continue;
      node.appendChild(typeof c === 'string' ? text(c) : c);
    }
    return node;
  }
  function cellName(name, email) {
    return el('div', null, el('span', { className: 'cell-name' }, name), el('span', { className: 'cell-sub' }, email));
  }
  function statusBadge(s) { return el('span', { className: 'status status-' + s }, s); }
  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------------- API ---------------- */
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ Authorization: 'Bearer ' + token }, opts.headers || {});
    return fetch(path, opts).then(function (r) {
      if (r.status === 401) { signOut(true); throw new Error('Session expired. Please sign in again.'); }
      if (!r.ok) return r.json().then(function (d) { throw new Error(d.error || 'Request failed'); });
      return r;
    });
  }

  /* ---------------- auth ---------------- */
  function showLogin() { $('app-view').hidden = true; $('login-view').hidden = false; $('password').focus(); }
  function showApp() { $('login-view').hidden = true; $('app-view').hidden = false; loadAll(); }

  function signOut(expired) {
    if (token && !expired) fetch('/api/admin/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
    token = null;
    sessionStorage.removeItem(TOKEN_KEY);
    closeDrawer();
    showLogin();
  }

  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var status = this.querySelector('.form-status');
    var btn = this.querySelector('button');
    status.className = 'form-status';
    btn.disabled = true;
    fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: $('password').value }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Sign in failed.');
        token = res.d.token;
        sessionStorage.setItem(TOKEN_KEY, token);
        $('password').value = '';
        showApp();
      })
      .catch(function (err) { status.textContent = err.message; status.className = 'form-status error show'; })
      .finally(function () { btn.disabled = false; });
  });

  $('logout').addEventListener('click', function () { signOut(false); });

  /* ---------------- data ---------------- */
  function loadAll() {
    return Promise.all(['messages', 'applications'].map(function (name) {
      return api('/api/admin/' + name).then(function (r) { return r.json(); }).then(function (items) { state.data[name] = items; });
    }))
      .then(render)
      .catch(function (err) { toast(err.message); });
  }

  function updateBadges() {
    ['messages', 'applications'].forEach(function (name) {
      var n = state.data[name].filter(function (i) { return i.status === 'new'; }).length;
      $('badge-' + name).textContent = n || '';
    });
  }

  /* ---------------- rendering ---------------- */
  function switchTab(tab) {
    state.tab = tab;
    $('search').value = '';
    var sel = $('status-filter');
    sel.innerHTML = '';
    sel.appendChild(el('option', { value: '' }, 'All statuses'));
    CONFIG[tab].statuses.forEach(function (s) {
      sel.appendChild(el('option', { value: s }, s.charAt(0).toUpperCase() + s.slice(1)));
    });
    document.querySelectorAll('.side-link').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
      b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
    });
    location.hash = tab;
    render();
  }

  function render() {
    var cfg = CONFIG[state.tab];
    var items = state.data[state.tab];
    updateBadges();

    $('view-title').textContent = cfg.title;
    $('view-sub').textContent = cfg.sub;

    // stats
    var stats = $('stat-row');
    stats.innerHTML = '';
    stats.appendChild(el('div', { className: 'stat-card' }, el('span', null, 'Total'), el('strong', null, String(items.length))));
    cfg.statuses.forEach(function (s) {
      var n = items.filter(function (i) { return i.status === s; }).length;
      stats.appendChild(el('div', { className: 'stat-card' }, el('span', null, s.charAt(0).toUpperCase() + s.slice(1)), el('strong', null, String(n))));
    });

    // header
    var thead = $('thead');
    thead.innerHTML = '';
    thead.appendChild(el('tr', null));
    cfg.columns.forEach(function (c) { thead.firstChild.appendChild(el('th', { scope: 'col' }, c)); });

    // filter
    var q = $('search').value.trim().toLowerCase();
    var st = $('status-filter').value;
    var filtered = items.filter(function (i) {
      return (!st || i.status === st) && (!q || cfg.search(i).toLowerCase().indexOf(q) !== -1);
    });

    var tbody = $('tbody');
    tbody.innerHTML = '';
    filtered.forEach(function (item) {
      var tr = el('tr', { tabIndex: 0, className: item.status === 'new' ? 'is-new' : '' });
      cfg.row(item).forEach(function (c) { tr.appendChild(el('td', null, c)); });
      tr.addEventListener('click', function () { openDetail(item.id); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') openDetail(item.id); });
      tbody.appendChild(tr);
    });

    $('empty').hidden = filtered.length > 0;
    $('empty').querySelector('p').textContent = items.length ? 'No results match your filters.' : 'Nothing here yet.';
  }

  /* ---------------- detail drawer ---------------- */
  function openDetail(id) {
    var tab = state.tab;
    var item = state.data[tab].find(function (i) { return i.id === id; });
    if (!item) return;
    state.current = { tab: tab, id: id };

    // Opening a new message marks it read automatically.
    if (tab === 'messages' && item.status === 'new') setStatus(item, 'read', true);

    var body = $('drawer-body');
    body.innerHTML = '';
    var isMsg = tab === 'messages';
    $('drawer-title').textContent = isMsg ? item.name : item.fullName;

    var rows = isMsg
      ? [['Email', mailLink(item.email)], ['Phone', item.phone || '—'], ['Prefers', item.preferredContact || '—'],
         ['Topic', item.topic || '—'], ['Received', fmtDate(item.createdAt)], ['Status', statusBadge(item.status)]]
      : [['Email', mailLink(item.email)], ['Phone', item.phone || '—'], ['Role', item.role], ['License', item.licenseType],
         ['Licensing state', item.licensingState], ['Submitted', fmtDate(item.createdAt)], ['Status', statusBadge(item.status)]];

    var dl = el('dl', { className: 'detail-list' });
    rows.forEach(function (r) { dl.appendChild(el('dt', null, r[0])); dl.appendChild(el('dd', null, r[1])); });
    body.appendChild(dl);

    if (isMsg) {
      body.appendChild(el('div', { className: 'detail-label' }, 'Message'));
      body.appendChild(el('div', { className: 'detail-msg' }, item.message));
    } else if (item.resume) {
      body.appendChild(el('div', { className: 'detail-label' }, 'Résumé / CV'));
      var dlBtn = el('button', { className: 'btn btn-outline btn-sm', type: 'button' }, 'Download');
      dlBtn.addEventListener('click', function () { downloadResume(item); });
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('fill', 'none');
      icon.setAttribute('stroke', 'currentColor');
      icon.setAttribute('stroke-width', '1.6');
      icon.innerHTML = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>';
      body.appendChild(el('div', { className: 'resume-box' }, icon,
        el('div', null, el('strong', null, item.resume.originalName), el('small', null, fmtSize(item.resume.size))), dlBtn));
    }

    // actions
    var select = el('select', { 'aria-label': 'Change status' });
    select.setAttribute('aria-label', 'Change status');
    CONFIG[tab].statuses.forEach(function (s) {
      var o = el('option', { value: s }, 'Status: ' + s.charAt(0).toUpperCase() + s.slice(1));
      if (s === item.status) o.selected = true;
      select.appendChild(o);
    });
    select.addEventListener('change', function () { setStatus(item, select.value); });

    var reply = el('a', { className: 'btn btn-primary btn-sm', href: 'mailto:' + encodeURIComponent(item.email).replace(/%40/g, '@') +
      '?subject=' + encodeURIComponent(isMsg ? 'Re: Your message to The Hundred Healings' : 'Your application to The Hundred Healings') }, 'Reply by email');
    reply.addEventListener('click', function () { if (isMsg && item.status === 'read') setStatus(item, 'replied', true); });

    var del = el('button', { className: 'btn btn-danger btn-sm', type: 'button' }, 'Delete');
    del.addEventListener('click', function () { remove(item); });

    body.appendChild(el('div', { className: 'drawer-actions' }, select, reply, del));

    $('drawer-backdrop').hidden = false;
    var drawer = $('drawer');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    $('drawer-close').focus();
  }

  function mailLink(email) { return el('a', { href: 'mailto:' + email }, email); }

  function closeDrawer() {
    $('drawer').classList.remove('open');
    $('drawer').setAttribute('aria-hidden', 'true');
    $('drawer-backdrop').hidden = true;
    state.current = null;
  }

  function setStatus(item, status, silent) {
    var tab = state.current ? state.current.tab : state.tab;
    return api('/api/admin/' + tab + '/' + item.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: status }),
    })
      .then(function () {
        item.status = status;
        render();
        var badge = document.querySelector('#drawer-body .status');
        if (badge) { badge.className = 'status status-' + status; badge.textContent = status; }
        if (!silent) toast('Status updated to “' + status + '”');
      })
      .catch(function (err) { toast(err.message); });
  }

  function remove(item) {
    var tab = state.current.tab;
    var label = tab === 'messages' ? 'this message' : 'this application and its résumé';
    if (!confirm('Permanently delete ' + label + '? This cannot be undone.')) return;
    api('/api/admin/' + tab + '/' + item.id, { method: 'DELETE' })
      .then(function () {
        state.data[tab] = state.data[tab].filter(function (i) { return i.id !== item.id; });
        closeDrawer();
        render();
        toast('Deleted');
      })
      .catch(function (err) { toast(err.message); });
  }

  function downloadResume(item) {
    api('/api/admin/applications/' + item.id + '/resume')
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = el('a', { href: url, download: item.resume.originalName });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      })
      .catch(function (err) { toast(err.message); });
  }

  /* ---------------- CSV export ---------------- */
  function exportCsv() {
    var cfg = CONFIG[state.tab];
    var rows = [cfg.csv].concat(state.data[state.tab].map(function (i) {
      return cfg.csv.map(function (k) { return i[k] == null ? '' : i[k]; });
    }));
    if (state.tab === 'applications') {
      rows[0] = rows[0].concat('resumeFile');
      state.data.applications.forEach(function (a, idx) { rows[idx + 1].push(a.resume ? a.resume.originalName : ''); });
    }
    var csv = rows.map(function (r) {
      return r.map(function (v) {
        v = String(v);
        if (/^[=+\-@]/.test(v)) v = "'" + v; // guard against spreadsheet formula injection
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\r\n');
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    var a = el('a', { href: URL.createObjectURL(blob), download: state.tab + '-' + new Date().toISOString().slice(0, 10) + '.csv' });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* ---------------- events ---------------- */
  document.querySelectorAll('.side-link').forEach(function (b) {
    b.addEventListener('click', function () { switchTab(b.dataset.tab); });
  });
  $('search').addEventListener('input', render);
  $('status-filter').addEventListener('change', render);
  $('refresh').addEventListener('click', function () { loadAll().then(function () { toast('Up to date'); }); });
  $('export').addEventListener('click', exportCsv);
  $('drawer-close').addEventListener('click', closeDrawer);
  $('drawer-backdrop').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.current) closeDrawer(); });

  /* ---------------- boot ---------------- */
  switchTab(location.hash === '#applications' ? 'applications' : 'messages');
  if (token) showApp(); else showLogin();
})();
