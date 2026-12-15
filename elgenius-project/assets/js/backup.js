(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});

  function backupFilename() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return 'elgenius_backup_' + y + '-' + m + '-' + day + '_' + hh + '-' + mm + '.json';
  }

  function downloadBackup() {
    var filename = backupFilename();
    var json = JSON.stringify(E.db, null, 2);
    var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    E.toast('success', 'تم تنزيل "' + filename + '" — احفظه داخل مجلد backup في المشروع.');
  }

  function restoreBackupFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tickets)) {
          E.toast('error', 'ملف النسخة الاحتياطية غير صالح.');
          return;
        }
        E.confirm(
          'استرجاع نسخة احتياطية',
          'سيتم استبدال جميع البيانات الحالية بالنسخة المحددة وتطبيق الثيم والإعدادات المحفوظة. هل تريد المتابعة؟',
          function () {
            var def = E.createDefaultDB();
            var mergedSettings = Object.assign({}, def.settings, parsed.settings || {});
            var legacyRows = Array.isArray(parsed.inventory) ? parsed.inventory : [];
            var legacyCols = (Array.isArray(mergedSettings.inventoryColumns) && mergedSettings.inventoryColumns.length)
              ? mergedSettings.inventoryColumns
              : E.DEFAULT_INV_COLS.slice();
            var sheets = (Array.isArray(parsed.inventorySheets) && parsed.inventorySheets.length)
              ? parsed.inventorySheets
              : ((Array.isArray(mergedSettings.inventorySheets) && mergedSettings.inventorySheets.length)
                  ? mergedSettings.inventorySheets
                  : [{ id: 'sheet_main', name: 'الجرد الرئيسي', columns: legacyCols, rows: legacyRows }]);
            var activeShId = parsed.activeInventorySheetId || mergedSettings.activeInventorySheetId || (sheets[0] && sheets[0].id) || 'sheet_main';
            mergedSettings.inventorySheets = sheets;
            mergedSettings.activeInventorySheetId = activeShId;
            E.db = {
              tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
              tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
              warehouses: Array.isArray(parsed.warehouses) ? parsed.warehouses : [],
              warehouseTxs: Array.isArray(parsed.warehouseTxs) ? parsed.warehouseTxs : [],
              customers: Array.isArray(parsed.customers) ? parsed.customers : [],
              parts: Array.isArray(parsed.parts) ? parsed.parts : [],
              income: Array.isArray(parsed.income) ? parsed.income : [],
              expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
              advances: Array.isArray(parsed.advances) ? parsed.advances : [],
              inventory: legacyRows,
              inventorySheets: sheets,
              activeInventorySheetId: activeShId,
              settings: mergedSettings
            };
            E.saveDB(E.db);
            E.applySettings();
            E.renderCurrentSection();
            E.toast('success', 'تم استرجاع النسخة الاحتياطية وتطبيق الإعدادات بنجاح');
          }
        );
      } catch (e) {
        E.toast('error', 'تعذّر قراءة ملف JSON.');
      }
    };
    reader.readAsText(file);
  }

  E.downloadBackup = downloadBackup;
  E.restoreBackupFile = restoreBackupFile;
})(window);
