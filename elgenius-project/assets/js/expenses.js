(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});
  var CATS = ['إيجار', 'كهرباء ومياه', 'رواتب', 'شراء قطع', 'تسويق', 'صيانة', 'أخرى'];

  function renderExpenses(root) {
    var search = '';
    var esc = E.esc;
    var fmt = E.formatMoney;

    function getFiltered() {
      var q = search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.expenses).filter(function (r) {
        if (!q) return true;
        return (r.description + ' ' + r.category).toLowerCase().indexOf(q) !== -1;
      });
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var html = '<form id="exp-form">' +
        '<div class="form-group"><label class="form-label">الوصف</label><input class="input" name="description" required value="' + esc(isEdit ? item.description : '') + '"></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">المبلغ</label><input class="input" type="number" min="1" step="any" name="amount" required value="' + esc(isEdit ? item.amount : '') + '"></div>' +
        '<div class="form-group"><label class="form-label">التاريخ</label><input class="input" type="date" name="date" required value="' + esc(isEdit ? item.date : E.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">النوع</label><select class="select" name="category">' +
        CATS.map(function (c) { return '<option value="' + esc(c) + '"' + (isEdit && item.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-danger">حفظ المصروف</button></div></form>';

      E.openModal(isEdit ? 'تعديل مصروف' : 'إضافة مصروف جديد', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#exp-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            id: isEdit ? item.id : E.uid('exp'),
            description: String(fd.get('description')).trim(),
            amount: Math.max(0, Number(fd.get('amount')) || 0),
            date: String(fd.get('date')) || E.todayISO(),
            category: String(fd.get('category')),
            createdAt: isEdit ? item.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.expenses = E.db.expenses.map(function (x) { return x.id === item.id ? data : x; });
            E.toast('success', 'تم تعديل المصروف');
          } else {
            E.db.expenses.unshift(data);
            E.toast('success', 'تمت إضافة المصروف');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function paint() {
      var rows = getFiltered();
      var total = rows.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">سجل المصروفات</h1><p class="section-sub">مجموع المصروفات: <strong style="color:var(--expense)">' + esc(fmt(total)) + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('expenses') + '<button type="button" id="add-exp-btn" class="btn btn-danger">+ إضافة مصروف</button></div></div>' +
        '<div class="panel"><input id="exp-search" class="input" placeholder="بحث في المصروفات..." value="' + esc(search) + '"></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>الوصف</th><th>النوع</th><th>المبلغ</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr><td><strong>' + esc(r.description) + '</strong></td><td>' + esc(r.category) + '</td><td class="tabular-nums" style="color:var(--expense);font-weight:700;">' + esc(fmt(r.amount)) + '</td><td>' + esc(r.date) + '</td>' +
            '<td><button type="button" class="icon-btn" data-edit="' + esc(r.id) + '">✏️</button><button type="button" class="icon-btn" data-del="' + esc(r.id) + '">🗑️</button></td></tr>';
        }).join('') : '<tr><td colspan="5" style="text-align:center;" class="muted-text">لا توجد مصروفات</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#add-exp-btn').addEventListener('click', function () { openForm(null); });
      var inp = root.querySelector('#exp-search');
      inp.addEventListener('input', function () { search = inp.value; paint(); });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = E.db.expenses.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (f) openForm(f);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف مصروف', 'هل أنت متأكد من الحذف؟', function () {
            E.db.expenses = E.db.expenses.filter(function (x) { return x.id !== id; });
            E.saveDB(E.db);
            E.toast('success', 'تم الحذف');
            paint();
          });
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getFiltered();
        var tot = cur.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
        return {
          title: 'تقرير سجل المصروفات',
          filenameBase: 'elgenius_expenses',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'description', label: 'الوصف' },
            { key: 'category', label: 'النوع' },
            { key: 'amount', label: 'المبلغ' },
            { key: 'date', label: 'التاريخ' }
          ],
          rows: cur.map(function (r) { return Object.assign({}, r, { amount: fmt(r.amount) }); }),
          totalsLabel: 'مجموع المصروفات',
          totalsValue: fmt(tot)
        };
      });
    }

    paint();
  }

  E.renderExpenses = renderExpenses;
})(window);
