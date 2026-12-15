(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});
  var STATUSES = ['في الانتظار', 'قيد الإصلاح', 'جاهز للتسليم', 'تم التسليم'];

  function nextTicketNumber(list) {
    var max = 1000;
    list.forEach(function (t) {
      var m = String(t.ticketNumber || '').match(/\d+/);
      if (m) {
        var n = parseInt(m[0], 10);
        if (n > max) max = n;
      }
    });
    return 'ELG-' + (max + 1);
  }

  function renderTickets(root) {
    var state = { search: '', status: 'الكل' };
    var esc = E.esc;
    var fmt = E.formatMoney;

    function getFiltered() {
      var q = state.search.trim().toLowerCase();
      return E.sortByDateDesc(E.db.tickets).filter(function (t) { return !t.rejected; }).filter(function (t) {
        if (state.status !== 'الكل' && t.status !== state.status) return false;
        if (!q) return true;
        return (t.ticketNumber + ' ' + t.customerName + ' ' + (t.customerPhone || '') + ' ' + t.deviceType + ' ' + t.model + ' ' + t.issue).toLowerCase().indexOf(q) !== -1;
      });
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var seenNames = {};
      var suggestions = [];
      E.db.tickets.forEach(function (t) {
        var name = String(t.customerName || '').trim();
        if (name && !seenNames[name]) {
          seenNames[name] = t.customerPhone || '';
          suggestions.push({ name: name, phone: t.customerPhone || '' });
        }
      });

      var custOptions = suggestions.map(function (c) { return '<option value="' + esc(c.name) + '"></option>'; }).join('');
      var html = '<form id="tkt-form">' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">رقم التذكرة</label><input class="input" name="ticketNumber" required value="' + esc(isEdit ? item.ticketNumber : nextTicketNumber(E.db.tickets)) + '"></div>' +
        '<div class="form-group"><label class="form-label">التاريخ</label><input class="input" type="date" name="date" required value="' + esc(isEdit ? item.date : E.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">اسم العميل</label><input class="input" list="tkt-cust-list" id="tkt-cust-name" name="customerName" required value="' + esc(isEdit ? item.customerName : '') + '"><datalist id="tkt-cust-list">' + custOptions + '</datalist></div>' +
        '<div class="form-group"><label class="form-label">رقم هاتف العميل</label><input class="input" type="tel" id="tkt-cust-phone" name="customerPhone" placeholder="010xxxxxxxx" value="' + esc(isEdit ? (item.customerPhone || '') : '') + '"></div>' +
        '</div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">نوع الجهاز</label><input class="input" name="deviceType" value="' + esc(isEdit ? item.deviceType : 'لابتوب') + '"></div>' +
        '<div class="form-group"><label class="form-label">الموديل</label><input class="input" name="model" value="' + esc(isEdit ? item.model : '') + '"></div>' +
        '</div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">التكلفة (ج.م)</label><input class="input" type="number" min="0" step="any" name="cost" value="' + esc(isEdit ? item.cost : 0) + '"></div>' +
        '<div class="form-group"><label class="form-label">الحالة</label><select class="select" name="status">' +
        STATUSES.map(function (s) { return '<option value="' + esc(s) + '"' + (isEdit && item.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
        '</select></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">وصف العطل</label><textarea class="textarea" rows="2" name="issue" required>' + esc(isEdit ? item.issue : '') + '</textarea></div>' +
        '<div class="form-group"><label class="form-label">ملاحظات فنية</label><textarea class="textarea" rows="2" name="notes">' + esc(isEdit ? item.notes : '') + '</textarea></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">حفظ التذكرة</button></div>' +
        '</form>';

      E.openModal(isEdit ? 'تعديل تذكرة الصيانة' : 'إضافة تذكرة صيانة جديدة', html, function (modalEl) {
        var nameInp = modalEl.querySelector('#tkt-cust-name');
        var phoneInp = modalEl.querySelector('#tkt-cust-phone');
        nameInp.addEventListener('input', function () {
          var v = nameInp.value.trim();
          if (v && seenNames[v] && !phoneInp.value.trim()) {
            phoneInp.value = seenNames[v];
          }
        });
        modalEl.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        modalEl.querySelector('#tkt-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var data = {
            id: isEdit ? item.id : E.uid('tkt'),
            ticketNumber: String(fd.get('ticketNumber')).trim(),
            customerName: String(fd.get('customerName')).trim(),
            customerPhone: String(fd.get('customerPhone')).trim(),
            deviceType: String(fd.get('deviceType')).trim() || 'لابتوب',
            model: String(fd.get('model')).trim(),
            issue: String(fd.get('issue')).trim(),
            cost: Math.max(0, Number(fd.get('cost')) || 0),
            status: String(fd.get('status')),
            postedToIncome: isEdit ? Boolean(item.postedToIncome) : false,
            notes: String(fd.get('notes')).trim(),
            date: String(fd.get('date')) || E.todayISO(),
            createdAt: isEdit ? item.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.tickets = E.db.tickets.map(function (t) { return t.id === item.id ? data : t; });
            E.toast('success', 'تم تعديل التذكرة');
          } else {
            E.db.tickets.unshift(data);
            E.toast('success', 'تمت إضافة التذكرة');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function receiveTicket(t) {
      if (t.postedToIncome) return;
      var amount = Math.max(0, Number(t.cost) || 0);
      E.db.tickets = E.db.tickets.map(function (item) {
        return item.id === t.id ? Object.assign({}, item, { postedToIncome: true, status: 'تم التسليم' }) : item;
      });
      if (amount > 0) {
        E.db.income.unshift({
          id: E.uid('inc'),
          description: 'استلام تذكرة ' + t.ticketNumber + ' (' + t.customerName + ' - ' + (t.model || t.deviceType) + ')',
          amount: amount,
          date: E.todayISO(),
          paymentMethod: 'نقدي',
          createdAt: Date.now()
        });
        E.toast('success', 'تم الاستلام وإضافة ' + fmt(amount) + ' إلى سجل الدخل تلقائياً');
      } else {
        E.toast('success', 'تم تسليم التذكرة ' + t.ticketNumber + ' (التكلفة 0 ج.م)');
      }
      E.saveDB(E.db);
      paint();
    }

    function openRejectModal(t) {
      var html = '<form id="rej-form">' +
        '<div class="panel" style="margin-bottom:12px;"><strong>' + esc(t.ticketNumber) + '</strong> — ' + esc(t.customerName) + '<div class="muted-text" style="font-size:12px;">' + esc(t.deviceType + ' ' + t.model) + '</div></div>' +
        '<div class="form-group"><label class="form-label">سبب الرفض</label><textarea class="textarea" rows="2" id="rej-reason-inp" placeholder="مثال: العميل رفض التكلفة / تلف بالبوردة..."></textarea></div>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input type="checkbox" id="rej-ret-chk"> <span>استلم العميل الجهاز بالفعل</span></label>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-danger">تأكيد الرفض والنقل</button></div>' +
        '</form>';
      E.openModal('تحويل التذكرة لقسم الرفض', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#rej-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var reason = m.querySelector('#rej-reason-inp').value.trim() || 'رفض صيانة بدون سبب محدد';
          var returned = Boolean(m.querySelector('#rej-ret-chk').checked);
          E.db.tickets = E.db.tickets.map(function (x) {
            return x.id === t.id ? Object.assign({}, x, {
              rejected: true,
              rejectedReason: reason,
              rejectedDate: E.todayISO(),
              returnedToCustomer: returned
            }) : x;
          });
          E.saveDB(E.db);
          E.closeModal();
          E.toast('success', 'تم نقل التذكرة إلى قسم الرفض وإخفاؤها من هنا');
          paint();
        });
      });
    }

    function paint() {
      var rows = getFiltered();
      var totalCost = rows.reduce(function (s, t) { return s + (Number(t.cost) || 0); }, 0);

      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">تذاكر الصيانة</h1>' +
        '<p class="section-sub">السجلات: ' + rows.length + ' · مجموع التكاليف: <strong style="color:var(--primary)">' + esc(fmt(totalCost)) + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('tickets') + '<button type="button" id="add-tkt-btn" class="btn btn-primary">+ إضافة تذكرة</button></div></div>' +
        '<div class="panel filter-bar"><input id="tkt-search" class="input flex-1" placeholder="بحث برقم التذكرة، العميل، الهاتف، الموديل، العطل..." value="' + esc(state.search) + '">' +
        '<select id="tkt-status-filter" class="select" style="width:auto;min-width:160px;"><option value="الكل">كل الحالات</option>' +
        STATUSES.map(function (s) { return '<option value="' + esc(s) + '"' + (state.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>رقم التذكرة</th><th>العميل والهاتف</th><th>الجهاز</th><th>العطل</th><th>الحالة</th><th>التكلفة</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (t) {
          var receiveAction = !t.postedToIncome
            ? '<button type="button" class="btn btn-success btn-sm" data-receive="' + esc(t.id) + '" title="تم الاستلام — إضافة المبلغ للدخل تلقائياً">✅ تم الاستلام</button>'
            : '<span style="font-size:11px;font-weight:700;color:var(--income);">✓ تم الاستلام</span>';
          return '<tr><td style="color:var(--primary);font-weight:700;">' + esc(t.ticketNumber) + '</td>' +
            '<td><strong>' + esc(t.customerName) + '</strong>' + (t.customerPhone ? '<div style="font-size:11px;color:var(--primary);" class="tabular-nums">📞 ' + esc(t.customerPhone) + '</div>' : '<div class="muted-text" style="font-size:11px;">بدون رقم هاتف</div>') + '</td>' +
            '<td>' + esc(t.deviceType) + (t.model ? '<div class="muted-text" style="font-size:11px;">' + esc(t.model) + '</div>' : '') + '</td>' +
            '<td>' + esc(t.issue) + (t.notes ? '<div class="muted-text" style="font-size:11px;">' + esc(t.notes) + '</div>' : '') + '</td>' +
            '<td><strong>' + esc(t.status) + '</strong></td><td class="tabular-nums"><strong>' + esc(fmt(t.cost)) + '</strong></td><td>' + esc(t.date) + '</td>' +
            '<td><div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' + receiveAction + '<button type="button" class="btn btn-danger btn-sm" data-reject="' + esc(t.id) + '" title="تحويل لقسم الرفض">🚫 رفض</button><button type="button" class="icon-btn" data-edit="' + esc(t.id) + '" title="تعديل">✏️</button><button type="button" class="icon-btn" data-del="' + esc(t.id) + '" title="حذف">🗑️</button></div></td></tr>';
        }).join('') : '<tr><td colspan="8" style="text-align:center;" class="muted-text">لا توجد تذاكر مطابقة</td></tr>') +
        '</tbody></table></div>';

      root.querySelector('#add-tkt-btn').addEventListener('click', function () { openForm(null); });
      var sInput = root.querySelector('#tkt-search');
      sInput.addEventListener('input', function () { state.search = sInput.value; paint(); });
      var stSel = root.querySelector('#tkt-status-filter');
      stSel.addEventListener('change', function () { state.status = stSel.value; paint(); });

      root.querySelectorAll('[data-receive]').forEach(function (b) {
        b.addEventListener('click', function () {
          var found = E.db.tickets.find(function (x) { return x.id === b.getAttribute('data-receive'); });
          if (found) receiveTicket(found);
        });
      });
      root.querySelectorAll('[data-reject]').forEach(function (b) {
        b.addEventListener('click', function () {
          var found = E.db.tickets.find(function (x) { return x.id === b.getAttribute('data-reject'); });
          if (found) openRejectModal(found);
        });
      });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var found = E.db.tickets.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (found) openForm(found);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف تذكرة', 'هل أنت متأكد من حذف هذه التذكرة؟', function () {
            E.db.tickets = E.db.tickets.filter(function (x) { return x.id !== id; });
            E.saveDB(E.db);
            E.toast('success', 'تم حذف التذكرة');
            paint();
          });
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getFiltered();
        var tot = cur.reduce(function (s, t) { return s + (Number(t.cost) || 0); }, 0);
        return {
          title: 'تقرير تذاكر الصيانة',
          filenameBase: 'elgenius_tickets',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'ticketNumber', label: 'رقم التذكرة' },
            { key: 'customerName', label: 'العميل' },
            { key: 'customerPhone', label: 'هاتف العميل' },
            { key: 'deviceType', label: 'النوع' },
            { key: 'model', label: 'الموديل' },
            { key: 'issue', label: 'العطل' },
            { key: 'status', label: 'الحالة' },
            { key: 'cost', label: 'التكلفة' },
            { key: 'date', label: 'التاريخ' }
          ],
          rows: cur.map(function (t) {
            return Object.assign({}, t, {
              customerPhone: t.customerPhone || '—',
              cost: fmt(t.cost)
            });
          }),
          totalsLabel: 'مجموع تكاليف التذاكر',
          totalsValue: fmt(tot)
        };
      });
    }

    paint();
  }

  E.renderTickets = renderTickets;
})(window);
