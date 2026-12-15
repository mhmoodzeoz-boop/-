(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});

  function renderDashboard(root) {
    var db = E.db;
    var esc = E.esc;
    var fmt = E.formatMoney;

    var repairTickets = db.tickets.filter(function (t) { return !t.rejected; });
    var activeTickets = repairTickets.filter(function (t) { return t.status !== 'تم التسليم'; }).length;
    var doneTickets = repairTickets.filter(function (t) { return t.status === 'تم التسليم'; }).length;
    var openTasksCount = (db.tasks || []).filter(function (t) { return t.status !== 'تمت'; }).length;
    var lowParts = db.parts.filter(function (p) { return p.quantity <= p.alertThreshold; }).length;
    var totalIncome = db.income.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
    var totalExpenses = db.expenses.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
    var pendingAdvances = db.advances.filter(function (a) { return a.status === 'معلقة'; }).reduce(function (s, a) { return s + (Number(a.amount) || 0); }, 0);
    var netProfit = totalIncome - totalExpenses;

    var maxBar = Math.max(totalIncome, totalExpenses, pendingAdvances, 1);
    var incH = Math.max(5, Math.round((totalIncome / maxBar) * 100));
    var expH = Math.max(5, Math.round((totalExpenses / maxBar) * 100));
    var advH = Math.max(5, Math.round((pendingAdvances / maxBar) * 100));

    var cards = [
      { label: 'تذاكر نشطة', val: activeTickets, color: 'var(--primary)', sec: 'tickets' },
      { label: 'تذاكر مكتملة', val: doneTickets, color: 'var(--income)', sec: 'tickets' },
      { label: 'مهمات قيد التنفيذ', val: openTasksCount, color: '#38bdf8', sec: 'tasks' },
      { label: 'قطع غيار منخفضة', val: lowParts, color: lowParts > 0 ? 'var(--warning)' : 'var(--text-muted)', sec: 'parts' },
      { label: 'إجمالي الدخل', val: fmt(totalIncome), color: 'var(--income)', sec: 'income' },
      { label: 'إجمالي المصروفات', val: fmt(totalExpenses), color: 'var(--expense)', sec: 'expenses' },
      { label: 'سلف معلقة', val: fmt(pendingAdvances), color: 'var(--warning)', sec: 'advances' },
      { label: 'صافي الربح', val: fmt(netProfit), color: netProfit >= 0 ? 'var(--income)' : 'var(--expense)', sec: 'income' }
    ];

    var recentRows = E.sortByDateDesc(repairTickets).slice(0, 5).map(function (t) {
      return '<tr><td>' + esc(t.ticketNumber) + '</td><td>' + esc(t.customerName) + '</td><td>' + esc(t.model || t.deviceType) + '</td><td>' + esc(t.status) + '</td><td class="tabular-nums">' + esc(fmt(t.cost)) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="text-align:center;" class="muted-text">لا توجد تذاكر مسجلة</td></tr>';

    root.innerHTML =
      '<div class="section-head"><div><h1 class="section-title">لوحة التحكم</h1><p class="section-sub">ملخص الأداء المالي والتشغيلي</p></div>' +
      '<div class="section-actions">' + E.renderExportDropdown('dash') + '</div></div>' +
      '<div class="stats-grid">' +
      cards.map(function (c, i) {
        return '<button type="button" class="stat-card stagger-item" style="animation-delay:' + (i * 40) + 'ms" data-nav="' + c.sec + '">' +
          '<span class="stat-label">' + esc(c.label) + '</span>' +
          '<div class="stat-value" style="color:' + c.color + '">' + esc(c.val) + '</div></button>';
      }).join('') +
      '</div>' +
      '<div class="two-col-grid">' +
      '<div class="panel"><h2 style="margin:0 0 12px;font-size:16px;">المقارنة المالية (الدخل / المصروفات / السلف)</h2>' +
      '<div class="chart-bars">' +
      '<div class="chart-col"><span class="tabular-nums" style="font-size:12px;color:var(--income);">' + esc(fmt(totalIncome)) + '</span><div class="chart-track"><div class="chart-fill" style="height:' + incH + '%;background:var(--income);"></div></div><span style="font-size:13px;font-weight:700;">الدخل</span></div>' +
      '<div class="chart-col"><span class="tabular-nums" style="font-size:12px;color:var(--expense);">' + esc(fmt(totalExpenses)) + '</span><div class="chart-track"><div class="chart-fill" style="height:' + expH + '%;background:var(--expense);"></div></div><span style="font-size:13px;font-weight:700;">المصروفات</span></div>' +
      '<div class="chart-col"><span class="tabular-nums" style="font-size:12px;color:var(--warning);">' + esc(fmt(pendingAdvances)) + '</span><div class="chart-track"><div class="chart-fill" style="height:' + advH + '%;background:var(--warning);"></div></div><span style="font-size:13px;font-weight:700;">السلف</span></div>' +
      '</div></div>' +
      '<div class="panel"><h2 style="margin:0 0 12px;font-size:16px;">أحدث تذاكر الصيانة</h2>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>التذكرة</th><th>العميل</th><th>الجهاز</th><th>الحالة</th><th>التكلفة</th></tr></thead><tbody>' + recentRows + '</tbody></table></div></div>' +
      '</div>';

    root.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        E.switchSection(btn.getAttribute('data-nav'));
      });
    });

    E.bindExportDropdown(root, function () {
      return {
        title: 'ملخص لوحة التحكم',
        filenameBase: 'elgenius_dashboard',
        watermark: db.settings.printWatermark,
        columns: [{ key: 'k', label: 'البند' }, { key: 'v', label: 'القيمة' }],
        rows: cards.map(function (c) { return { k: c.label, v: c.val }; }),
        totalsLabel: 'صافي الربح',
        totalsValue: fmt(netProfit)
      };
    });
  }

  E.renderDashboard = renderDashboard;
})(window);
