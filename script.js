/* ═══════════════════════════════════════════
   SuperStore · Dashboard de Rentabilidad
   script.js
═══════════════════════════════════════════ */

'use strict';

// ─── helpers ────────────────────────────────────────────────────────────────

const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtUSD = v => '$' + fmt.format(v);
const fmtPct = v => v.toFixed(1) + '%';

function getParams() {
  return new URLSearchParams({
    region:       document.getElementById('sel-region').value,
    category:     document.getElementById('sel-category').value,
    subcategory:  document.getElementById('sel-subcategory').value,
    discount_min: (parseFloat(document.getElementById('discount-min').value) / 100).toFixed(2),
    discount_max: (parseFloat(document.getElementById('discount-max').value) / 100).toFixed(2),
  });
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Error ' + res.status);
  return res.json();
}

// ─── chart defaults ──────────────────────────────────────────────────────────

Chart.defaults.color = '#64748b';
Chart.defaults.font.family = "'Segoe UI', system-ui, sans-serif";
Chart.defaults.font.size = 11;

const PALETTE = {
  green:  'rgba(34,197,94,.85)',
  red:    'rgba(232,64,64,.85)',
  yellow: 'rgba(245,158,11,.85)',
  blue:   'rgba(59,130,246,.85)',
  greenBorder:  'rgb(34,197,94)',
  redBorder:    'rgb(232,64,64)',
  yellowBorder: 'rgb(245,158,11)',
  blueBorder:   'rgb(59,130,246)',
};

let charts = {};

function destroyChart(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

// ─── Chart 1 – Ganancia por categoría ───────────────────────────────────────

async function loadCategoryChart(params) {
  destroyChart('category');
  const data = await fetchJSON('/api/chart/profit_by_category?' + params);
  const ctx = document.getElementById('chart-category').getContext('2d');
  charts['category'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.category),
      datasets: [{
        label: 'Ganancia ($)',
        data:  data.map(d => d.profit),
        backgroundColor: data.map(d => d.profit >= 0 ? PALETTE.green : PALETTE.red),
        borderColor:     data.map(d => d.profit >= 0 ? PALETTE.greenBorder : PALETTE.redBorder),
        borderWidth: 1.5,
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + fmtUSD(ctx.raw) } }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8' } },
        y: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8', callback: v => '$' + (v/1000).toFixed(0) + 'k' } }
      }
    }
  });
}

// ─── Chart 2 – Pérdidas por región ──────────────────────────────────────────

async function loadRegionChart(params) {
  destroyChart('region');
  const data = await fetchJSON('/api/chart/loss_by_region?' + params);
  const ctx = document.getElementById('chart-region').getContext('2d');
  charts['region'] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d.region),
      datasets: [{
        data:  data.map(d => Math.abs(d.loss)),
        backgroundColor: ['rgba(232,64,64,.8)', 'rgba(245,158,11,.8)', 'rgba(59,130,246,.8)', 'rgba(168,85,247,.8)'],
        borderColor:     ['rgb(232,64,64)', 'rgb(245,158,11)', 'rgb(59,130,246)', 'rgb(168,85,247)'],
        borderWidth: 1.5,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      cutout: '62%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16, font: { size: 11 } } },
        tooltip: { callbacks: { label: ctx => ' ' + fmtUSD(ctx.raw) + ' pérdida' } }
      }
    }
  });
}

// ─── Chart 3 – Descuento promedio por subcategoría ──────────────────────────

async function loadDiscountChart(params) {
  destroyChart('discount');
  const data = await fetchJSON('/api/chart/discount_by_subcategory?' + params);
  const ctx = document.getElementById('chart-discount').getContext('2d');
  charts['discount'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.subcategory),
      datasets: [{
        label: 'Descuento promedio (%)',
        data:  data.map(d => d.avg_discount),
        backgroundColor: PALETTE.yellow,
        borderColor:     PALETTE.yellowBorder,
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + fmtPct(ctx.raw) } }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8', callback: v => v + '%' } },
        y: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8', font: { size: 10 } } }
      }
    }
  });
}

// ─── Chart 4 – Top productos con mayor pérdida ───────────────────────────────

async function loadTopLossChart(params) {
  destroyChart('toploss');
  const data = await fetchJSON('/api/chart/top_loss_products?' + params);
  const ctx = document.getElementById('chart-top-loss').getContext('2d');
  charts['toploss'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.product),
      datasets: [{
        label: 'Pérdida ($)',
        data:  data.map(d => d.loss),
        backgroundColor: 'rgba(232,64,64,.75)',
        borderColor: 'rgb(232,64,64)',
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: { legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + fmtUSD(ctx.raw) } }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8', callback: v => '$' + (v/1000).toFixed(1) + 'k' } },
        y: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#94a3b8', font: { size: 10 } } }
      }
    }
  });
}

// ─── KPIs ────────────────────────────────────────────────────────────────────

async function loadKPIs(params) {
  const d = await fetchJSON('/api/kpis?' + params);
  document.getElementById('kpi-profit').textContent   = fmtUSD(d.total_profit);
  document.getElementById('kpi-loss').textContent     = fmtUSD(d.total_loss);
  document.getElementById('kpi-products').textContent = d.loss_products;
  document.getElementById('kpi-discount').textContent = fmtPct(d.avg_discount);
}

// ─── DataTable ───────────────────────────────────────────────────────────────

let dtTable = null;

async function loadTable(params) {
  const result = await fetchJSON('/api/table/loss_products?' + params);
  const rows = result.data;

  if (dtTable) {
    dtTable.clear();
    dtTable.rows.add(rows.map(r => [
      r.product,
      r.category,
      r.subcategory,
      r.region,
      '<span class="val-pos">' + fmtUSD(r.sales) + '</span>',
      r.discount.toFixed(1) + '%',
      '<span class="val-neg">' + fmtUSD(r.profit) + '</span>',
    ]));
    dtTable.draw();
    return;
  }

  dtTable = $('#loss-table').DataTable({
    data: rows.map(r => [
      r.product,
      r.category,
      r.subcategory,
      r.region,
      '<span class="val-pos">' + fmtUSD(r.sales) + '</span>',
      r.discount.toFixed(1) + '%',
      '<span class="val-neg">' + fmtUSD(r.profit) + '</span>',
    ]),
    columns: [
      { title: 'Producto' },
      { title: 'Categoría' },
      { title: 'Subcategoría' },
      { title: 'Región' },
      { title: 'Ventas ($)' },
      { title: 'Descuento (%)' },
      { title: 'Ganancia ($)' },
    ],
    pageLength: 10,
    language: {
      search: 'Buscar:',
      lengthMenu: 'Mostrar _MENU_ filas',
      info: 'Mostrando _START_ – _END_ de _TOTAL_ registros',
      paginate: { previous: '‹', next: '›' },
      zeroRecords: 'Sin resultados',
      infoEmpty: '0 registros',
      infoFiltered: '(filtrado de _MAX_ total)'
    },
    dom: '<"row mb-2"<"col-sm-6"l><"col-sm-6"f>>rt<"row mt-2"<"col-sm-6"i><"col-sm-6"p>>',
    order: [[6, 'asc']],
  });
}

// ─── load all ────────────────────────────────────────────────────────────────

async function loadAll() {
  const params = getParams();
  await Promise.all([
    loadKPIs(params),
    loadCategoryChart(params),
    loadRegionChart(params),
    loadDiscountChart(params),
    loadTopLossChart(params),
    loadTable(params),
  ]);
}

// ─── init ────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {

  // populate selectors
  try {
    const f = await fetchJSON('/api/filters');
    const selRegion = document.getElementById('sel-region');
    const selCat    = document.getElementById('sel-category');
    const selSub    = document.getElementById('sel-subcategory');

    f.regions.forEach(r => selRegion.add(new Option(r, r)));
    f.categories.forEach(c => selCat.add(new Option(c, c)));
    f.subcategories.forEach(s => selSub.add(new Option(s, s)));
  } catch(e) { console.error('Filter load error:', e); }

  // discount range labels
  const dMin = document.getElementById('discount-min');
  const dMax = document.getElementById('discount-max');
  const lbl  = document.getElementById('discount-label');

  function updateLabel() {
    let a = parseInt(dMin.value), b = parseInt(dMax.value);
    if (a > b) { [a, b] = [b, a]; }
    lbl.textContent = a + '% – ' + b + '%';
  }
  dMin.addEventListener('input', updateLabel);
  dMax.addEventListener('input', updateLabel);

  // apply / reset
  document.getElementById('btn-apply').addEventListener('click', loadAll);
  document.getElementById('btn-reset').addEventListener('click', () => {
    document.getElementById('sel-region').value    = '';
    document.getElementById('sel-category').value  = '';
    document.getElementById('sel-subcategory').value = '';
    dMin.value = 0; dMax.value = 100; updateLabel();
    loadAll();
  });

  // initial load
  await loadAll();
});