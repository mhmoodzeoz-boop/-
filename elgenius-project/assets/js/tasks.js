(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});
  var PRIORITIES = ['عاجل', 'متوسط', 'عادي'];
  var STATUSES = ['في القائمة', 'قيد التنفيذ', 'تمت'];

  function sortTasks(list) {
    return (list || []).slice().sort(function (a, b) {
      var ao = Number.isFinite(Number(a.order)) ? Number(a.order) : 9999;
      var bo = Number.isFinite(Number(b.order)) ? Number(b.order) : 9999;
      if (ao !== bo) return ao - bo;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function renderTasks(root) {
    var state = { search: '', status: 'الكل', dragId: null };
    var esc = E.esc;

    function getFiltered() {
      var q = state.search.trim().toLowerCase();
      return sortTasks(E.db.tasks).filter(function (t) {
        if (state.status !== 'الكل' && t.status !== state.status) return false;
        if (!q) return true;
        var hay = [
          t.title,
          t.customerName || '',
          t.ticketNumber || '',
          t.nextStep || '',
          t.notes || '',
          (t.checklist || []).map(function (c) { return c.text; }).join(' ')
        ].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }

    function normalizeOrder(list) {
      return list.map(function (t, idx) {
        return Object.assign({}, t, { order: idx + 1 });
      });
    }

    function moveTask(id, dir) {
      var sorted = sortTasks(E.db.tasks);
      var idx = sorted.findIndex(function (t) { return t.id === id; });
      var target = dir === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || target < 0 || target >= sorted.length) return;
      var tmp = sorted[idx];
      sorted[idx] = sorted[target];
      sorted[target] = tmp;
      E.db.tasks = normalizeOrder(sorted);
      E.saveDB(E.db);
      paint();
    }

    function openForm(item) {
      var isEdit = Boolean(item);
      var selectedTicketIds = isEdit && item.ticketId ? [item.ticketId] : [];
      var sourceType = isEdit ? (item.sourceType || 'custom') : 'ticket';
      var checklistLines = isEdit && Array.isArray(item.checklist)
        ? item.checklist.map(function (c) { return c.text; }).join('\n')
        : '';

      var nonRejected = E.sortByDateDesc(E.db.tickets).filter(function (t) { return !t.rejected; });
      var activeTickets = nonRejected.filter(function (t) {
        return t.status !== 'تم التسليم';
      });
      var allTickets = activeTickets.length ? activeTickets : nonRejected;

      var html =
        '<form id="task-form">' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
        '<button type="button" id="src-ticket-btn" class="btn ' + (sourceType === 'ticket' ? 'btn-primary' : 'btn-outline') + '" style="justify-content:center;">🧰 تذكرة صيانة / عميل</button>' +
        '<button type="button" id="src-custom-btn" class="btn ' + (sourceType === 'custom' ? 'btn-primary' : 'btn-outline') + '" style="justify-content:center;">📅 أخرى (مهمة وجدول بنفسي)</button>' +
        '</div>' +
        '<div id="ticket-picker-box" class="' + (sourceType === 'ticket' ? '' : 'hidden') + '" style="margin-bottom:12px;border:1px solid var(--border-subtle);border-radius:10px;padding:10px;background:var(--bg-panel-alt);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<span class="form-label" style="margin:0;">اختر تذاكر العملاء بالترتيب (أول تذكرة = أول أولوية):</span>' +
        '<span id="picked-count" class="muted-text" style="font-size:11px;"></span>' +
        '</div>' +
        '<div id="ticket-picker-list" style="max-height:170px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">' +
        (allTickets.length ? allTickets.map(function (t) {
          return '<button type="button" class="tkt-pick-item" data-tid="' + esc(t.id) + '" style="text-align:right;padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-input);color:var(--text-main);cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<div><strong style="color:var(--primary);">' + esc(t.ticketNumber) + '</strong> — ' + esc(t.customerName) + (t.customerPhone ? ' <span class="muted-text" style="font-size:11px;">(' + esc(t.customerPhone) + ')</span>' : '') +
            '<div class="muted-text" style="font-size:11px;">' + esc((t.model || t.deviceType) + ' — ' + t.issue) + '</div></div>' +
            '<span class="pick-order-badge" style="font-size:11px;font-weight:700;color:var(--primary);"></span>' +
            '</button>';
        }).join('') : '<div class="muted-text" style="font-size:12px;text-align:center;padding:10px;">لا توجد تذاكر صيانة مسجلة</div>') +
        '</div></div>' +
        '<div class="form-group"><label class="form-label">عنوان المهمة</label><input class="input" name="title" id="task-title-inp" placeholder="مثال: إصلاح جهاز عميل / جرد / شراء قطع" value="' + esc(isEdit ? item.title : '') + '"></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">الخطوة الجاية (هصلح إيه أول؟)</label><input class="input" name="nextStep" id="task-next-inp" required placeholder="مثال: فحص البوردة ثم تغيير الشاشة" value="' + esc(isEdit ? item.nextStep : '') + '"></div>' +
        '<div class="form-group"><label class="form-label">الأولوية</label><select class="select" name="priority">' +
        PRIORITIES.map(function (p) { return '<option value="' + esc(p) + '"' + (isEdit && item.priority === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') +
        '</select></div></div>' +
        '<div class="form-row-2">' +
        '<div class="form-group"><label class="form-label">التاريخ المجدول</label><input class="input" type="date" name="scheduledDate" value="' + esc(isEdit ? item.scheduledDate : E.todayISO()) + '"></div>' +
        '<div class="form-group"><label class="form-label">الوقت (اختياري)</label><input class="input" type="time" name="scheduledTime" value="' + esc(isEdit ? (item.scheduledTime || '') : '') + '"></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">خطوات العمل التفصيلية (سطر لكل خطوة — اختياري)</label><textarea class="textarea" rows="3" name="checklist" placeholder="فحص الشاحن&#10;تنظيف المروحة&#10;اختبار الحرارة">' + esc(checklistLines) + '</textarea></div>' +
        '<div class="form-group"><label class="form-label">ملاحظات إضافية</label><input class="input" name="notes" value="' + esc(isEdit ? (item.notes || '') : '') + '"></div>' +
        '<div class="modal-actions"><button type="button" class="btn btn-outline" id="m-cancel">إلغاء</button><button type="submit" class="btn btn-primary">' + (isEdit ? 'حفظ التعديلات' : 'إضافة إلى جدول المهمات') + '</button></div>' +
        '</form>';

      E.openModal(isEdit ? 'تعديل المهمة' : 'إضافة مهمة جديدة', html, function (modalEl) {
        var btnTicket = modalEl.querySelector('#src-ticket-btn');
        var btnCustom = modalEl.querySelector('#src-custom-btn');
        var pickerBox = modalEl.querySelector('#ticket-picker-box');
        var titleInp = modalEl.querySelector('#task-title-inp');
        var nextInp = modalEl.querySelector('#task-next-inp');

        function syncPickerUI() {
          modalEl.querySelector('#picked-count').textContent = selectedTicketIds.length ? ('تم اختيار ' + selectedTicketIds.length + ' بالترتيب') : '';
          modalEl.querySelectorAll('.tkt-pick-item').forEach(function (btn) {
            var tid = btn.getAttribute('data-tid');
            var pos = selectedTicketIds.indexOf(tid);
            if (pos !== -1) {
              btn.style.borderColor = 'var(--primary)';
              btn.querySelector('.pick-order-badge').textContent = 'رقم #' + (pos + 1);
            } else {
              btn.style.borderColor = 'var(--border-subtle)';
              btn.querySelector('.pick-order-badge').textContent = '';
            }
          });
        }

        function setSource(type) {
          sourceType = type;
          btnTicket.className = 'btn ' + (type === 'ticket' ? 'btn-primary' : 'btn-outline');
          btnCustom.className = 'btn ' + (type === 'custom' ? 'btn-primary' : 'btn-outline');
          pickerBox.classList.toggle('hidden', type !== 'ticket');
        }

        btnTicket.addEventListener('click', function () { setSource('ticket'); });
        btnCustom.addEventListener('click', function () { setSource('custom'); });

        modalEl.querySelectorAll('.tkt-pick-item').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var tid = btn.getAttribute('data-tid');
            if (isEdit) {
              selectedTicketIds = [tid];
            } else {
              var idx = selectedTicketIds.indexOf(tid);
              if (idx !== -1) selectedTicketIds.splice(idx, 1);
              else selectedTicketIds.push(tid);
            }
            var first = E.db.tickets.find(function (x) { return x.id === selectedTicketIds[0]; });
            if (first && !titleInp.value.trim()) {
              titleInp.value = first.ticketNumber + ' — ' + first.customerName + ' (' + (first.model || first.deviceType) + ')';
            }
            if (first && !nextInp.value.trim()) {
              nextInp.value = first.issue;
            }
            syncPickerUI();
          });
        });
        syncPickerUI();

        modalEl.querySelector('#m-cancel').addEventListener('click', E.closeModal);
        modalEl.querySelector('#task-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var nextStep = String(fd.get('nextStep')).trim();
          if (!nextStep) {
            E.toast('error', 'يرجى تحديد الخطوة الجاية');
            return;
          }
          var rawLines = String(fd.get('checklist') || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
          var checklist = rawLines.map(function (line, i) {
            return { id: E.uid('chk_' + i), text: line, done: false };
          });

          if (sourceType === 'ticket' && !isEdit) {
            if (!selectedTicketIds.length) {
              E.toast('error', 'يرجى اختيار تذكرة عميل واحدة على الأقل');
              return;
            }
            var maxOrder = E.db.tasks.reduce(function (m, t) { return Math.max(m, Number(t.order) || 0); }, 0);
            var created = [];
            selectedTicketIds.forEach(function (tid, i) {
              var tkt = E.db.tickets.find(function (x) { return x.id === tid; });
              if (!tkt) return;
              created.push({
                id: E.uid('tsk'),
                order: maxOrder + i + 1,
                sourceType: 'ticket',
                ticketId: tkt.id,
                ticketNumber: tkt.ticketNumber,
                customerName: tkt.customerName,
                customerPhone: tkt.customerPhone || '',
                deviceSummary: (tkt.deviceType || '') + (tkt.model ? ' ' + tkt.model : ''),
                title: (selectedTicketIds.length === 1 && String(fd.get('title')).trim())
                  ? String(fd.get('title')).trim()
                  : (tkt.ticketNumber + ' — ' + tkt.customerName + ' (' + (tkt.model || tkt.deviceType) + ')'),
                nextStep: selectedTicketIds.length === 1 ? nextStep : tkt.issue,
                priority: String(fd.get('priority')),
                status: 'في القائمة',
                scheduledDate: String(fd.get('scheduledDate')) || E.todayISO(),
                scheduledTime: String(fd.get('scheduledTime')) || '',
                checklist: checklist.map(function (c) { return Object.assign({}, c, { id: E.uid('chk') }); }),
                notes: String(fd.get('notes')).trim(),
                createdAt: Date.now() + i
              });
            });
            E.db.tasks = normalizeOrder(sortTasks(E.db.tasks).concat(created));
            E.toast('success', 'تمت إضافة ' + created.length + ' مهمة بالترتيب المحدد');
          } else if (isEdit) {
            var picked = selectedTicketIds[0] ? E.db.tickets.find(function (x) { return x.id === selectedTicketIds[0]; }) : null;
            var updated = {
              id: item.id,
              order: item.order,
              sourceType: sourceType,
              ticketId: sourceType === 'ticket' && picked ? picked.id : undefined,
              ticketNumber: sourceType === 'ticket' && picked ? picked.ticketNumber : undefined,
              customerName: sourceType === 'ticket' && picked ? picked.customerName : item.customerName,
              customerPhone: sourceType === 'ticket' && picked ? picked.customerPhone : item.customerPhone,
              deviceSummary: sourceType === 'ticket' && picked ? ((picked.deviceType || '') + (picked.model ? ' ' + picked.model : '')) : item.deviceSummary,
              title: String(fd.get('title')).trim() || nextStep,
              nextStep: nextStep,
              priority: String(fd.get('priority')),
              status: item.status || 'في القائمة',
              scheduledDate: String(fd.get('scheduledDate')) || E.todayISO(),
              scheduledTime: String(fd.get('scheduledTime')) || '',
              checklist: checklist,
              notes: String(fd.get('notes')).trim(),
              createdAt: item.createdAt || Date.now()
            };
            E.db.tasks = E.db.tasks.map(function (t) { return t.id === item.id ? updated : t; });
            E.toast('success', 'تم تحديث المهمة');
          } else {
            var titleVal = String(fd.get('title')).trim();
            if (!titleVal) {
              E.toast('error', 'يرجى إدخال عنوان المهمة');
              return;
            }
            var maxO = E.db.tasks.reduce(function (m, t) { return Math.max(m, Number(t.order) || 0); }, 0);
            E.db.tasks.push({
              id: E.uid('tsk'),
              order: maxO + 1,
              sourceType: 'custom',
              title: titleVal,
              nextStep: nextStep,
              priority: String(fd.get('priority')),
              status: 'في القائمة',
              scheduledDate: String(fd.get('scheduledDate')) || E.todayISO(),
              scheduledTime: String(fd.get('scheduledTime')) || '',
              checklist: checklist,
              notes: String(fd.get('notes')).trim(),
              createdAt: Date.now()
            });
            E.toast('success', 'تمت إضافة المهمة المجدولة');
          }
          E.saveDB(E.db);
          E.closeModal();
          paint();
        });
      });
    }

    function paint() {
      var rows = getFiltered();
      var pendingCount = (E.db.tasks || []).filter(function (t) { return t.status !== 'تمت'; }).length;

      root.innerHTML =
        '<div class="section-head"><div><h1 class="section-title">مهمات الصيانة والجدول اليومي</h1>' +
        '<p class="section-sub">رتّب أولويات الشغل (مين هيتصلح الأول) · مهام قيد الانتظار/التنفيذ: <strong style="color:var(--primary)">' + pendingCount + '</strong></p></div>' +
        '<div class="section-actions">' + E.renderExportDropdown('tasks') + '<button type="button" id="add-task-btn" class="btn btn-primary">+ إضافة مهمة</button></div></div>' +
        '<div class="panel filter-bar"><input id="task-search" class="input flex-1" placeholder="بحث بعنوان المهمة، العميل، رقم التذكرة، أو الخطوة الجاية..." value="' + esc(state.search) + '">' +
        '<select id="task-status-filter" class="select" style="width:auto;min-width:160px;"><option value="الكل">كل الحالات</option>' +
        STATUSES.map(function (s) { return '<option value="' + esc(s) + '"' + (state.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
        '</select></div>' +
        '<div style="display:flex;flex-direction:column;gap:10px;">' +
        (rows.length ? rows.map(function (t, idx) {
          var prioColor = t.priority === 'عاجل' ? 'var(--expense)' : t.priority === 'متوسط' ? 'var(--warning)' : 'var(--primary)';
          var chkHtml = (t.checklist || []).map(function (c) {
            return '<button type="button" class="task-chk-btn" data-tid="' + esc(t.id) + '" data-cid="' + esc(c.id) + '" style="display:flex;align-items:center;gap:6px;background:transparent;border:0;color:' + (c.done ? 'var(--text-muted)' : 'var(--text-main)') + ';text-decoration:' + (c.done ? 'line-through' : 'none') + ';cursor:pointer;font-size:12px;padding:2px 0;text-align:right;">' +
              '<span>' + (c.done ? '✅' : '⬜') + '</span><span>' + esc(c.text) + '</span></button>';
          }).join('');
          return '<div class="panel task-card" draggable="true" data-task-id="' + esc(t.id) + '" style="margin-bottom:0;opacity:' + (t.status === 'تمت' ? '0.68' : '1') + ';">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px;">' +
            '<div style="display:flex;gap:12px;align-items:flex-start;flex:1;min-width:240px;">' +
            '<div style="display:flex;flex-direction:column;align-items:center;gap:2px;">' +
            '<button type="button" class="icon-btn" data-up="' + esc(t.id) + '" title="تقديم للأعلى">▲</button>' +
            '<strong style="font-size:14px;color:var(--primary);">#' + (idx + 1) + '</strong>' +
            '<button type="button" class="icon-btn" data-down="' + esc(t.id) + '" title="تأخير للأسفل">▼</button>' +
            '</div>' +
            '<div style="flex:1;">' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:4px;">' +
            '<strong style="font-size:15px;' + (t.status === 'تمت' ? 'text-decoration:line-through;' : '') + '">' + esc(t.title) + '</strong>' +
            '<span style="font-size:11px;font-weight:700;color:' + prioColor + ';">(' + esc(t.priority) + ')</span>' +
            '<span class="muted-text" style="font-size:11px;">' + (t.sourceType === 'ticket' ? 'تذكرة عميل' : 'مهمة خاصة') + '</span>' +
            '</div>' +
            '<div style="font-size:13px;margin-bottom:4px;"><span class="muted-text">الخطوة الجاية:</span> <strong style="color:var(--primary);">' + esc(t.nextStep) + '</strong></div>' +
            (t.customerPhone ? '<div class="muted-text" style="font-size:12px;margin-bottom:4px;">هاتف العميل: ' + esc(t.customerPhone) + '</div>' : '') +
            '<div class="muted-text" style="font-size:12px;">📅 ' + esc(t.scheduledDate) + (t.scheduledTime ? ' · ⏰ ' + esc(t.scheduledTime) : '') + '</div>' +
            (chkHtml ? '<div style="margin-top:8px;padding-right:8px;border-right:2px solid var(--border-subtle);">' + chkHtml + '</div>' : '') +
            (t.notes ? '<div class="muted-text" style="font-size:11px;margin-top:6px;">ملاحظة: ' + esc(t.notes) + '</div>' : '') +
            '</div></div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
            '<button type="button" class="btn btn-sm ' + (t.status === 'تمت' ? 'btn-success' : 'btn-outline') + '" data-cycle="' + esc(t.id) + '">' + esc(t.status) + '</button>' +
            '<button type="button" class="icon-btn" data-edit="' + esc(t.id) + '" title="تعديل">✏️</button>' +
            '<button type="button" class="icon-btn" data-del="' + esc(t.id) + '" title="حذف">🗑️</button>' +
            '</div></div></div>';
        }).join('') : '<div class="panel muted-text" style="text-align:center;padding:32px;">لا توجد مهمات في القائمة حالياً.</div>') +
        '</div>';

      root.querySelector('#add-task-btn').addEventListener('click', function () { openForm(null); });
      var sInp = root.querySelector('#task-search');
      sInp.addEventListener('input', function () { state.search = sInp.value; paint(); });
      var stSel = root.querySelector('#task-status-filter');
      stSel.addEventListener('change', function () { state.status = stSel.value; paint(); });

      root.querySelectorAll('[data-up]').forEach(function (b) {
        b.addEventListener('click', function () { moveTask(b.getAttribute('data-up'), 'up'); });
      });
      root.querySelectorAll('[data-down]').forEach(function (b) {
        b.addEventListener('click', function () { moveTask(b.getAttribute('data-down'), 'down'); });
      });
      root.querySelectorAll('[data-cycle]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-cycle');
          E.db.tasks = E.db.tasks.map(function (t) {
            if (t.id !== id) return t;
            var next = t.status === 'في القائمة' ? 'قيد التنفيذ' : t.status === 'قيد التنفيذ' ? 'تمت' : 'في القائمة';
            return Object.assign({}, t, { status: next });
          });
          E.saveDB(E.db);
          paint();
        });
      });
      root.querySelectorAll('.task-chk-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          var tid = b.getAttribute('data-tid');
          var cid = b.getAttribute('data-cid');
          E.db.tasks = E.db.tasks.map(function (t) {
            if (t.id !== tid) return t;
            return Object.assign({}, t, {
              checklist: (t.checklist || []).map(function (c) {
                return c.id === cid ? Object.assign({}, c, { done: !c.done }) : c;
              })
            });
          });
          E.saveDB(E.db);
          paint();
        });
      });
      root.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var found = E.db.tasks.find(function (x) { return x.id === b.getAttribute('data-edit'); });
          if (found) openForm(found);
        });
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          E.confirm('حذف مهمة', 'هل أنت متأكد من حذف هذه المهمة؟', function () {
            E.db.tasks = normalizeOrder(E.db.tasks.filter(function (x) { return x.id !== id; }));
            E.saveDB(E.db);
            E.toast('success', 'تم حذف المهمة');
            paint();
          });
        });
      });

      root.querySelectorAll('.task-card').forEach(function (card) {
        card.addEventListener('dragstart', function () {
          state.dragId = card.getAttribute('data-task-id');
        });
        card.addEventListener('dragover', function (e) { e.preventDefault(); });
        card.addEventListener('drop', function (e) {
          e.preventDefault();
          var targetId = card.getAttribute('data-task-id');
          if (!state.dragId || state.dragId === targetId) return;
          var sorted = sortTasks(E.db.tasks);
          var fromIdx = sorted.findIndex(function (t) { return t.id === state.dragId; });
          var toIdx = sorted.findIndex(function (t) { return t.id === targetId; });
          if (fromIdx < 0 || toIdx < 0) return;
          var moved = sorted.splice(fromIdx, 1)[0];
          sorted.splice(toIdx, 0, moved);
          E.db.tasks = normalizeOrder(sorted);
          state.dragId = null;
          E.saveDB(E.db);
          paint();
        });
      });

      E.bindExportDropdown(root, function () {
        var cur = getFiltered();
        return {
          title: 'جدول ومهمات الصيانة',
          filenameBase: 'elgenius_tasks',
          watermark: E.db.settings.printWatermark,
          columns: [
            { key: 'order', label: 'الترتيب' },
            { key: 'title', label: 'المهمة' },
            { key: 'nextStep', label: 'الخطوة الجاية' },
            { key: 'priority', label: 'الأولوية' },
            { key: 'status', label: 'الحالة' },
            { key: 'scheduledDate', label: 'التاريخ' }
          ],
          rows: cur.map(function (t, i) {
            return {
              order: '#' + (i + 1),
              title: t.title,
              nextStep: t.nextStep,
              priority: t.priority,
              status: t.status,
              scheduledDate: t.scheduledDate + (t.scheduledTime ? ' ' + t.scheduledTime : '')
            };
          }),
          totalsLabel: 'إجمالي المهمات',
          totalsValue: String(cur.length)
        };
      });
    }

    paint();
  }

  E.renderTasks = renderTasks;
})(window);
