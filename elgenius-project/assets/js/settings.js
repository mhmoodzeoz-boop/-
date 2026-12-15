(function (global) {
  'use strict';
  var E = (global.Elgenius = global.Elgenius || {});

  var THEMES = [
    { id: 'default', name: 'السماوي المستقبلي', color: '#06b6d4', bg: '#0b1120' },
    { id: 'crimson', name: 'الذئب القرمزي', color: '#ef4444', bg: '#0d090f' },
    { id: 'emerald', name: 'الزمردي التقني', color: '#10b981', bg: '#071311' },
    { id: 'violet', name: 'البنفسجي النجمي', color: '#8b5cf6', bg: '#0c0a18' },
    { id: 'amber', name: 'الذهبي الكهرماني', color: '#f59e0b', bg: '#120f08' },
    { id: 'arctic', name: 'الجليدي القطبي', color: '#38bdf8', bg: '#061019' },
    { id: 'rose', name: 'الوردي الماجنتا', color: '#ec4899', bg: '#140812' },
    { id: 'cobalt', name: 'الأزرق الملكي', color: '#3b82f6', bg: '#070c1a' },
    { id: 'lime', name: 'الأخضر الليموني', color: '#84cc16', bg: '#091107' },
    { id: 'obsidian', name: 'البلاتيني الفضي', color: '#e4e4e7', bg: '#09090b' }
  ];

  var MOUSE_MODES = [
    { id: 'smoke', label: '1. دخان' },
    { id: 'fire', label: '2. نار' },
    { id: 'water', label: '3. موج ماء' },
    { id: 'lightning', label: '4. برق كهربائي' },
    { id: 'stars', label: '5. نجوم كونية' },
    { id: 'snow', label: '6. ثلج' },
    { id: 'bubbles', label: '7. فقاعات' },
    { id: 'matrix', label: '8. مطر رقمي' },
    { id: 'laser', label: '9. خيط ليزر' },
    { id: 'confetti', label: '10. ألوان احتفالية' },
    { id: 'none', label: 'بدون' }
  ];

  function renderSettings(root) {
    var s = E.db.settings;
    var esc = E.esc;

    root.innerHTML =
      '<div class="section-head"><div><h1 class="section-title">الإعدادات</h1><p class="section-sub">10 ثيمات ألوان · 10 تأثيرات ماوس · النسخ الاحتياطي JSON</p></div></div>' +
      '<div class="panel"><h2 style="margin:0 0 12px;font-size:16px;">🎨 اختيار الثيم (10 تصاميم فورية)</h2>' +
      '<div class="themes-grid">' +
      THEMES.map(function (t) {
        return '<button type="button" class="theme-card' + (s.theme === t.id ? ' active' : '') + '" data-theme-pick="' + t.id + '" style="background:' + t.bg + ';border-color:' + (s.theme === t.id ? t.color : 'var(--border-subtle)') + ';">' +
          '<div style="width:18px;height:18px;border-radius:50%;background:' + t.color + ';margin-bottom:8px;"></div>' +
          '<div style="font-weight:700;font-size:13px;">' + esc(t.name) + '</div></button>';
      }).join('') +
      '</div></div>' +
      '<div class="panel"><h2 style="margin:0 0 12px;font-size:16px;">✨ تأثيرات حركة الماوس (10 أنيميشنات)</h2><div class="filter-bar">' +
      MOUSE_MODES.map(function (m) {
        return '<button type="button" class="btn ' + (s.mouseEffect === m.id ? 'btn-primary' : 'btn-outline') + '" data-mouse-pick="' + m.id + '">' + esc(m.label) + '</button>';
      }).join('') +
      '</div></div>' +
      '<div class="panel"><h2 style="margin:0 0 12px;font-size:16px;">⚙️ خيارات عامة</h2>' +
      '<label style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;cursor:pointer;"><span>تشغيل الأنيميشن العام</span><input type="checkbox" id="set-anim"' + (s.animationsEnabled ? ' checked' : '') + '></label>' +
      '<label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;"><span>العلامة المائية في الطباعة A4</span><input type="checkbox" id="set-wm"' + (s.printWatermark ? ' checked' : '') + '></label>' +
      '</div>' +
      '<div class="panel"><h2 style="margin:0 0 10px;font-size:16px;">🔄 النسخ الاحتياطي والاسترجاع (JSON)</h2>' +
      '<p class="muted-text" style="font-size:12px;margin-bottom:14px;">احفظ ملفات النسخ الاحتياطية داخل مجلد <code>backup/</code> في فولدر المشروع.</p>' +
      '<div class="filter-bar">' +
      '<button type="button" id="btn-backup-down" class="btn btn-success">⬇️ تنزيل نسخة احتياطية (JSON)</button>' +
      '<button type="button" id="btn-backup-up" class="btn btn-primary">⬆️ استرجاع من نسخة احتياطية</button>' +
      '<input type="file" id="backup-file-input" accept=".json,application/json" style="display:none;">' +
      '<button type="button" id="btn-clear-all" class="btn btn-danger" style="margin-right:auto;">🗑️ مسح كل البيانات</button>' +
      '</div></div>';

    root.querySelectorAll('[data-theme-pick]').forEach(function (b) {
      b.addEventListener('click', function () {
        E.db.settings.theme = b.getAttribute('data-theme-pick');
        E.saveDB(E.db);
        E.applySettings();
        renderSettings(root);
        E.toast('success', 'تم تغيير الثيم');
      });
    });

    root.querySelectorAll('[data-mouse-pick]').forEach(function (b) {
      b.addEventListener('click', function () {
        E.db.settings.mouseEffect = b.getAttribute('data-mouse-pick');
        E.saveDB(E.db);
        renderSettings(root);
        E.toast('success', 'تم تحديث تأثير الماوس');
      });
    });

    root.querySelector('#set-anim').addEventListener('change', function (e) {
      E.db.settings.animationsEnabled = e.target.checked;
      E.saveDB(E.db);
      E.applySettings();
    });

    root.querySelector('#set-wm').addEventListener('change', function (e) {
      E.db.settings.printWatermark = e.target.checked;
      E.saveDB(E.db);
    });

    root.querySelector('#btn-backup-down').addEventListener('click', E.downloadBackup);
    var fileInp = root.querySelector('#backup-file-input');
    root.querySelector('#btn-backup-up').addEventListener('click', function () { fileInp.click(); });
    fileInp.addEventListener('change', function (e) {
      var f = e.target.files[0];
      e.target.value = '';
      E.restoreBackupFile(f);
    });

    root.querySelector('#btn-clear-all').addEventListener('click', function () {
      E.confirm('مسح كل البيانات', 'سيتم حذف جميع السجلات نهائياً. هل أنت متأكد؟', function () {
        var keepSettings = E.db.settings;
        E.db = {
          tickets: [],
          customers: [],
          parts: [],
          income: [],
          expenses: [],
          advances: [],
          inventory: [],
          settings: keepSettings
        };
        E.saveDB(E.db);
        E.toast('success', 'تم مسح جميع البيانات');
      });
    });
  }

  E.renderSettings = renderSettings;
})(window);
