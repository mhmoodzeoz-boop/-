(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});

  function renderRejected(root) {
    var esc = E.esc;
    var fmt = E.formatMoney;
    var state = { search: '', filter: 'all' };

    function getRejected() {
      var q = state.search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.tickets.filter(function (t) { return Boolean(t.rejected); })).filter(function (t) {
        if (state.filter === 'in_shop' && t.returnedToCustomer) return false;
        if (state.filter === 'returned' && !t.returnedToCustomer) return false;
        if (!q) return true;
        return (t.ticketNumber + ' ' + t.customerName + ' ' + (t.customerPhone || '') + ' ' + t.model + ' ' + (t.rejectedReason || '')).toLowerCase().indexOf(q) !== -1;
      });
    }

    function paint() {
      var rows = getRejected();
      var totalRejected = E.db.tickets.filter(function (t) { return Boolean(t.rejected); }).length;
      var inShopCount = E.db.tickets.filter(function (t) { return t.rejected && !t.returnedToCustomer; }).length;

      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">قسم الأجهزة المرفوضة (الرفض)</h1>' +
        '<p class="section-sub">الإجمالي: <strong style="color:#f87171;">' + totalRejected + '</strong> · ما زال بالمحل: <strong style="color:#fbbf24;">' + inShopCount + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('rej') + '</div></div>' +

        '<div class="panel filter-bar">' +
        '<input id="rej-search" class="input flex-1" placeholder="بحث برقم التذكرة، العميل، الموديل، أو سبب الرفض..." value="' + esc(state.search) + '">' +
        [['all', 'الكل'], ['in_shop', 'ما زال بالمحل'], ['returned', 'استلمه العميل']].map(function (f) {
          return '<button type="button" class="btn btn-sm ' + (state.filter === f[0] ? 'btn-primary' : 'btn-outline') + '" data-rf="' + f[0] + '">' + f[1] + '</button>';
        }).join('') +
        '</div>' +

        '<div class="table-wrap"><table class="data-table"><thead><tr><th>رقم التذكرة</th><th>العميل</th><th>الجهاز</th><th>سبب الرفض</th><th>تاريخ الرفض</th><th>وضع الجهاز</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (t) {
          var returnedBtn = t.returnedToCustomer
            ? '<button type="button" class="btn btn-success btn-sm" data-toggle-ret="' + esc(t.id) + '">✓ استلمه العميل</button>'
            : '<button type="button" class="btn btn-warning btn-sm" data-toggle-ret="' + esc(t.id) + '">ما زال بالمحل (تسليم)</button>';
          return '<tr><td style="color:#f87171;font-weight:700;">' + esc(t.ticketNumber) + '</td>' +
            '<td><strong>' + esc(t.customerName) + '</strong>' + (t.customerPhone ? '<div style="font-size:11px;color:var(--primary);">📞 ' + esc(t.customerPhone) + '</div>' : '') + '</td>' +
            '<td>' + esc(t.deviceType) + (t.model ? '<div class="muted-text" style="font-size:11px;">' + esc(t.model) + '</div>' : '') + '</td>' +
            '<td style="color:#fda4af;">' + esc(t.rejectedReason || 'رفض صيانة') + '</td>' +
            '<td>' + esc(t.rejectedDate || t.date) + '</td>' +
            '<td>' + returnedBtn + '</td>' +
            '<td><div style="display:flex;gap:4px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-outline btn-sm" data-restore="' + esc(t.id) + '">↩️ إرجاع للصيانة</button>' +
            '<button type="button" class="icon-btn" data-del="' + esc(t.id) + '">🗑️</button>' +
            '</div></td></tr>';
        }).join('') : '<tr><td colspan="7" style="text-align:center;" class="muted-text">لا توجد أجهزة مرفوضة حالياً</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#rej-search').addEventListener('input', function (e) { state.search = e.target.value; paint(); });
      root.querySelectorAll('[data-rf]').forEach(function (b) {
        b.addEventListener('click', function () { state.filter = b.getAttribute('data-rf'); paint(); });
      });
      root.querySelectorAll('[data-toggle-ret]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-toggle-ret');
          E.db.tickets = E.db.tickets.map(function (t) {
            return t.id === id ? Object.assign({}, t, { returnedToCustomer: !t.returnedToCustomer }) : t;
          });
          E.saveDB(E.db);
          paint();
        });
      });
      root.querySelectorAll('[data-restore]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-restore');
          E.db.tickets = E.db.tickets.map(function (t) {
            return t.id === id ? Object.assign({}, t, { rejected: false }) : t;
          });
          E.saveDB(E.db);
          E.toast('success', 'تمت إعادة التذكرة إلى قسم الصيانة');
          paint();
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف سجل رفض', 'هل تريد حذف هذا السجل نهائياً؟', function () {
            E.db.tickets = E.db.tickets.filter(function (t) { return t.id !== id; });
            E.saveDB(E.db);
            E.toast('success', 'تم الحذف نهائياً');
            paint();
          });
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getRejected();
        return {
          title: 'سجل الأجهزة المرفوضة',
          filenameBase: 'elgenius_rejected_tickets',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'ticketNumber', label: 'التذكرة' },
            { key: 'customerName', label: 'العميل' },
            { key: 'customerPhone', label: 'الهاتف' },
            { key: 'device', label: 'الجهاز' },
            { key: 'reason', label: 'سبب الرفض' },
            { key: 'date', label: 'تاريخ الرفض' },
            { key: 'status', label: 'الاستلام' }
          ],
          rows: cur.map(function (t) {
            return {
              ticketNumber: t.ticketNumber,
              customerName: t.customerName,
              customerPhone: t.customerPhone || '—',
              device: t.deviceType + (t.model ? ' ' + t.model : ''),
              reason: t.rejectedReason || 'رفض صيانة',
              date: t.rejectedDate || t.date,
              status: t.returnedToCustomer ? 'استلمه العميل' : 'ما زال بالمحل'
            };
          }),
          totalsLabel: 'إجمالي الأجهزة المرفوضة',
          totalsValue: cur.length + ' جهاز (' + fmt(0) + ')'
        };
      });
    }

    paint();
  }

  E.renderRejected = renderRejected;
})(window);
