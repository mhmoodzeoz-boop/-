(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});

  function parseFlexNum(raw) {
    if (raw === null || raw === undefined) return null;
    var s = String(raw).trim();
    if (!s || s.charAt(0) === '=') return null;
    // Normalize Arabic-Indic digits
    var norm = s.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
                .replace(/,/g, '');
    if (/^-?\d+(\.\d+)?$/.test(norm)) return Number(norm);
    return null;
  }

  function colIndexToLetters(idx) {
    var n = idx;
    var res = '';
    while (n >= 0) {
      res = String.fromCharCode((n % 26) + 65) + res;
      n = Math.floor(n / 26) - 1;
    }
    return res;
  }

  function colLettersToIndex(letters) {
    var s = letters.toUpperCase();
    var idx = 0;
    for (var i = 0; i < s.length; i++) {
      idx = idx * 26 + (s.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function evalFormula(raw, rows, cols, depth) {
    depth = depth || 0;
    if (typeof raw !== 'string') return String(raw || '');
    var trimmed = raw.trim();
    if (trimmed.charAt(0) !== '=') return raw;
    if (depth > 8) return '#مرجع!';

    var expr = trimmed.slice(1).trim();
    if (!expr) return '';

    function getCellNum(cIdx, rIdx) {
      var r = rows[rIdx];
      var c = cols[cIdx];
      if (!r || !c) return 0;
      var v = (r.cells && r.cells[c.id]) || '';
      var out = String(v).trim().charAt(0) === '=' ? evalFormula(v, rows, cols, depth + 1) : v;
      var n = parseFlexNum(out);
      return n === null ? 0 : n;
    }

    function collectRange(ref1, ref2) {
      var m1 = /^([A-Za-z]+)(\d+)$/.exec(ref1.trim());
      var m2 = /^([A-Za-z]+)(\d+)$/.exec(ref2.trim());
      if (!m1 || !m2) return [];
      var c1 = colLettersToIndex(m1[1]), r1 = parseInt(m1[2], 10) - 1;
      var c2 = colLettersToIndex(m2[1]), r2 = parseInt(m2[2], 10) - 1;
      var nums = [];
      for (var r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
        for (var c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
          nums.push(getCellNum(c, r));
        }
      }
      return nums;
    }

    try {
      expr = expr.replace(/(SUM|AVG|AVERAGE|COUNT|MIN|MAX)\(([^()]+)\)/gi, function (_, fn, argStr) {
        var vals = [];
        argStr.split(',').forEach(function (part) {
          part = part.trim();
          if (part.indexOf(':') !== -1) {
            var ps = part.split(':');
            vals = vals.concat(collectRange(ps[0], ps[1]));
          } else {
            var m = /^([A-Za-z]+)(\d+)$/.exec(part);
            if (m) vals.push(getCellNum(colLettersToIndex(m[1]), parseInt(m[2], 10) - 1));
            else {
              var n = parseFlexNum(part);
              if (n !== null) vals.push(n);
            }
          }
        });
        var f = fn.toUpperCase();
        if (f === 'COUNT') return String(vals.length);
        if (!vals.length) return '0';
        if (f === 'SUM') return String(vals.reduce(function (a, b) { return a + b; }, 0));
        if (f === 'AVG' || f === 'AVERAGE') return String(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
        if (f === 'MIN') return String(Math.min.apply(null, vals));
        if (f === 'MAX') return String(Math.max.apply(null, vals));
        return '0';
      });

      expr = expr.replace(/\b([A-Za-z]+)(\d+)\b/g, function (_, letters, rowStr) {
        return String(getCellNum(colLettersToIndex(letters), parseInt(rowStr, 10) - 1));
      });

      if (!/^[\d+\-*/().\s]+$/.test(expr)) return '#خطأ!';
      var result = Function('"use strict"; return (' + expr + ')')();
      if (typeof result !== 'number' || !isFinite(result)) return '#خطأ!';
      return Number.isInteger(result) ? String(result) : result.toFixed(2).replace(/\.?0+$/, '');
    } catch (e) {
      return '#خطأ!';
    }
  }

  function renderInventory(root) {
    var search = '';
    var selected = null;
    var dragData = null;
    var undoStack = [];
    var esc = E.esc;

    function ensureSheets() {
      if (!Array.isArray(E.db.inventorySheets) || !E.db.inventorySheets.length) {
        var cols = (Array.isArray(E.db.settings.inventoryColumns) && E.db.settings.inventoryColumns.length)
          ? E.db.settings.inventoryColumns : E.DEFAULT_INV_COLS.slice();
        E.db.inventorySheets = [{
          id: 'sheet_main',
          name: 'الجرد الرئيسي',
          columns: cols,
          rows: Array.isArray(E.db.inventory) ? E.db.inventory : []
        }];
      }
      if (!E.db.activeInventorySheetId || !E.db.inventorySheets.find(function (s) { return s.id === E.db.activeInventorySheetId; })) {
        E.db.activeInventorySheetId = E.db.inventorySheets[0].id;
      }
      return E.db.inventorySheets;
    }

    function getActiveSheet() {
      var sheets = ensureSheets();
      return sheets.find(function (s) { return s.id === E.db.activeInventorySheetId; }) || sheets[0];
    }

    function syncLegacyFromActive() {
      var sh = getActiveSheet();
      E.db.inventory = sh.rows;
      E.db.settings.inventoryColumns = sh.columns;
    }

    function pushUndo() {
      undoStack.push(JSON.stringify(ensureSheets()));
      if (undoStack.length > 25) undoStack.shift();
    }

    function doUndo() {
      if (!undoStack.length) return E.toast('error', 'لا توجد خطوات للتراجع');
      E.db.inventorySheets = JSON.parse(undoStack.pop());
      syncLegacyFromActive();
      E.saveDB(E.db);
      E.toast('success', 'تم التراجع عن آخر تعديل');
      paint();
    }

    function getScratch() {
      if (!Array.isArray(E.db.settings.scratchCells)) E.db.settings.scratchCells = [];
      return E.db.settings.scratchCells;
    }

    function getDisplayVal(raw, rows, cols) {
      if (typeof raw === 'string' && raw.trim().charAt(0) === '=') {
        return evalFormula(raw, rows, cols);
      }
      return raw || '';
    }

    function paint() {
      var sheets = ensureSheets();
      var sheet = getActiveSheet();
      var cols = sheet.columns;
      var rows = sheet.rows;
      var q = search.trim().toLowerCase();
      var filtered = q ? rows.filter(function (r) {
        return cols.some(function (c) {
          var v = (r.cells && r.cells[c.id]) || '';
          return (String(v) + ' ' + getDisplayVal(v, rows, cols)).toLowerCase().indexOf(q) !== -1;
        });
      }) : rows;

      var countersMap = {};
      rows.forEach(function (r) {
        var cat = String((r.cells && r.cells.category) || 'غير مصنف').trim() || 'غير مصنف';
        var rawQty = getDisplayVal(r.cells && r.cells.qty, rows, cols);
        var n = parseFlexNum(rawQty);
        countersMap[cat] = (countersMap[cat] || 0) + (n !== null && n > 0 ? n : 1);
      });
      var counters = Object.keys(countersMap).map(function (k) { return { category: k, total: countersMap[k] }; });

      var selRef = '—';
      var selRaw = '';
      if (selected) {
        var rIdx = rows.findIndex(function (r) { return r.id === selected.rowId; });
        var cIdx = cols.findIndex(function (c) { return c.id === selected.colId; });
        if (rIdx >= 0 && cIdx >= 0) {
          selRef = colIndexToLetters(cIdx) + (rIdx + 1);
          selRaw = (rows[rIdx].cells && rows[rIdx].cells[selected.colId]) || '';
        }
      }

      // Column totals for Σ footer
      var colTotals = {};
      cols.forEach(function (c) {
        var sum = 0, hasNum = false;
        filtered.forEach(function (r) {
          var disp = getDisplayVal((r.cells && r.cells[c.id]) || '', rows, cols);
          var n = parseFlexNum(disp);
          if (n !== null) { sum += n; hasNum = true; }
        });
        colTotals[c.id] = hasNum ? (Number.isInteger(sum) ? String(sum) : sum.toFixed(2).replace(/\.?0+$/, '')) : '';
      });

      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">جرد المحل (بديل Excel الاحترافي)</h1>' +
        '<p class="section-sub">اكتب أرقام أو نصوص أو معادلات (=SUM(C1:C5)) بحرية تامة في أي خلية · الصق مباشرة من Excel · التنقل بـ Enter و Tab والأسهم</p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('inventory') +
        '<button type="button" id="inv-undo" class="btn btn-outline">↩️ تراجع (' + undoStack.length + ')</button>' +
        '<button type="button" id="inv-add-col" class="btn btn-outline">+ عمود</button>' +
        '<button type="button" id="inv-add-row" class="btn btn-primary">+ صف جديد</button></div></div>' +

        // Multi-Sheet Tabs Bar
        '<div class="panel" style="padding:10px 14px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
        '<span class="muted-text" style="font-size:12px;font-weight:700;margin-left:6px;">📑 الأوراق (Sheets):</span>' +
        sheets.map(function (sh) {
          var isAct = sh.id === sheet.id;
          return '<div style="display:inline-flex;align-items:center;border-radius:8px;border:1px solid ' + (isAct ? 'var(--primary)' : 'var(--border-subtle)') + ';background:' + (isAct ? 'var(--primary)' : 'var(--bg-panel-alt)') + ';color:' + (isAct ? '#020617' : 'var(--text-main)') + ';">' +
            '<button type="button" data-pick-sheet="' + esc(sh.id) + '" style="border:0;background:transparent;color:inherit;padding:6px 10px;font-weight:700;font-size:12px;cursor:pointer;font-family:inherit;">' + esc(sh.name) + ' (' + sh.rows.length + ')</button>' +
            (isAct ? '<button type="button" data-ren-sheet="' + esc(sh.id) + '" title="تسمية الورقة" style="border:0;background:transparent;color:inherit;padding:4px 6px;cursor:pointer;">✏️</button>' : '') +
            (sheets.length > 1 ? '<button type="button" data-del-sheet="' + esc(sh.id) + '" title="حذف الورقة" style="border:0;background:transparent;color:' + (isAct ? '#7f1d1d' : '#f87171') + ';padding:4px 6px;cursor:pointer;">✕</button>' : '') +
            '</div>';
        }).join('') +
        '<button type="button" id="inv-add-sheet" class="btn btn-outline btn-sm">+ ورقة جديدة</button>' +
        '</div>' +

        // Counters
        '<div class="panel"><div style="font-weight:700;margin-bottom:10px;font-size:13px;">عدّاد الأصناف التلقائي (يعمل مع الأرقام والنصوص معاً)</div>' +
        '<div class="counters-grid">' +
        (counters.length ? counters.map(function (c) {
          return '<button type="button" class="counter-box" data-cat-filter="' + esc(c.category) + '"><div class="muted-text" style="font-size:12px;">' + esc(c.category) + '</div><div class="tabular-nums" style="font-size:18px;font-weight:800;color:var(--primary);">' + c.total + '</div></button>';
        }).join('') : '<span class="muted-text" style="font-size:12px;">أضف صفوفاً لحساب الأصناف</span>') +
        '</div></div>' +

        // Toolbar & fx Formula Bar
        '<div class="panel">' +
        '<div class="filter-bar" style="margin-bottom:10px;">' +
        '<input id="inv-search" class="input flex-1" placeholder="بحث في الورقة..." value="' + esc(search) + '">' +
        '<button type="button" class="btn btn-outline btn-sm" data-color="#38bdf8">خط سماوي</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-color="#34d399">خط أخضر</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-color="#f87171">خط أحمر</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-color="#fbbf24">خط ذهبي</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-color="">افتراضي</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-bg="#0c2d48">تظليل أزرق</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-bg="#0a2e25">تظليل أخضر</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-bg="">بدون خلفية</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="inv-bold-btn">عريض B</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-align="right">يمين</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-align="center">وسط</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-align="left">يسار</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="inv-row-fmt">تلوين الصف</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="inv-clear-fmt">مسح التنسيق</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;padding-top:8px;border-top:1px solid var(--border-subtle);">' +
        '<span class="tabular-nums" style="padding:5px 10px;border-radius:7px;background:var(--bg-panel-alt);border:1px solid var(--border-subtle);font-weight:800;font-size:12px;color:var(--primary);min-width:56px;text-align:center;">' + esc(selRef) + '</span>' +
        '<span style="font-weight:800;font-style:italic;color:var(--primary);">fx</span>' +
        '<input id="inv-fx-input" class="input" dir="auto" placeholder="اكتب أي نص أو رقم أو معادلة مثل =SUM(C1:C4) أو =C1*500" value="' + esc(selRaw) + '" ' + (selected ? '' : 'disabled') + '>' +
        '</div></div>' +

        // Excel Table
        '<div class="table-wrap"><table class="data-table"><thead><tr><th style="width:50px;text-align:center;">#</th>' +
        cols.map(function (c, cIdx) {
          return '<th style="min-width:145px;"><div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">' +
            '<span><small class="muted-text" style="margin-left:4px;">' + colIndexToLetters(cIdx) + '</small>' + esc(c.label) + '</span>' +
            '<span style="display:inline-flex;gap:1px;">' +
            '<button type="button" class="icon-btn" data-sort-col="' + esc(c.id) + '" title="ترتيب تصاعدي">↕️</button>' +
            (cIdx > 0 ? '<button type="button" class="icon-btn" data-move-col="' + esc(c.id) + ':-1" title="تحريك يمين">→</button>' : '') +
            (cIdx < cols.length - 1 ? '<button type="button" class="icon-btn" data-move-col="' + esc(c.id) + ':1" title="تحريك يسار">←</button>' : '') +
            '<button type="button" class="icon-btn" data-ren-col="' + esc(c.id) + '" title="تسمية">✏️</button>' +
            (!c.isCore ? '<button type="button" class="icon-btn" data-del-col="' + esc(c.id) + '" title="حذف">🗑️</button>' : '') +
            '</span></div></th>';
        }).join('') +
        '<th style="width:76px;text-align:center;">إجراءات</th></tr></thead><tbody>' +
        filtered.map(function (r, idx) {
          var rowNum = rows.indexOf(r) + 1;
          return '<tr draggable="true" data-row-id="' + esc(r.id) + '">' +
            '<td style="cursor:grab;text-align:center;font-weight:700;" class="muted-text">⠿ ' + rowNum + '</td>' +
            cols.map(function (c, cIdx) {
              var raw = (r.cells && r.cells[c.id]) || '';
              var st = (r.styles && r.styles[c.id]) || {};
              var isSel = selected && selected.rowId === r.id && selected.colId === c.id;
              var shown = isSel ? raw : getDisplayVal(raw, rows, cols);
              return '<td class="excel-cell' + (isSel ? ' selected' : '') + '" draggable="true" data-cell-row="' + esc(r.id) + '" data-cell-col="' + esc(c.id) + '" data-ridx="' + idx + '" data-cidx="' + cIdx + '" style="background:' + esc(st.bg || 'transparent') + ';">' +
                '<input class="excel-input" type="text" dir="auto" value="' + esc(shown) + '" style="color:' + esc(st.color || 'inherit') + ';font-weight:' + (st.bold ? '700' : '400') + ';text-align:' + (st.align || 'right') + ';"></td>';
            }).join('') +
            '<td style="text-align:center;white-space:nowrap;"><button type="button" class="icon-btn" data-dup-row="' + esc(r.id) + '" title="تكرار الصف">📄</button><button type="button" class="icon-btn" data-del-row="' + esc(r.id) + '" title="حذف">🗑️</button></td></tr>';
        }).join('') +
        '</tbody><tfoot><tr style="background:var(--bg-panel-alt);font-weight:800;"><td style="text-align:center;color:var(--primary);">Σ</td>' +
        cols.map(function (c) {
          return '<td class="tabular-nums" style="color:var(--primary);">' + (colTotals[c.id] ? 'مجموع: ' + esc(colTotals[c.id]) : '—') + '</td>';
        }).join('') +
        '<td class="muted-text" style="text-align:center;font-size:11px;">' + filtered.length + ' صف</td></tr></tfoot></table></div>' +

        // Scratch cells
        '<div class="panel" style="margin-top:18px;"><div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div><strong style="font-size:14px;">خانات حرة جاهزة للسحب للجدول</strong><div class="muted-text" style="font-size:12px;">اسحب أي خانة وأفلتها داخل أي خلية في الجدول</div></div>' +
        '<button type="button" id="add-scratch-btn" class="btn btn-outline btn-sm">+ إضافة خانة</button></div>' +
        '<div class="scratch-grid">' +
        getScratch().map(function (sc) {
          return '<div class="scratch-card" draggable="true" data-scratch-id="' + esc(sc.id) + '" style="background:' + esc(sc.bg || 'var(--bg-panel-alt)') + ';">' +
            '<div style="display:flex;gap:6px;align-items:center;"><input class="excel-input" type="text" dir="auto" data-sc-edit="' + esc(sc.id) + '" value="' + esc(sc.text) + '" style="padding:4px;color:' + esc(sc.color || 'inherit') + ';font-weight:' + (sc.bold ? '700' : '400') + ';">' +
            '<button type="button" class="icon-btn" data-sc-del="' + esc(sc.id) + '">🗑️</button></div></div>';
        }).join('') +
        '</div></div>';

      function saveAndPaint(skipPaint) {
        syncLegacyFromActive();
        E.saveDB(E.db);
        if (!skipPaint) paint();
      }

      // Sheet handlers
      root.querySelectorAll('[data-pick-sheet]').forEach(function (b) {
        b.addEventListener('click', function () {
          E.db.activeInventorySheetId = b.getAttribute('data-pick-sheet');
          selected = null;
          saveAndPaint();
        });
      });
      root.querySelector('#inv-add-sheet').addEventListener('click', function () {
        var newSh = {
          id: E.uid('sheet'),
          name: 'ورقة ' + (sheets.length + 1),
          columns: E.DEFAULT_INV_COLS.slice(),
          rows: [{ id: E.uid('inv'), cells: { category: '', itemName: '', qty: '', condition: '', location: '', notes: '' }, styles: {}, date: E.todayISO(), createdAt: Date.now() }]
        };
        pushUndo();
        sheets.push(newSh);
        E.db.activeInventorySheetId = newSh.id;
        saveAndPaint();
      });
      root.querySelectorAll('[data-ren-sheet]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = b.getAttribute('data-ren-sheet');
          var sh = sheets.find(function (s) { return s.id === sid; });
          if (!sh) return;
          E.openModal('تسمية الورقة', '<form id="sh-ren"><div class="form-group"><label class="form-label">اسم الورقة</label><input class="input" name="name" required value="' + esc(sh.name) + '"></div><div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">حفظ</button></div></form>', function (m) {
            m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
            m.querySelector('#sh-ren').addEventListener('submit', function (e) {
              e.preventDefault();
              sh.name = String(new FormData(e.target).get('name')).trim() || sh.name;
              E.closeModal();
              saveAndPaint();
            });
          });
        });
      });
      root.querySelectorAll('[data-del-sheet]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = b.getAttribute('data-del-sheet');
          if (sheets.length <= 1) return;
          E.confirm('حذف ورقة جرد', 'هل تريد حذف هذه الورقة بالكامل؟', function () {
            pushUndo();
            E.db.inventorySheets = sheets.filter(function (s) { return s.id !== sid; });
            E.db.activeInventorySheetId = E.db.inventorySheets[0].id;
            saveAndPaint();
          });
        });
      });

      root.querySelector('#inv-undo').addEventListener('click', doUndo);

      root.querySelector('#inv-add-row').addEventListener('click', function () {
        pushUndo();
        var cells = {};
        cols.forEach(function (c) { cells[c.id] = ''; });
        rows.push({ id: E.uid('inv'), cells: cells, styles: {}, date: E.todayISO(), createdAt: Date.now() });
        saveAndPaint();
      });

      root.querySelector('#inv-add-col').addEventListener('click', function () {
        var html = '<form id="col-form"><div class="form-group"><label class="form-label">اسم العمود الجديد</label><input class="input" name="label" required></div>' +
          '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">إضافة</button></div></form>';
        E.openModal('إضافة عمود للجرد', html, function (m) {
          m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
          m.querySelector('#col-form').addEventListener('submit', function (e) {
            e.preventDefault();
            var label = String(new FormData(e.target).get('label')).trim();
            if (label) {
              pushUndo();
              cols.push({ id: E.uid('col'), label: label, type: 'text' });
              E.closeModal();
              saveAndPaint();
            }
          });
        });
      });

      root.querySelectorAll('[data-sort-col]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cid = b.getAttribute('data-sort-col');
          pushUndo();
          rows.sort(function (a, bRow) {
            var va = getDisplayVal((a.cells && a.cells[cid]) || '', rows, cols);
            var vb = getDisplayVal((bRow.cells && bRow.cells[cid]) || '', rows, cols);
            var na = parseFlexNum(va), nb = parseFlexNum(vb);
            if (na !== null && nb !== null) return na - nb;
            return String(va).localeCompare(String(vb), 'ar');
          });
          saveAndPaint();
        });
      });

      root.querySelectorAll('[data-move-col]').forEach(function (b) {
        b.addEventListener('click', function () {
          var parts = b.getAttribute('data-move-col').split(':');
          var cid = parts[0], dir = Number(parts[1]);
          var idx = cols.findIndex(function (c) { return c.id === cid; });
          var tgt = idx + dir;
          if (idx < 0 || tgt < 0 || tgt >= cols.length) return;
          pushUndo();
          var tmp = cols[idx];
          cols[idx] = cols[tgt];
          cols[tgt] = tmp;
          saveAndPaint();
        });
      });

      root.querySelectorAll('[data-ren-col]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cid = b.getAttribute('data-ren-col');
          var col = cols.find(function (c) { return c.id === cid; });
          if (!col) return;
          E.openModal('تسمية العمود', '<form id="ren-form"><div class="form-group"><label class="form-label">الاسم الجديد</label><input class="input" name="label" required value="' + esc(col.label) + '"></div><div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">حفظ</button></div></form>', function (m) {
            m.querySelector('#m-cancel').addEventListener('click', E.closeModal);
            m.querySelector('#ren-form').addEventListener('submit', function (e) {
              e.preventDefault();
              pushUndo();
              col.label = String(new FormData(e.target).get('label')).trim() || col.label;
              E.closeModal();
              saveAndPaint();
            });
          });
        });
      });

      root.querySelectorAll('[data-del-col]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cid = b.getAttribute('data-del-col');
          E.confirm('حذف عمود', 'هل تريد حذف هذا العمود؟', function () {
            pushUndo();
            sheet.columns = cols.filter(function (c) { return c.id !== cid; });
            saveAndPaint();
          });
        });
      });

      root.querySelectorAll('[data-dup-row]').forEach(function (b) {
        b.addEventListener('click', function () {
          var rid = b.getAttribute('data-dup-row');
          var idx = rows.findIndex(function (r) { return r.id === rid; });
          if (idx < 0) return;
          pushUndo();
          var src = rows[idx];
          rows.splice(idx + 1, 0, {
            id: E.uid('inv'),
            cells: Object.assign({}, src.cells),
            styles: JSON.parse(JSON.stringify(src.styles || {})),
            date: E.todayISO(),
            createdAt: Date.now()
          });
          saveAndPaint();
        });
      });

      root.querySelectorAll('[data-del-row]').forEach(function (b) {
        b.addEventListener('click', function () {
          var rid = b.getAttribute('data-del-row');
          pushUndo();
          sheet.rows = rows.filter(function (r) { return r.id !== rid; });
          saveAndPaint();
        });
      });

      root.querySelector('#inv-search').addEventListener('input', function (e) { search = e.target.value; paint(); });
      root.querySelectorAll('[data-cat-filter]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cat = b.getAttribute('data-cat-filter');
          search = search === cat ? '' : cat;
          paint();
        });
      });

      var fxInp = root.querySelector('#inv-fx-input');
      if (fxInp) {
        fxInp.addEventListener('input', function () {
          if (!selected) return;
          var r = rows.find(function (x) { return x.id === selected.rowId; });
          if (r) {
            r.cells[selected.colId] = fxInp.value;
            var td = root.querySelector('[data-cell-row="' + selected.rowId + '"][data-cell-col="' + selected.colId + '"] input');
            if (td) td.value = fxInp.value;
            saveAndPaint(true);
          }
        });
      }

      // Cell selection, editing, keyboard nav, Excel paste, drag & drop
      root.querySelectorAll('.excel-cell').forEach(function (td) {
        var rid = td.getAttribute('data-cell-row');
        var cid = td.getAttribute('data-cell-col');
        var rIdx = Number(td.getAttribute('data-ridx'));
        var cIdx = Number(td.getAttribute('data-cidx'));
        var input = td.querySelector('input');

        input.addEventListener('focus', function () {
          selected = { rowId: rid, colId: cid };
          root.querySelectorAll('.excel-cell.selected').forEach(function (x) { x.classList.remove('selected'); });
          td.classList.add('selected');
          var row = rows.find(function (r) { return r.id === rid; });
          if (row && fxInp) {
            var raw = (row.cells && row.cells[cid]) || '';
            input.value = raw;
            fxInp.disabled = false;
            fxInp.value = raw;
          }
        });

        input.addEventListener('input', function () {
          var row = rows.find(function (r) { return r.id === rid; });
          if (row) {
            row.cells = row.cells || {};
            row.cells[cid] = input.value;
            if (fxInp) fxInp.value = input.value;
            saveAndPaint(true);
          }
        });

        input.addEventListener('keydown', function (e) {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            doUndo();
            return;
          }
          var nextR = rIdx, nextC = cIdx;
          if (e.key === 'Enter') {
            e.preventDefault();
            if (rIdx + 1 >= filtered.length && !q) {
              pushUndo();
              var cells = {};
              cols.forEach(function (c) { cells[c.id] = ''; });
              var newRow = { id: E.uid('inv'), cells: cells, styles: {}, date: E.todayISO(), createdAt: Date.now() };
              rows.push(newRow);
              selected = { rowId: newRow.id, colId: cid };
              saveAndPaint();
              var newInp = root.querySelector('[data-cell-row="' + newRow.id + '"][data-cell-col="' + cid + '"] input');
              if (newInp) newInp.focus();
              return;
            }
            nextR = Math.min(filtered.length - 1, rIdx + 1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault(); nextR = Math.min(filtered.length - 1, rIdx + 1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault(); nextR = Math.max(0, rIdx - 1);
          } else if (e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
              if (cIdx > 0) nextC = cIdx - 1;
              else if (rIdx > 0) { nextR = rIdx - 1; nextC = cols.length - 1; }
            } else {
              if (cIdx + 1 < cols.length) nextC = cIdx + 1;
              else if (rIdx + 1 < filtered.length) { nextR = rIdx + 1; nextC = 0; }
            }
          } else {
            return;
          }
          var targetTd = root.querySelector('[data-ridx="' + nextR + '"][data-cidx="' + nextC + '"] input');
          if (targetTd) targetTd.focus();
        });

        input.addEventListener('paste', function (e) {
          var text = (e.clipboardData || global.clipboardData).getData('text');
          if (!text || (text.indexOf('\t') === -1 && text.indexOf('\n') === -1)) return;
          e.preventDefault();
          pushUndo();
          var lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
          if (lines.length && lines[lines.length - 1] === '') lines.pop();
          var baseRowIdx = rows.findIndex(function (r) { return r.id === rid; });
          lines.forEach(function (line, rOff) {
            var parts = line.split('\t');
            var rIndex = baseRowIdx + rOff;
            while (rows.length <= rIndex) {
              var blank = {};
              cols.forEach(function (c) { blank[c.id] = ''; });
              rows.push({ id: E.uid('inv'), cells: blank, styles: {}, date: E.todayISO(), createdAt: Date.now() });
            }
            parts.forEach(function (val, cOff) {
              var targetCol = cols[cIdx + cOff];
              if (targetCol) rows[rIndex].cells[targetCol.id] = val.trim();
            });
          });
          E.toast('success', 'تم لصق ' + lines.length + ' صف من الحافظة');
          saveAndPaint();
        });

        td.addEventListener('dragstart', function (e) {
          e.stopPropagation();
          dragData = { kind: 'cell', rowId: rid, colId: cid };
        });
        td.addEventListener('dragover', function (e) { e.preventDefault(); });
        td.addEventListener('drop', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (!dragData) return;
          pushUndo();
          if (dragData.kind === 'cell') {
            var src = rows.find(function (r) { return r.id === dragData.rowId; });
            var dst = rows.find(function (r) { return r.id === rid; });
            if (src && dst) {
              var tmp = src.cells[dragData.colId] || '';
              src.cells[dragData.colId] = dst.cells[cid] || '';
              dst.cells[cid] = tmp;
              saveAndPaint();
            }
          } else if (dragData.kind === 'scratch') {
            var sc = getScratch().find(function (s) { return s.id === dragData.scratchId; });
            var dstRow = rows.find(function (r) { return r.id === rid; });
            if (sc && dstRow) {
              dstRow.cells[cid] = sc.text;
              dstRow.styles = dstRow.styles || {};
              dstRow.styles[cid] = { color: sc.color, bg: sc.bg, bold: sc.bold };
              saveAndPaint();
            }
          }
          dragData = null;
        });
      });

      // Row drag & drop reorder
      root.querySelectorAll('tr[data-row-id]').forEach(function (tr) {
        var rid = tr.getAttribute('data-row-id');
        tr.addEventListener('dragstart', function () { dragData = { kind: 'row', rowId: rid }; });
        tr.addEventListener('dragover', function (e) { e.preventDefault(); });
        tr.addEventListener('drop', function (e) {
          e.preventDefault();
          if (!dragData || dragData.kind !== 'row' || dragData.rowId === rid) return;
          var from = rows.findIndex(function (r) { return r.id === dragData.rowId; });
          var to = rows.findIndex(function (r) { return r.id === rid; });
          if (from >= 0 && to >= 0) {
            pushUndo();
            var moved = rows.splice(from, 1)[0];
            rows.splice(to, 0, moved);
            dragData = null;
            saveAndPaint();
          }
        });
      });

      function styleSelected(patch) {
        if (!selected) return E.toast('error', 'اضغط على خلية أولاً');
        var row = rows.find(function (r) { return r.id === selected.rowId; });
        if (!row) return;
        pushUndo();
        row.styles = row.styles || {};
        row.styles[selected.colId] = Object.assign({}, row.styles[selected.colId], patch);
        saveAndPaint();
      }

      root.querySelectorAll('[data-color]').forEach(function (b) {
        b.addEventListener('click', function () { styleSelected({ color: b.getAttribute('data-color') }); });
      });
      root.querySelectorAll('[data-bg]').forEach(function (b) {
        b.addEventListener('click', function () { styleSelected({ bg: b.getAttribute('data-bg') }); });
      });
      root.querySelectorAll('[data-align]').forEach(function (b) {
        b.addEventListener('click', function () { styleSelected({ align: b.getAttribute('data-align') }); });
      });
      root.querySelector('#inv-bold-btn').addEventListener('click', function () {
        if (!selected) return E.toast('error', 'اضغط على خلية أولاً');
        var row = rows.find(function (r) { return r.id === selected.rowId; });
        if (!row) return;
        var cur = (row.styles && row.styles[selected.colId]) || {};
        styleSelected({ bold: !cur.bold });
      });
      root.querySelector('#inv-row-fmt').addEventListener('click', function () {
        if (!selected) return E.toast('error', 'اضغط على خلية في الصف أولاً');
        var row = rows.find(function (r) { return r.id === selected.rowId; });
        if (!row) return;
        pushUndo();
        var st = Object.assign({}, (row.styles && row.styles[selected.colId]) || {});
        row.styles = row.styles || {};
        cols.forEach(function (c) { row.styles[c.id] = Object.assign({}, st); });
        saveAndPaint();
      });
      root.querySelector('#inv-clear-fmt').addEventListener('click', function () {
        if (!selected) return E.toast('error', 'اضغط على خلية أولاً');
        var row = rows.find(function (r) { return r.id === selected.rowId; });
        if (!row || !row.styles) return;
        pushUndo();
        delete row.styles[selected.colId];
        saveAndPaint();
      });

      // Scratch cells
      root.querySelector('#add-scratch-btn').addEventListener('click', function () {
        getScratch().push({ id: E.uid('sc'), text: 'خانة جديدة — اسحبني للجدول', color: '#38bdf8', bg: '#1e2a42', bold: false });
        saveAndPaint();
      });
      root.querySelectorAll('[data-sc-edit]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var sc = getScratch().find(function (s) { return s.id === inp.getAttribute('data-sc-edit'); });
          if (sc) { sc.text = inp.value; E.saveDB(E.db); }
        });
      });
      root.querySelectorAll('[data-sc-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = b.getAttribute('data-sc-del');
          E.db.settings.scratchCells = getScratch().filter(function (s) { return s.id !== sid; });
          saveAndPaint();
        });
      });
      root.querySelectorAll('[data-scratch-id]').forEach(function (card) {
        card.addEventListener('dragstart', function () {
          dragData = { kind: 'scratch', scratchId: card.getAttribute('data-scratch-id') };
        });
      });

      E.bindExportDropdown(root, function () {
        return {
          title: 'جرد المحل — ' + sheet.name,
          filenameBase: 'elgenius_inventory_' + sheet.name.replace(/\s+/g, '_'),
          watermark: E.db.settings.printWatermark,
          columns: cols.map(function (c) { return { key: c.id, label: c.label }; }),
          rows: filtered.map(function (r) {
            var out = {};
            cols.forEach(function (c) { out[c.id] = getDisplayVal((r.cells && r.cells[c.id]) || '', rows, cols); });
            return out;
          }),
          totalsLabel: 'عدد الصفوف',
          totalsValue: filtered.length + ' صف',
          summaryRows: counters.map(function (c) { return { label: c.category, value: String(c.total) }; })
        };
      });
    }

    paint();
  }

  E.renderInventory = renderInventory;
})(window);
