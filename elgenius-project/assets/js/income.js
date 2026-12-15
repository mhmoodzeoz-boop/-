(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});
  var METHODS = ['نقدي', 'فودافون كاش', 'انستاباي', 'تحويل بنكي'];

  function renderIncome(root) {
    var search = '';
    var esc = E.esc;
    var fmt = E.formatMoney;

    function getFiltered() {
      var q = search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.income).filter(function (r) {
        if (!q) return true;
        return (r.description + ' ' + r.paymentMethod).toLowerCase().indexOf(q) !== -1;
      });
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var html = '<form id="inc-form">' +
        '<div class="form-group"><label class="form-label">الوصف</label><input class="input" name="description" required value="' + esc(isEdit ? item.description : '') + '"></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">المبلغ</label><input class="input" type="number" min="1" step="any" name="amount" required value="' + esc(isEdit ? item.amount : '') + '"></div>' +
        '<div class="form-group"><label class="form-label">التاريخ</label><input class="input" type="date" name="date" required value="' + esc(isEdit ? item.date : E.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">طريقة الدفع</label><select class="select" name="paymentMethod">' +
        METHODS.map(function (m) { return '<option value="' + esc(m) + '"' + (isEdit && item.paymentMethod === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-success">حفظ الدخل</button></div></form>';

      E.openModal(isEdit ? 'تعديل سجل دخل' : 'إضافة دخل جديد', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#inc-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            id: isEdit ? item.id : E.uid('inc'),
            description: String(fd.get('description')).trim(),
            amount: Math.max(0, Number(fd.get('amount')) || 0),
            date: String(fd.get('date')) || E.todayISO(),
            paymentMethod: String(fd.get('paymentMethod')),
            createdAt: isEdit ? item.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.income = E.db.income.map(function (x) { return x.id === item.id ? data : x; });
            E.toast('success', 'تم تعديل الدخل');
          } else {
            E.db.income.unshift(data);
            E.toast('success', 'تمت إضافة الدخل');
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
        '<div class="section-head"><div><h1 class="section-title">سجل الدخل</h1><p class="section-sub">مجموع الدخل: <strong style="color:var(--income)">' + esc(fmt(total)) + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('income') + '<button type="button" id="add-inc-btn" class="btn btn-success">+ إضافة دخل</button></div></div>' +
        '<div class="panel"><input id="inc-search" class="input" placeholder="بحث في الدخل..." value="' + esc(search) + '"></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>الوصف</th><th>طريقة الدفع</th><th>المبلغ</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (r) {
          return '<tr><td><strong>' + esc(r.description) + '</strong></td><td>' + esc(r.paymentMethod) + '</td><td class="tabular-nums" style="color:var(--income);font-weight:700;">' + esc(fmt(r.amount)) + '</td><td>' + esc(r.date) + '</td>' +
            '<td><button type="button" class="icon-btn" data-edit="' + esc(r.id) + '">✏️</button><button type="button" class="icon-btn" data-del="' + esc(r.id) + '">🗑️</button></td></tr>';
        }).join('') : '<tr><td colspan="5" style="text-align:center;" class="muted-text">لا توجد سجلات دخل</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#add-inc-btn').addEventListener('click', function () { openForm(null); });
      var inp = root.querySelector('#inc-search');
      inp.addEventListener('input', function () { search = inp.value; paint(); });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = E.db.income.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (f) openForm(f);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف سجل دخل', 'هل أنت متأكد من الحذف؟', function () {
            E.db.income = E.db.income.filter(function (x) { return x.id !== id; });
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
          title: 'تقرير سجل الدخل',
          filenameBase: 'elgenius_income',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'description', label: 'الوصف' },
            { key: 'paymentMethod', label: 'طريقة الدفع' },
            { key: 'amount', label: 'المبلغ' },
            { key: 'date', label: 'التاريخ' }
          ],
          rows: cur.map(function (r) { return Object.assign({}, r, { amount: fmt(r.amount) }); }),
          totalsLabel: 'مجموع الدخل',
          totalsValue: fmt(tot)
        };
      });
    }

    paint();
  }

  E.renderIncome = renderIncome;
})(window);
