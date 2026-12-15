(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});
  var TYPES = ['رام', 'هارد', 'SSD', 'بطارية', 'شاشة', 'كيبورد', 'ماوس', 'شاحن', 'مروحة', 'أخرى'];

  function renderParts(root) {
    var state = { search: '', type: 'الكل' };
    var esc = E.esc;
    var fmt = E.formatMoney;

    function getFiltered() {
      var q = state.search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.parts).filter(function (p) {
        if (state.type !== 'الكل' && p.type !== state.type) return false;
        if (!q) return true;
        return (p.name + ' ' + p.type).toLowerCase().indexOf(q) !== -1;
      });
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var html = '<form id="prt-form">' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">اسم القطعة</label><input class="input" name="name" required value="' + esc(isEdit ? item.name : '') + '"></div>' +
        '<div class="form-group"><label class="form-label">النوع</label><select class="select" name="type">' +
        TYPES.map(function (t) { return '<option value="' + esc(t) + '"' + (isEdit && item.type === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') +
        '</select></div></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">الكمية</label><input class="input" type="number" min="0" name="quantity" required value="' + esc(isEdit ? item.quantity : 1) + '"></div>' +
        '<div class="form-group"><label class="form-label">حد التنبيه</label><input class="input" type="number" min="0" name="alertThreshold" required value="' + esc(isEdit ? item.alertThreshold : 3) + '"></div>' +
        '</div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">سعر الشراء</label><input class="input" type="number" min="0" step="any" name="buyPrice" required value="' + esc(isEdit ? item.buyPrice : 0) + '"></div>' +
        '<div class="form-group"><label class="form-label">سعر البيع</label><input class="input" type="number" min="0" step="any" name="sellPrice" required value="' + esc(isEdit ? item.sellPrice : 0) + '"></div>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">حفظ القطعة</button></div></form>';

      E.openModal(isEdit ? 'تعديل قطعة غيار' : 'إضافة قطعة غيار', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#prt-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            id: isEdit ? item.id : E.uid('prt'),
            name: String(fd.get('name')).trim(),
            type: String(fd.get('type')),
            quantity: Math.max(0, Number(fd.get('quantity')) || 0),
            alertThreshold: Math.max(0, Number(fd.get('alertThreshold')) || 0),
            buyPrice: Math.max(0, Number(fd.get('buyPrice')) || 0),
            sellPrice: Math.max(0, Number(fd.get('sellPrice')) || 0),
            date: isEdit ? item.date : E.todayISO(),
            createdAt: isEdit ? item.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.parts = E.db.parts.map(function (p) { return p.id === item.id ? data : p; });
            E.toast('success', 'تم تحديث القطعة');
          } else {
            E.db.parts.unshift(data);
            E.toast('success', 'تمت إضافة القطعة');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function paint() {
      var rows = getFiltered();
      var invVal = rows.reduce(function (s, p) { return s + (Number(p.sellPrice) || 0) * (Number(p.quantity) || 0); }, 0);
      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">قطع الغيار</h1><p class="section-sub">قيمة المخزون (سعر البيع × الكمية): <strong style="color:var(--income)">' + esc(fmt(invVal)) + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('parts') + '<button type="button" id="add-prt-btn" class="btn btn-primary">+ إضافة قطعة</button></div></div>' +
        '<div class="panel filter-bar"><input id="prt-search" class="input flex-1" placeholder="بحث باسم القطعة..." value="' + esc(state.search) + '">' +
        '<select id="prt-type-filter" class="select" style="width:auto;min-width:150px;"><option value="الكل">كل الأنواع</option>' +
        TYPES.map(function (t) { return '<option value="' + esc(t) + '"' + (state.type === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>الاسم</th><th>النوع</th><th>الكمية</th><th>حد التنبيه</th><th>سعر الشراء</th><th>سعر البيع</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (p) {
          var low = p.quantity <= p.alertThreshold;
          return '<tr class="' + (low ? 'row-low' : '') + '"><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.type) + '</td><td class="tabular-nums"><strong>' + p.quantity + '</strong></td><td class="tabular-nums muted-text">' + p.alertThreshold + '</td>' +
            '<td class="tabular-nums">' + esc(fmt(p.buyPrice)) + '</td><td class="tabular-nums" style="color:var(--income);">' + esc(fmt(p.sellPrice)) + '</td>' +
            '<td>' + (low ? '<strong style="color:var(--warning);">⚠️ منخفض</strong>' : '<span style="color:var(--income);">متوفر</span>') + '</td>' +
            '<td><button type="button" class="icon-btn" data-edit="' + esc(p.id) + '">✏️</button><button type="button" class="icon-btn" data-del="' + esc(p.id) + '">🗑️</button></td></tr>';
        }).join('') : '<tr><td colspan="8" style="text-align:center;" class="muted-text">لا توجد قطع غيار</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#add-prt-btn').addEventListener('click', function () { openForm(null); });
      var inp = root.querySelector('#prt-search');
      inp.addEventListener('input', function () { state.search = inp.value; paint(); });
      var sel = root.querySelector('#prt-type-filter');
      sel.addEventListener('change', function () { state.type = sel.value; paint(); });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = E.db.parts.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (f) openForm(f);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف قطعة غيار', 'هل أنت متأكد من حذف هذه القطعة؟', function () {
            E.db.parts = E.db.parts.filter(function (x) { return x.id !== id; });
            E.saveDB(E.db);
            E.toast('success', 'تم حذف القطعة');
            paint();
          });
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getFiltered();
        var val = cur.reduce(function (s, p) { return s + (Number(p.sellPrice) || 0) * (Number(p.quantity) || 0); }, 0);
        return {
          title: 'تقرير مخزون قطع الغيار',
          filenameBase: 'elgenius_parts',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'name', label: 'الاسم' },
            { key: 'type', label: 'النوع' },
            { key: 'quantity', label: 'الكمية' },
            { key: 'buyPrice', label: 'سعر الشراء' },
            { key: 'sellPrice', label: 'سعر البيع' },
            { key: 'value', label: 'القيمة' }
          ],
          rows: cur.map(function (p) {
            return {
              name: p.name,
              type: p.type,
              quantity: p.quantity,
              buyPrice: fmt(p.buyPrice),
              sellPrice: fmt(p.sellPrice),
              value: fmt(p.sellPrice * p.quantity)
            };
          }),
          totalsLabel: 'قيمة المخزون (سعر البيع × الكمية)',
          totalsValue: fmt(val)
        };
      });
    }

    paint();
  }

  E.renderParts = renderParts;
})(window);
