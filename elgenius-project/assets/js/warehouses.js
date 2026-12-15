(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});

  var TX_TYPES = {
    taken_from: { label: 'أخدت منه بضاعة', shortLabel: 'أخدت منه', isGoods: true, color: '#f59e0b' },
    given_to: { label: 'أخد مني بضاعة', shortLabel: 'أخد مني', isGoods: true, color: '#38bdf8' },
    paid_to: { label: 'دفعت له فلوس', shortLabel: 'دفعت له', isGoods: false, color: '#10b981' },
    received_from: { label: 'استلمت منه فلوس', shortLabel: 'استلمت منه', isGoods: false, color: '#a855f7' }
  };

  function calcSummary(wh, allTxs) {
    var opening = Number(wh.openingBalance) || 0;
    var takenValue = 0;
    var givenValue = 0;
    var paidToThem = 0;
    var receivedFromThem = 0;
    var txCount = 0;

    allTxs.forEach(function (tx) {
      if (tx.warehouseId !== wh.id) return;
      txCount += 1;
      var total = Number(tx.total) || 0;
      if (tx.type === 'taken_from') takenValue += total;
      else if (tx.type === 'given_to') givenValue += total;
      else if (tx.type === 'paid_to') paidToThem += total;
      else if (tx.type === 'received_from') receivedFromThem += total;
    });

    var netBalance = opening + (takenValue - paidToThem) - (givenValue - receivedFromThem);
    return {
      takenValue: takenValue,
      givenValue: givenValue,
      paidToThem: paidToThem,
      receivedFromThem: receivedFromThem,
      netBalance: netBalance,
      txCount: txCount
    };
  }

  function formatBalanceText(net) {
    var abs = Math.abs(net);
    if (abs < 0.01) return 'الحساب متصفر (0)';
    return net > 0 ? 'عليا له ' + E.formatMoney(abs) : 'عاوز منه ' + E.formatMoney(abs);
  }

  function renderWarehouses(root) {
    var esc = E.esc;
    var fmt = E.formatMoney;
    if (!Array.isArray(E.db.warehouses)) E.db.warehouses = [];
    if (!Array.isArray(E.db.warehouseTxs)) E.db.warehouseTxs = [];

    var state = {
      selectedId: (E.db.warehouses[0] && E.db.warehouses[0].id) || '',
      search: '',
      balanceFilter: 'all',
      txFilter: 'all',
      detailTab: 'ledger',
      quickType: 'taken_from',
      quickItem: '',
      quickQty: '1',
      quickPrice: '',
      quickNotes: '',
      quickDate: E.todayISO()
    };

    function openWarehouseModal(wh) {
      var isEdit = Boolean(wh);
      var html = '<form id="wh-form">' +
        '<div class="form-group"><label class="form-label">اسم المخزن / المورد</label><input class="input" name="name" required value="' + esc(isEdit ? wh.name : '') + '" placeholder="مثال: مخزن البدر للاستيراد"></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">رقم الهاتف</label><input class="input" type="tel" name="phone" value="' + esc(isEdit ? (wh.phone || '') : '') + '" placeholder="010xxxxxxxx"></div>' +
        '<div class="form-group"><label class="form-label">العنوان / المول</label><input class="input" name="location" value="' + esc(isEdit ? (wh.location || '') : '') + '" placeholder="مول البستان..."></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">رصيد افتتاحي (+ عليا له / - عاوز منه)</label><input class="input" type="number" step="any" name="openingBalance" value="' + esc(isEdit ? (wh.openingBalance || 0) : 0) + '"></div>' +
        '<div class="form-group"><label class="form-label">ملاحظات</label><textarea class="textarea" rows="2" name="notes">' + esc(isEdit ? (wh.notes || '') : '') + '</textarea></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">حفظ المخزن</button></div>' +
        '</form>';

      E.openModal(isEdit ? 'تعديل بيانات المخزن' : 'إضافة مخزن / تاجر جديد', html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#wh-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var name = String(fd.get('name')).trim();
          if (!name) return E.toast('error', 'أدخل اسم المخزن');
          var data = {
            id: isEdit ? wh.id : E.uid('wh'),
            name: name,
            phone: String(fd.get('phone')).trim(),
            location: String(fd.get('location')).trim(),
            openingBalance: Number(fd.get('openingBalance')) || 0,
            notes: String(fd.get('notes')).trim(),
            createdAt: isEdit ? wh.createdAt : Date.now()
          };
          if (isEdit) {
            E.db.warehouses = E.db.warehouses.map(function (w) { return w.id === wh.id ? data : w; });
            E.toast('success', 'تم تحديث بيانات المخزن');
          } else {
            E.db.warehouses.push(data);
            state.selectedId = data.id;
            E.toast('success', 'تمت إضافة المخزن بنجاح');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function openSettleModal(wh, net) {
      var abs = Math.abs(net);
      if (abs < 0.01) return E.toast('success', 'حساب هذا المخزن متصفر بالفعل');
      var isOweThem = net > 0;
      var html = '<form id="wh-settle-form">' +
        '<div class="panel" style="margin-bottom:12px;">' +
        '<div class="muted-text" style="font-size:12px;">' + (isOweThem ? 'أنت تدفع للمخزن لتصفية حسابه:' : 'أنت تستلم من المخزن لتصفية حسابك:') + '</div>' +
        '<div style="font-size:20px;font-weight:800;margin-top:4px;color:' + (isOweThem ? '#fbbf24' : '#38bdf8') + ';">' + esc(fmt(abs)) + '</div>' +
        '</div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">المبلغ المدفوع / المستلم</label><input class="input" type="number" step="any" min="0.01" name="amount" required value="' + esc(abs) + '"></div>' +
        '<div class="form-group"><label class="form-label">التاريخ</label><input class="input" type="date" name="date" required value="' + esc(E.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">ملاحظات</label><input class="input" name="notes" value="تصفية / سداد حساب"></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-success">تسجيل الحركة</button></div>' +
        '</form>';
      E.openModal('تسوية حساب: ' + wh.name, html, function (m) {
        m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        m.querySelector('#wh-settle-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var amount = Math.max(0, Number(fd.get('amount')) || 0);
          if (amount <= 0) return;
          E.db.warehouseTxs.unshift({
            id: E.uid('wtx'),
            warehouseId: wh.id,
            type: isOweThem ? 'paid_to' : 'received_from',
            itemName: isOweThem ? 'سداد نقدي للمخزن' : 'تحصيل نقدي من المخزن',
            quantity: 1,
            unitPrice: amount,
            total: amount,
            date: String(fd.get('date')) || E.todayISO(),
            notes: String(fd.get('notes')).trim(),
            createdAt: Date.now()
          });
          E.saveDB(E.db);
          E.closeModal();
          E.toast('success', 'تم تسجيل التسوية المالية بنجاح');
          paint();
        });
      });
    }

    function paint() {
      var warehouses = E.db.warehouses;
      var txs = E.db.warehouseTxs;
      if (!warehouses.find(function (w) { return w.id === state.selectedId; })) {
        state.selectedId = (warehouses[0] && warehouses[0].id) || '';
      }

      var totalOweThem = 0;
      var totalTheyOweMe = 0;
      var summaries = {};
      warehouses.forEach(function (w) {
        var s = calcSummary(w, txs);
        summaries[w.id] = s;
        if (s.netBalance > 0) totalOweThem += s.netBalance;
        else if (s.netBalance < 0) totalTheyOweMe += Math.abs(s.netBalance);
      });
      var netAll = totalTheyOweMe - totalOweThem;

      var q = state.search.trim().toLowerCase();
      var visibleWh = warehouses.filter(function (w) {
        var s = summaries[w.id];
        if (state.balanceFilter === 'owe_them' && s.netBalance <= 0.01) return false;
        if (state.balanceFilter === 'owe_me' && s.netBalance >= -0.01) return false;
        if (state.balanceFilter === 'settled' && Math.abs(s.netBalance) >= 0.01) return false;
        if (!q) return true;
        return (w.name + ' ' + (w.phone || '') + ' ' + (w.location || '')).toLowerCase().indexOf(q) !== -1;
      });

      var activeWh = warehouses.find(function (w) { return w.id === state.selectedId; }) || null;
      var activeSum = activeWh ? summaries[activeWh.id] : null;

      // Running statement rows
      var whTxsAsc = activeWh ? txs.filter(function (t) { return t.warehouseId === activeWh.id; }).slice().sort(function (a, b) {
        var da = a.date ? new Date(a.date).getTime() : 0;
        var db = b.date ? new Date(b.date).getTime() : 0;
        if (da !== db) return da - db;
        return (a.createdAt || 0) - (b.createdAt || 0);
      }) : [];

      var running = activeWh ? (Number(activeWh.openingBalance) || 0) : 0;
      var stmtRows = whTxsAsc.map(function (tx) {
        var tot = Number(tx.total) || 0;
        if (tx.type === 'taken_from') running += tot;
        else if (tx.type === 'paid_to') running -= tot;
        else if (tx.type === 'given_to') running -= tot;
        else if (tx.type === 'received_from') running += tot;
        return Object.assign({}, tx, { runningBalance: running });
      }).reverse();

      var filteredTxs = state.txFilter === 'all' ? stmtRows : stmtRows.filter(function (t) { return t.type === state.txFilter; });

      // Item aggregation
      var itemMap = {};
      whTxsAsc.forEach(function (tx) {
        if (tx.type !== 'taken_from' && tx.type !== 'given_to') return;
        var key = String(tx.itemName || 'صنف غير مسمى').trim();
        if (!itemMap[key]) itemMap[key] = { name: key, takenQty: 0, takenVal: 0, givenQty: 0, givenVal: 0 };
        if (tx.type === 'taken_from') {
          itemMap[key].takenQty += Number(tx.quantity) || 0;
          itemMap[key].takenVal += Number(tx.total) || 0;
        } else {
          itemMap[key].givenQty += Number(tx.quantity) || 0;
          itemMap[key].givenVal += Number(tx.total) || 0;
        }
      });
      var itemSummary = Object.keys(itemMap).map(function (k) { return itemMap[k]; });

      var isGoodsQuick = TX_TYPES[state.quickType].isGoods;

      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">إدارة المخازن والحسابات المتبادلة</h1>' +
        '<p class="section-sub">اعرف لكل مخزن: أخدت منه إيه، أخد منك إيه، حسابه معاك كام أو عاوز منه كام في شاشة واحدة</p></div>' +
        '<div class="section-actions">' + (activeWh ? E.renderExportDropdown('wh') : '') +
        '<button type="button" id="wh-add-btn" class="btn btn-primary">+ مخزن جديد</button></div></div>' +

        // 3 Global KPI Cards
        '<div class="stats-grid" style="grid-template-columns:repeat(3,1fr);">' +
        '<div class="panel" style="margin:0;border-color:rgba(245,158,11,0.35);"><span class="stat-label">عليا للمخازن (حسابهم معايا)</span><div class="stat-value" style="color:#fbbf24;">' + esc(fmt(totalOweThem)) + '</div></div>' +
        '<div class="panel" style="margin:0;border-color:rgba(56,189,248,0.35);"><span class="stat-label">أنا عاوز من المخازن (لي عندهم)</span><div class="stat-value" style="color:#38bdf8;">' + esc(fmt(totalTheyOweMe)) + '</div></div>' +
        '<div class="panel" style="margin:0;"><span class="stat-label">صافي الموقف مع كل المخازن</span><div class="stat-value" style="color:' + (netAll >= 0 ? '#10b981' : '#f87171') + ';">' + (Math.abs(netAll) < 0.01 ? 'متوازن (0)' : (netAll > 0 ? 'صافي لي ' : 'صافي عليا ') + esc(fmt(Math.abs(netAll)))) + '</div></div>' +
        '</div>' +

        // Split Workspace
        '<div style="display:grid;grid-template-columns:300px 1fr;gap:16px;margin-top:16px;align-items:start;" class="wh-split">' +

        // Directory Panel
        '<div class="panel" style="margin:0;padding:12px;">' +
        '<input id="wh-search" class="input" placeholder="ابحث عن مخزن..." value="' + esc(state.search) + '" style="margin-bottom:8px;">' +
        '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px;">' +
        [['all', 'الكل'], ['owe_them', 'عليا له'], ['owe_me', 'عاوز منه'], ['settled', 'متصفر']].map(function (f) {
          return '<button type="button" class="btn btn-sm ' + (state.balanceFilter === f[0] ? 'btn-primary' : 'btn-outline') + '" data-wh-f="' + f[0] + '">' + f[1] + '</button>';
        }).join('') +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;max-height:540px;overflow-y:auto;">' +
        (visibleWh.length ? visibleWh.map(function (w) {
          var s = summaries[w.id];
          var isSel = w.id === state.selectedId;
          var balColor = Math.abs(s.netBalance) < 0.01 ? '#10b981' : (s.netBalance > 0 ? '#fbbf24' : '#38bdf8');
          return '<button type="button" data-wh-pick="' + esc(w.id) + '" style="text-align:right;width:100%;padding:10px;border-radius:10px;border:1px solid ' + (isSel ? 'var(--primary)' : 'var(--border-subtle)') + ';background:' + (isSel ? 'rgba(6,182,212,0.1)' : 'var(--bg-panel-alt)') + ';color:var(--text-main);cursor:pointer;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><strong>' + esc(w.name) + '</strong><span class="muted-text" style="font-size:11px;">' + s.txCount + ' حركة</span></div>' +
            (w.location ? '<div class="muted-text" style="font-size:11px;margin-top:2px;">📍 ' + esc(w.location) + '</div>' : '') +
            '<div style="font-size:12px;font-weight:800;margin-top:5px;color:' + balColor + ';" class="tabular-nums">' + esc(formatBalanceText(s.netBalance)) + '</div>' +
            '</button>';
        }).join('') : '<div class="muted-text" style="text-align:center;padding:18px;font-size:12px;">لا توجد مخازن</div>') +
        '</div></div>' +

        // Detail Workspace
        '<div>' +
        (!activeWh ? '<div class="panel" style="text-align:center;padding:40px;" class="muted-text">اختر مخزناً أو أضف مخزناً جديداً</div>' :
          // Warehouse Header & 5 Boxes
          '<div class="panel">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-start;">' +
          '<div><h2 style="margin:0;font-size:20px;font-weight:800;">🏬 ' + esc(activeWh.name) + '</h2>' +
          '<div class="muted-text" style="font-size:12px;margin-top:4px;">' + (activeWh.phone ? '📞 ' + esc(activeWh.phone) + ' · ' : '') + (activeWh.location ? '📍 ' + esc(activeWh.location) : '') + '</div>' +
          (activeWh.notes ? '<div class="muted-text" style="font-size:12px;margin-top:4px;">' + esc(activeWh.notes) + '</div>' : '') + '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" id="wh-settle-btn" class="btn btn-success btn-sm">💰 تصفية / سداد</button>' +
          '<button type="button" id="wh-edit-btn" class="btn btn-outline btn-sm">✏️ تعديل</button>' +
          '<button type="button" id="wh-del-btn" class="btn btn-danger btn-sm">🗑️ حذف</button>' +
          '</div></div>' +
          '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:14px;">' +
          '<div style="padding:10px;border-radius:10px;background:var(--bg-panel-alt);border:1px solid var(--border-subtle);"><div class="muted-text" style="font-size:11px;">بضاعة أخدتها</div><div class="tabular-nums" style="font-weight:800;color:#fbbf24;">' + esc(fmt(activeSum.takenValue)) + '</div></div>' +
          '<div style="padding:10px;border-radius:10px;background:var(--bg-panel-alt);border:1px solid var(--border-subtle);"><div class="muted-text" style="font-size:11px;">دفعت له</div><div class="tabular-nums" style="font-weight:800;color:#10b981;">' + esc(fmt(activeSum.paidToThem)) + '</div></div>' +
          '<div style="padding:10px;border-radius:10px;background:var(--bg-panel-alt);border:1px solid var(--border-subtle);"><div class="muted-text" style="font-size:11px;">بضاعة أخدها</div><div class="tabular-nums" style="font-weight:800;color:#38bdf8;">' + esc(fmt(activeSum.givenValue)) + '</div></div>' +
          '<div style="padding:10px;border-radius:10px;background:var(--bg-panel-alt);border:1px solid var(--border-subtle);"><div class="muted-text" style="font-size:11px;">استلمت منه</div><div class="tabular-nums" style="font-weight:800;color:#c084fc;">' + esc(fmt(activeSum.receivedFromThem)) + '</div></div>' +
          '<div style="padding:10px;border-radius:10px;background:rgba(6,182,212,0.08);border:1px solid var(--primary);"><div class="muted-text" style="font-size:11px;">الرصيد الصافي</div><div class="tabular-nums" style="font-weight:800;color:' + (Math.abs(activeSum.netBalance) < 0.01 ? '#10b981' : (activeSum.netBalance > 0 ? '#fbbf24' : '#38bdf8')) + ';">' + esc(formatBalanceText(activeSum.netBalance)) + '</div></div>' +
          '</div></div>' +

          // Inline Quick Entry Bar
          '<form id="wh-quick-form" class="panel">' +
          '<div style="font-weight:800;font-size:13px;margin-bottom:10px;">⚡ تسجيل حركة جديدة فوراً</div>' +
          '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;">' +
          Object.keys(TX_TYPES).map(function (k) {
            var meta = TX_TYPES[k];
            var active = state.quickType === k;
            return '<button type="button" data-qtype="' + k + '" class="btn btn-sm ' + (active ? 'btn-primary' : 'btn-outline') + '" style="justify-content:center;">' + meta.label + '</button>';
          }).join('') +
          '</div>' +
          '<div style="display:grid;grid-template-columns:2fr 85px 120px 135px 1.2fr auto;gap:8px;align-items:end;">' +
          '<div><label class="form-label">' + (isGoodsQuick ? 'الصنف / البضاعة' : 'بيان الدفع / التحصيل') + '</label><input id="q-item" class="input" value="' + esc(state.quickItem) + '" placeholder="' + (isGoodsQuick ? 'مثال: شاشة 15.6 / لابتوب' : 'دفعة نقدية من الحساب') + '"></div>' +
          '<div><label class="form-label">الكمية</label><input id="q-qty" class="input" type="number" step="any" min="0" value="' + esc(state.quickQty) + '" ' + (isGoodsQuick ? '' : 'disabled') + '></div>' +
          '<div><label class="form-label">' + (isGoodsQuick ? 'سعر الوحدة' : 'المبلغ') + '</label><input id="q-price" class="input" type="number" step="any" min="0" value="' + esc(state.quickPrice) + '" placeholder="0"></div>' +
          '<div><label class="form-label">التاريخ</label><input id="q-date" class="input" type="date" value="' + esc(state.quickDate) + '"></div>' +
          '<div><label class="form-label">ملاحظة</label><input id="q-notes" class="input" value="' + esc(state.quickNotes) + '" placeholder="اختياري"></div>' +
          '<button type="submit" class="btn btn-primary">+ تسجيل</button>' +
          '</div></form>' +

          // Ledger / Items Tabs
          '<div class="panel" style="padding:0;overflow:hidden;">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;background:var(--bg-panel-alt);border-bottom:1px solid var(--border-subtle);">' +
          '<div style="display:flex;gap:6px;">' +
          '<button type="button" data-dtab="ledger" class="btn btn-sm ' + (state.detailTab === 'ledger' ? 'btn-primary' : 'btn-outline') + '">📒 كشف الحساب التفصيلي (' + stmtRows.length + ')</button>' +
          '<button type="button" data-dtab="items" class="btn btn-sm ' + (state.detailTab === 'items' ? 'btn-primary' : 'btn-outline') + '">📦 ملخص الأصناف المتبادلة (' + itemSummary.length + ')</button>' +
          '</div>' +
          (state.detailTab === 'ledger' ? '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
            [['all', 'الكل'], ['taken_from', 'أخدت منه'], ['given_to', 'أخد مني'], ['paid_to', 'دفعت له'], ['received_from', 'استلمت منه']].map(function (tf) {
              return '<button type="button" data-txf="' + tf[0] + '" class="btn btn-sm ' + (state.txFilter === tf[0] ? 'btn-primary' : 'btn-outline') + '">' + tf[1] + '</button>';
            }).join('') +
            '</div>' : '') +
          '</div>' +
          (state.detailTab === 'ledger' ?
            '<div class="table-wrap" style="border:0;border-radius:0;"><table class="data-table"><thead><tr><th>التاريخ</th><th>الحركة</th><th>البند / الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th>الرصيد بعد الحركة</th><th>حذف</th></tr></thead><tbody>' +
            (filteredTxs.length ? filteredTxs.map(function (tx) {
              var m = TX_TYPES[tx.type] || TX_TYPES.taken_from;
              return '<tr><td>' + esc(tx.date) + '</td><td style="font-weight:700;color:' + m.color + ';">' + esc(m.shortLabel) + '</td>' +
                '<td><strong>' + esc(tx.itemName) + '</strong>' + (tx.notes ? '<div class="muted-text" style="font-size:11px;">' + esc(tx.notes) + '</div>' : '') + '</td>' +
                '<td class="tabular-nums">' + (m.isGoods ? tx.quantity : '—') + '</td><td class="tabular-nums">' + (m.isGoods ? esc(fmt(tx.unitPrice)) : '—') + '</td>' +
                '<td class="tabular-nums" style="font-weight:800;">' + esc(fmt(tx.total)) + '</td>' +
                '<td class="tabular-nums" style="font-weight:700;color:' + (Math.abs(tx.runningBalance) < 0.01 ? '#10b981' : (tx.runningBalance > 0 ? '#fbbf24' : '#38bdf8')) + ';">' + esc(formatBalanceText(tx.runningBalance)) + '</td>' +
                '<td><button type="button" class="icon-btn" data-del-tx="' + esc(tx.id) + '">🗑️</button></td></tr>';
            }).join('') : '<tr><td colspan="8" style="text-align:center;" class="muted-text">لا توجد حركات مسجلة</td></tr>') +
            '</tbody></table></div>'
          :
            '<div class="table-wrap" style="border:0;border-radius:0;"><table class="data-table"><thead><tr><th>اسم الصنف</th><th>أخدت منه (كمية)</th><th>قيمة ما أخدت</th><th>أخد مني (كمية)</th><th>قيمة ما أخد</th><th>صافي الكمية</th></tr></thead><tbody>' +
            (itemSummary.length ? itemSummary.map(function (it) {
              var diff = it.takenQty - it.givenQty;
              return '<tr><td><strong>' + esc(it.name) + '</strong></td><td class="tabular-nums" style="color:#fbbf24;">' + it.takenQty + '</td><td class="tabular-nums">' + esc(fmt(it.takenVal)) + '</td>' +
                '<td class="tabular-nums" style="color:#38bdf8;">' + it.givenQty + '</td><td class="tabular-nums">' + esc(fmt(it.givenVal)) + '</td>' +
                '<td class="tabular-nums" style="font-weight:700;">' + (diff === 0 ? 'متوازن' : (diff > 0 ? '+' + diff + ' لك عندي' : diff + ' لي عندك')) + '</td></tr>';
            }).join('') : '<tr><td colspan="6" style="text-align:center;" class="muted-text">لا توجد أصناف مسجلة بعد</td></tr>') +
            '</tbody></table></div>'
          ) +
          '</div>'
        ) +
        '</div></div>';

      root.querySelector('#wh-add-btn').addEventListener('click', function () { openWarehouseModal(null); });
      root.querySelector('#wh-search').addEventListener('input', function (e) { state.search = e.target.value; paint(); });
      root.querySelectorAll('[data-wh-f]').forEach(function (b) {
        b.addEventListener('click', function () { state.balanceFilter = b.getAttribute('data-wh-f'); paint(); });
      });
      root.querySelectorAll('[data-wh-pick]').forEach(function (b) {
        b.addEventListener('click', function () { state.selectedId = b.getAttribute('data-wh-pick'); paint(); });
      });

      if (activeWh) {
        root.querySelector('#wh-settle-btn').addEventListener('click', function () { openSettleModal(activeWh, activeSum.netBalance); });
        root.querySelector('#wh-edit-btn').addEventListener('click', function () { openWarehouseModal(activeWh); });
        root.querySelector('#wh-del-btn').addEventListener('click', function () {
          E.confirm('حذف المخزن', 'سيتم حذف المخزن "' + activeWh.name + '" وجميع حركاته. هل أنت متأكد؟', function () {
            E.db.warehouses = E.db.warehouses.filter(function (w) { return w.id !== activeWh.id; });
            E.db.warehouseTxs = E.db.warehouseTxs.filter(function (t) { return t.warehouseId !== activeWh.id; });
            E.saveDB(E.db);
            E.toast('success', 'تم حذف المخزن');
            paint();
          });
        });

        root.querySelectorAll('[data-qtype]').forEach(function (b) {
          b.addEventListener('click', function () {
            state.quickType = b.getAttribute('data-qtype');
            if (!TX_TYPES[state.quickType].isGoods) state.quickQty = '1';
            paint();
          });
        });

        root.querySelector('#q-item').addEventListener('input', function (e) { state.quickItem = e.target.value; });
        root.querySelector('#q-qty').addEventListener('input', function (e) { state.quickQty = e.target.value; });
        root.querySelector('#q-price').addEventListener('input', function (e) { state.quickPrice = e.target.value; });
        root.querySelector('#q-date').addEventListener('change', function (e) { state.quickDate = e.target.value; });
        root.querySelector('#q-notes').addEventListener('input', function (e) { state.quickNotes = e.target.value; });

        root.querySelector('#wh-quick-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var meta = TX_TYPES[state.quickType];
          var item = state.quickItem.trim() || (meta.isGoods ? '' : meta.label);
          if (!item) return E.toast('error', 'اكتب اسم الصنف أولاً');
          var qty = meta.isGoods ? Math.max(0.01, Number(state.quickQty) || 1) : 1;
          var price = Math.max(0, Number(state.quickPrice) || 0);
          var total = Number((qty * price).toFixed(2));
          if (total <= 0) return E.toast('error', 'أدخل السعر أو المبلغ');

          E.db.warehouseTxs.unshift({
            id: E.uid('wtx'),
            warehouseId: activeWh.id,
            type: state.quickType,
            itemName: item,
            quantity: qty,
            unitPrice: price,
            total: total,
            date: state.quickDate || E.todayISO(),
            notes: state.quickNotes.trim(),
            createdAt: Date.now()
          });
          E.saveDB(E.db);
          state.quickItem = '';
          state.quickQty = '1';
          state.quickPrice = '';
          state.quickNotes = '';
          E.toast('success', 'تم تسجيل الحركة: ' + meta.label);
          paint();
        });

        root.querySelectorAll('[data-dtab]').forEach(function (b) {
          b.addEventListener('click', function () { state.detailTab = b.getAttribute('data-dtab'); paint(); });
        });
        root.querySelectorAll('[data-txf]').forEach(function (b) {
          b.addEventListener('click', function () { state.txFilter = b.getAttribute('data-txf'); paint(); });
        });
        root.querySelectorAll('[data-del-tx]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.getAttribute('data-del-tx');
            E.confirm('حذف حركة', 'هل تريد حذف هذه الحركة من كشف حساب المخزن؟', function () {
              E.db.warehouseTxs = E.db.warehouseTxs.filter(function (t) { return t.id !== id; });
              E.saveDB(E.db);
              E.toast('success', 'تم حذف الحركة');
              paint();
            });
          });
        });

        E.bindExportDropdown(root, function () {
          return {
            title: 'كشف حساب مخزن: ' + activeWh.name,
            filenameBase: 'elgenius_warehouse_' + activeWh.name.replace(/\s+/g, '_'),
            watermark: E.db.settings.printWatermark,
            columns: [
              { key: 'date', label: 'التاريخ' },
              { key: 'typeLabel', label: 'نوع الحركة' },
              { key: 'itemName', label: 'الصنف / البيان' },
              { key: 'quantity', label: 'الكمية' },
              { key: 'unitPrice', label: 'سعر الوحدة' },
              { key: 'total', label: 'الإجمالي' },
              { key: 'running', label: 'الرصيد بعد الحركة' }
            ],
            rows: filteredTxs.map(function (tx) {
              var m = TX_TYPES[tx.type] || TX_TYPES.taken_from;
              return {
                date: tx.date,
                typeLabel: m.label,
                itemName: tx.itemName,
                quantity: m.isGoods ? tx.quantity : '—',
                unitPrice: m.isGoods ? fmt(tx.unitPrice) : '—',
                total: fmt(tx.total),
                running: formatBalanceText(tx.runningBalance)
              };
            }),
            totalsLabel: 'الرصيد النهائي للمخزن',
            totalsValue: formatBalanceText(activeSum.netBalance)
          };
        });
      }
    }

    paint();
  }

  E.renderWarehouses = renderWarehouses;
})(window);
