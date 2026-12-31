/* ============================================================
 * Investment Tracker — Frontend logic (vanilla JS + Chart.js)
 * API: https://<your-deployment-url>.script.google.com/macros/exec?apiUrl=...
 * ============================================================ */

// ---- API URL ----
// Ganti dengan URL DEPLOYMENT Apps Script-mu (tanpa query). Contoh:
// https://abc123.script.google.com/macros/exec
var API_URL = 'https://script.google.com/macros/s/AKfycbyk8RMbrzTBN1LMEyCQpMaIKSwHRpkNyqjILdTPcGEC4vIXH98mAJRaBpg7zqucK90/exec';

// ---- KATA SANDI Pribadi (opsional, keamanan) ----
// Kosongkan string di bawah ini kalau mau API tetap publik sementara.
// Kalau mau PRIVATE: isi dengan kata sandi yang sama yang kamu tulis
// di Properties Apps Script (key: 'API_SECRET'). Orang tanpa secret
// akan melihat aplikasi kosong (data rahasia tidak bocor).
var SECRET = '';
(function () {
  try {
    var p = new URLSearchParams(location.search);
    if (p.get('apiUrl')) API_URL = p.get('apiUrl');
  } catch (e) {}
})();

// ---- State ---- // build-refresh-marker
var currency = 'IDR'; // 'IDR' | 'USD' (GLOBAL toggle)
var privateMode = false; // 🔒 tutup nominal saldo → tampilkan 'Rp ***'
var chart = null;
var donut = null;
var histData = []; // [{date, total}] dalam IDR base (dari backend)

// Restore mode private dari penyimpanan lokal (agar tetap aktif saat reload)
try { privateMode = localStorage.getItem('privateMode') === 'true'; } catch (e) {}

// ============================================================
// Format nilai sesuai toggle
// ============================================================
function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  var usd = currency === 'USD';
  var val = usd ? n / RATE : n;
  if (val < 0) val = -Math.round(Math.abs(val)); // hindari desimal negatif
  // 🔒 mode private: tutup nominal saldo → tampilkan 'Rp ***' / '$ ***'
  if (privateMode) return usd ? '$ ***' : 'Rp ***';
  if (usd) {
    return '$' + val.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  return 'Rp ' + val.toLocaleString('id-ID', { maximumFractionDigits: 0 });
}
function fmtPct(n) {
  if (!isFinite(n)) return '—';
  var sign = n > 0 ? '+' : '';
  return sign + n.toFixed(1) + '%';
}
function sign(n) { return n > 0 ? '+' : ''; }

// ============================================================
// Fetch
// ============================================================
async function api(action, payload) {
  var sep = API_URL.indexOf('?') >= 0 ? '&' : '?';
  var url = API_URL + sep + 'action=' + encodeURIComponent(action);
  // kata sandi pribadi (optional) — dilekatkan otomatis tiap request
  if (SECRET) url += '&secret=' + encodeURIComponent(SECRET);
  // payload (opsional) — dipakai untuk aksi WRITE (add), dilekatkan sebagai query params
  if (payload) {
    var pairs = [];
    for (var k in payload) pairs.push(k + '=' + encodeURIComponent(payload[k]));
    url += '&' + pairs.join('&');
  }
  var res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function loadAll() {
  var [p, h] = await Promise.all([api('portfolio'), api('history')]);
  window.__P = p;
  window.__H = h;
  histData = h;
  RATE = p.rates ? p.rates.usd : 16000; // USD/IDR live
  applyCurrency();
  renderSummary();
  renderWatchlist(p.watchlist);
  renderAllocation(p);
  renderDonut(p.top2);
  renderChart();
}

// ============================================================
// Render: Summary
// ============================================================
function renderSummary() {
  var p = window.__P;
  var el = function (id, val) { document.getElementById(id).textContent = val; };
  el('invested', fmt(p.invested));
  el('equity',   fmt(p.equity));
  el('pl',       fmt(sign(p.pl) + p.pl));
  var plEl = document.getElementById('pl');
  plEl.className = 'big ' + (p.pl >= 0 ? 'pos-up' : 'pos-down');
  document.getElementById('plPct').textContent = fmtPct(p.plPct);
  var plPctEl = document.getElementById('plPct');
  plPctEl.className = 'sub ' + (p.plPct >= 0 ? 'pos-up' : 'pos-down');
  el('rate', fmt(p.rates ? p.rates.usd : null));
}

// ============================================================
// Render: Watchlist (harga live)
//   IDR toggle → harga native; USD toggle → hargaLocal (USD)
// ============================================================
function renderWatchlist(list) {
  var box = document.getElementById('watchlist');
  if (!list || !list.length) { box.innerHTML = '<div class="empty">Nggak ada data.</div>'; return; }
  var html = '';
  for (var i = 0; i < list.length; i++) {
    var w = list[i];
    var showPrice = currency === 'IDR' ? w.price : w.priceLocal;
    var showVal = (w.value && isFinite(w.value)) ? fmt(w.value) : '—';
    html += '<div class="watch-item">' +
      '<div class="w-sym">' + w.symbol + '</div>' +
      '<div class="w-name">' + w.name + '</div>' +
      '<div class="w-price">' + fmt(showPrice) + '</div>' +
      '<div class="w-val">' + showVal + '</div>' +
      '</div>';
  }
  box.innerHTML = html;
}

// ============================================================
// Render: Asset Position (allocation by category)
// ============================================================
function renderAllocation(p) {
  var tbody = document.getElementById('allocation');
  var alloc = p.allocation || {};
  var rows = Object.keys(alloc).sort(function (a, b) {
    return alloc[b] - alloc[a];
  });
  if (!rows.length) { tbody.innerHTML = '<tr><td class="empty">Nggak ada transaksi.</td></tr>'; return; }
  var total = p.equity || 1;
  var html = '';
  for (var i = 0; i < rows.length; i++) {
    var cat = rows[i];
    var val = alloc[cat];
    var pct = (val / total) * 100;
    html += '<tr>' +
      '<td>' + cat + '</td>' +
      '<td>' + pct.toFixed(1) + '%' + '</td>' +
      '<td>' + fmt(val) + '</td>' +
      '</tr>';
  }
  tbody.innerHTML = html;
}

// ============================================================
// Render: Donut (Top 2 aset)
// ============================================================
function renderDonut(top2) {
  var legend = document.getElementById('donutLegend');
  var colors = ['#4c8dff', '#26a69a', '#ffb300', '#ef5350', '#8e63ef'];
  if (!top2 || !top2.length) { legend.innerHTML = '<div class="empty">Nggak ada posisi.</div>'; return; }
  var html = '';
  var total = top2[0].value + top2[1].value;
  for (var i = 0; i < top2.length; i++) {
    var t = top2[i];
    var pct = total ? ((t.value / total) * 100).toFixed(1) : '0';
    html += '<div class="dl-row">' +
      '<span><span class="dl-dot" style="background:' + colors[i % colors.length] + '"></span>' +
      '<span class="dl-name">' + t.name + '</span></span>' +
      '<span class="dl-val">' + pct + '%</span></div>';
  }
  legend.innerHTML = html;

  var canvas = document.getElementById('donut');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var data = {
    labels: top2.map(function (t) { return t.name; }),
    datasets: [{
      data: top2.map(function (t) { return t.value; }),
      backgroundColor: top2.map(function (t) { return colors[(top2.indexOf(t)) % colors.length]; }),
      circumference: 180, rotateStart: 225
    }]
  };
  var opts = {
    responsive: true, maintainAspectRatio: false,
    cutout: '68%',
    plugins: { legend: { display: false }, tooltip: { enabled: false } }
  };
  if (donut) donut.destroy();
  donut = new Chart(ctx, { type: 'doughnut', data: data, options: opts });
}

// ============================================================
// Render: History chart (filter by range)
// ============================================================
function filterByRange(hist, range) {
  if (!hist || !hist.length) return { labels: [], data: [] };
  var now = new Date();
  var d = function (iso) { var t = new Date(iso); return isNaN(t) ? null : t; };
  var labels = [];
  var data = [];
  for (var i = 0; i < hist.length; i++) {
    var item = hist[i];
    var dt = d(item.date);
    if (!dt) continue;
    if (range === 'ALL') { labels.push(item.date); data.push(item.total); }
    else if (range === 'YTD') {
      if (dt.getMonth() >= now.getMonth()) { labels.push(item.date); data.push(item.total); }
    } else if (range === '1D') {
      if (dt.toDateString() === now.toDateString()) { labels.push(item.date); data.push(item.total); }
    } else {
      var days = { '3D': 3, '7D': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365, '3Y': 1095, '5Y': 1825 }[range] || 30;
      var cutoff = new Date(now); cutoff.setDate(now.getDate() - days);
      if (dt >= cutoff) { labels.push(item.date); data.push(item.total); }
    }
  }
  return { labels: labels, data: data };
}

function renderChart() {
  var rangeEl = document.querySelector('.range-btn.active');
  var range = rangeEl ? rangeEl.getAttribute('data-range') : '7D';
  var filtered = filterByRange(histData, range);

  var ctx = document.getElementById('chart');
  var loading = document.getElementById('chartLoading');
  ctx.style.display = 'none';
  loading.style.display = 'flex';

  setTimeout(function () {
    var span = '';
    if (filtered.data.length >= 2) {
      var start = filtered.data[0];
      var end = filtered.data[filtered.data.length - 1];
      var chg = end - start;
      var pct = start ? (chg / start) * 100 : 0;
      var cls = chg >= 0 ? 'chg-up' : 'chg-down';
      span = '<span class="' + cls + '">' + sign(chg) + fmt(Math.abs(chg)) +
             ' · ' + fmtPct(pct) + '</span>';
    }
    loading.innerHTML = '<span style="color:var(--muted);font-size:12px;">' +
      (filtered.data.length ? filtered.data.length + ' titik data' : 'Belum ada data') + '</span>' + span;
    ctx.style.display = 'block';

    var datasets = [{
      label: 'Total Portofolio',
      data: filtered.data,
      borderColor: '#4c8dff',
      backgroundColor: 'rgba(76,141,255,0.10)',
      fill: true,
      tension: 0.25,
      pointRadius: 2,
      pointHoverRadius: 4,
      borderWidth: 2
    }];
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: 'line',
      data: { labels: filtered.labels, datasets: datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) { return 'Total: ' + fmt(ctx.parsed.y); }
            }
          }
        },
        scales: {
          x: { grid: { color: 'rgba(139,147,167,0.12)' }, ticks: { color: '#8b93a7', maxTicksLimit: 6 } },
          y: { grid: { color: 'rgba(139,147,167,0.12)' }, ticks: { color: '#8b93a7', callback: function (v) { return fmt(v); } } }
        }
      }
    });
  }, 30);
}

// ============================================================
// Currency toggle (GLOBAL)
// ============================================================
function applyCurrency() {
  var btn = document.getElementById('currencyToggle');
  var flag = document.getElementById('currencyFlag');
  var code = document.getElementById('currencyCode');
  if (currency === 'USD') { flag.textContent = '🇺🇸'; code.textContent = 'USD'; }
  else { flag.textContent = '🇮🇩'; code.textContent = 'IDR'; }
}
document.getElementById('currencyToggle').addEventListener('click', function () {
  currency = currency === 'IDR' ? 'USD' : 'IDR';
  applyCurrency();
  renderWatchlist(window.__P.watchlist);
  renderAllocation(window.__P);
  renderSummary();
});

// ============================================================
// Mode Private: tutup nominal saldo (tampilkan 'Rp ***')
// ============================================================
function applyPrivacy() {
  var btn = document.getElementById('privacyToggle');
  if (privateMode) { btn.classList.add('privacy-active'); btn.querySelector('#privacyIcon').textContent = '👁'; btn.querySelector('#privacyText').textContent = 'TAMPILKAN'; }
  else { btn.classList.remove('privacy-active'); btn.querySelector('#privacyIcon').textContent = '🔒'; btn.querySelector('#privacyText').textContent = 'PRIBADI'; }
}
document.getElementById('privacyToggle').addEventListener('click', function () {
  privateMode = !privateMode;
  try { localStorage.setItem('privateMode', privateMode ? 'true' : 'false'); } catch (e) {}
  applyPrivacy();
  renderSummary();
  renderWatchlist(window.__P.watchlist);
  renderAllocation(window.__P);
  renderChart();
});

// ============================================================
// Range buttons
// ============================================================
document.getElementById('rangeButtons').addEventListener('click', function (e) {
  var btn = e.target.closest('.range-btn');
  if (!btn) return;
  var range = btn.getAttribute('data-range');
  var all = this.querySelectorAll('.range-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === btn);
  renderChart();
});

// ============================================================
// Manual transaction form
// ============================================================
var ASSET_META = {}; // symbol -> currency
(function () {
  try { api('assets').then(function (assets) {
    for (var i = 0; i < assets.length; i++) ASSET_META[assets[i].symbol] = assets[i].currency;
  }).catch(function () {}); } catch (e) {}
})();

var form = document.getElementById('txForm');
if (form) {
  document.getElementById('fDate').value = new Date().toISOString().slice(0, 10);

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = function (id) { return document.getElementById(id).value.trim(); };
    var asset = f('fAsset');
    var qty = parseFloat(f('fQty')) || 0;
    var price = parseFloat(f('fPrice')) || 0;
    var currency = f('fBroker').value;
    var type = f('fType').value;

    // total otomatis = qty × harga (native asset). User masih bisa ganti manual di field Total.
    var value = (f('fValue') && parseFloat(f('fValue')) > 0)
      ? parseFloat(f('fValue'))
      : (qty * price);

    try {
      var res = await api('add', { broker: currency, type: type, asset: asset, qty: qty, price: price, value: value });
      console.debug('[add]', '=>', res); // debug: lihat apa yang balik backend
      if (res && res.error) { toast('Gagal: ' + res.error, false); }
      else { toast(res && res.msg ? res.msg : 'Tercatat ✓', true); }
      form.reset();
      document.getElementById('fDate').value = new Date().toISOString().slice(0, 10);
      await loadAll();
    } catch (err) {
      toast('Gagal: ' + err.message, false);
    }
  });
}

// ============================================================
// Toast
// ============================================================
var toastTimer = null;
function toast(msg, ok) {
  var el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = ok ? 'var(--green)' : 'var(--red)';
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
}

// ============================================================
// Boot
// ============================================================
loadAll().catch(function (err) {
  console.error(err);
  document.body.innerHTML += '<div style="padding:20px;color:#ef5350;">Gagal memuat data. ' +
    'Pastikan API_URL sudah diisi dengan URL deployment Apps Script-mu.</div>';
});
