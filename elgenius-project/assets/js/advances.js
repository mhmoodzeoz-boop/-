(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});

  function renderAdvances(root) {
    var state = { search: '', status: 'الكل' };
    var esc = E.esc;
    var fmt = E.formatMoney;

    function getFiltered() {
      var q = state.search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.advances).filter(function (r) {
        if (state.status !== 'الكل' && r.status !== state.status) return false;
        if (!q) return true;
        return (r.personName + ' ' + r.notes).toLowerCase().indexOf(q) !== -1;
      });
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var html = '<form id="adv-form">' +
        '<div class="form-group"><label class="form-label">اسم الشخص</label><input class="input" name="personName" required value="' + esc(isEdit ? item.personName : '') + '"></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">المبلغ</label><input class="input" type="number" min="1" step="any" name="amount" required value="' + esc(isEdit ? item.amount : '') + '"></div>' +
        '<div class="form-group"><label class="form-label">التاريخ</label><input class="input" type="date" name="date" required value="' + esc(isEdit ? item.date : E.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">الحالة</label><select class="select" name="status"><option value="معلقة"' + (isEdit && item.status === 'معلقة' ? ' selected' : '') + '>معلقة</option><option value="مسددة"' + (isEdit && item.status === 'مسددة' ? ' selected' : '') + '>مسددة</option></select></div>' +
        '<div class="form-group"><label class="form-label">ملاحظات</label><textarea class="textarea" rows="2" name="notes">' + esc(isEdit ? item.notes : '') + '</textarea></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-warning">حفظ السلفة</button></div></form>';

      E.openModal(isEdit ? 'تعديل سلفة' : 'إضافة سلفة جديدة', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#adv-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            id: isEdit ? item.id : E.uid('adv'),
            personName: String(fd.get('personName')).trim(),
            amount: Math.max(0, Number(fd.get('amount')) || 0),
            date: String(fd.get('date')) || E.todayISO(),
            status: String(fd.get('status')),
            notes: String(fd.get('notes')).trim(),
            createdAt: isEdit ? item.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.advances = E.db.advances.map(function (x) { return x.id === item.id ? data : x; });
            E.toast('success', 'تم تعديل السلفة');
          } else {
            E.db.advances.unshift(data);
            E.toast('success', 'تمت إضافة السلفة');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function paint() {
      var rows = getFiltered();
      var pendingTot = rows.filter(function (r) { return r.status === 'معلقة'; }).reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">سجل السلف</h1><p class="section-sub">مجموع السلف المعلقة فقط: <strong style="color:var(--warning)">' + esc(fmt(pendingTot)) + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('advances') + '<button type="button" id="add-adv-btn" class="btn btn-warning">+ إضافة سلفة</button></div></div>' +
        '<div class="panel filter-bar"><input id="adv-search" class="input flex-1" placeholder="بحث باسم الشخص..." value="' + esc(state.search) + '">' +
        '<select id="adv-status-filter" class="select" style="width:auto;min-width:140px;"><option value="الكل">كل الحالات</option><option value="معلقة"' + (state.status === 'معلقة' ? ' selected' : '') + '>معلقة</option><option value="مسددة"' + (state.status === 'مسددة' ? ' selected' : '') + '>مسددة</option></select></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>اسم الشخص</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th><th>ملاحظات</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr><td><strong>' + esc(r.personName) + '</strong></td><td class="tabular-nums" style="color:var(--warning);font-weight:700;">' + esc(fmt(r.amount)) + '</td>' +
            '<td><strong style="color:' + (r.status === 'مسددة' ? 'var(--income)' : 'var(--warning)') + ';">' + esc(r.status) + '</strong></td><td>' + esc(r.date) + '</td><td class="muted-text">' + esc(r.notes || '—') + '</td>' +
            '<td><button type="button" class="icon-btn" data-edit="' + esc(r.id) + '">✏️</button><button type="button" class="icon-btn" data-del="' + esc(r.id) + '">🗑️</button></td></tr>';
        }).join('') : '<tr><td colspan="6" style="text-align:center;" class="muted-text">لا توجد سلف</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#add-adv-btn').addEventListener('click', function () { openForm(null); });
      var inp = root.querySelector('#adv-search');
      inp.addEventListener('input', function () { state.search = inp.value; paint(); });
      var sel = root.querySelector('#adv-status-filter');
      sel.addEventListener('change', function () { state.status = sel.value; paint(); });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = E.db.advances.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (f) openForm(f);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف سلفة', 'هل أنت متأكد من الحذف؟', function () {
            E.db.advances = E.db.advances.filter(function (x) { return x.id !== id; });
            E.saveDB(E.db);
            E.toast('success', 'تم الحذف');
            paint();
          });
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getFiltered();
        var tot = cur.filter(function (r) { return r.status === 'معلقة'; }).reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
        return {
          title: 'تقرير سجل السلف',
          filenameBase: 'elgenius_advances',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'personName', label: 'اسم الشخص' },
            { key: 'amount', label: 'المبلغ' },
            { key: 'status', label: 'الحالة' },
            { key: 'date', label: 'التاريخ' },
            { key: 'notes', label: 'ملاحظات' }
          ],
          rows: cur.map(function (r) { return Object.assign({}, r, { amount: fmt(r.amount) }); }),
          totalsLabel: 'مجموع السلف المعلقة فقط',
          totalsValue: fmt(tot)
        };
      });
    }

    paint();
  }

  E.renderAdvances = renderAdvances;
})(window);
