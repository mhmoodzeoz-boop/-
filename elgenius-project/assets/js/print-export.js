(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportExcel(payload) {
    var headers = payload.columns.map(function (c) {
      return '"' + String(c.label).replace(/"/g, '""') + '"';
    });
    var lines = [headers.join(',')];
    payload.rows.forEach(function (r) {
      var vals = payload.columns.map(function (c) {
        return '"' + String(r[c.key] == null ? '' : r[c.key]).replace(/"/g, '""') + '"';
      });
      lines.push(vals.join(','));
    });
    lines.push('');
    lines.push('"' + payload.totalsLabel + '","' + payload.totalsValue + '"');
    if (payload.summaryRows) {
      payload.summaryRows.forEach(function (s) {
        lines.push('"' + s.label + '","' + s.value + '"');
      });
    }
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, payload.filenameBase + '.csv');
  }

  function exportWord(payload) {
    var esc = E.esc;
    var dateStr = E.formatArabicDate();
    var ths = payload.columns.map(function (c) {
      return '<th style="background:#0f172a;color:#fff;padding:8px;border:1px solid #cbd5e1;text-align:right;">' + esc(c.label) + '</th>';
    }).join('');
    var trs = payload.rows.map(function (r, idx) {
      var bg = idx % 2 === 0 ? '#fff' : '#f8fafc';
      var tds = payload.columns.map(function (c) {
        return '<td style="padding:7px;border:1px solid #cbd5e1;">' + esc(r[c.key] == null ? '' : r[c.key]) + '</td>';
      }).join('');
      return '<tr style="background:' + bg + ';">' + tds + '</tr>';
    }).join('');

    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" dir="rtl" lang="ar"><head><meta charset="utf-8"><title>' + esc(payload.title) + '</title></head><body style="font-family:Segoe UI,Tahoma,Arial,sans-serif;direction:rtl;">' +
      '<h2>Elgenius — ' + esc(payload.title) + '</h2>' +
      '<p>التاريخ: ' + esc(dateStr) + ' | عدد السجلات: ' + payload.rows.length + '</p>' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody>' +
      '<tfoot><tr style="background:#e0f2fe;font-weight:bold;"><td colspan="' + Math.max(1, payload.columns.length - 1) + '" style="padding:8px;border:1px solid #94a3b8;">' + esc(payload.totalsLabel) + '</td><td style="padding:8px;border:1px solid #94a3b8;">' + esc(payload.totalsValue) + '</td></tr></tfoot></table>' +
      '<p style="margin-top:18px;font-size:11px;color:#64748b;text-align:center;">تم الإنشاء عبر نظام Elgenius</p></body></html>';

    var blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8;' });
    triggerDownload(blob, payload.filenameBase + '.doc');
  }

  function printReport(payload) {
    var esc = E.esc;
    var dateStr = E.formatArabicDate();
    var logoUrl = new URL('assets/img/logo.png', global.location.href).href;
    var ths = payload.columns.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('');
    var trs = payload.rows.length
      ? payload.rows.map(function (r) {
          return '<tr>' + payload.columns.map(function (c) {
            return '<td>' + esc(r[c.key] == null ? '' : r[c.key]) + '</td>';
          }).join('') + '</tr>';
        }).join('')
      : '<tr><td colspan="' + payload.columns.length + '" style="text-align:center;padding:18px;">لا توجد سجلات</td></tr>';

    var wm = payload.watermark
      ? '<div class="watermark"><img src="' + esc(logoUrl) + '" alt="Elgenius"><div class="wm-text">Elgenius</div></div>'
      : '';

    var doc = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(payload.title) + '</title>' +
      '<style>@page{size:A4;margin:14mm;}body{font-family:Segoe UI,Tahoma,Arial,sans-serif;direction:rtl;color:#0f172a;margin:0;padding:16px;}' +
      '.watermark{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-24deg);opacity:0.065;text-align:center;pointer-events:none;}' +
      '.watermark img{width:220px;height:220px;border-radius:50%;object-fit:cover;}.wm-text{font-size:52px;font-weight:800;}' +
      '.head{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #06b6d4;padding-bottom:10px;margin-bottom:14px;}' +
      '.brand{display:flex;align-items:center;gap:12px;}.brand img{width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid #ef4444;}' +
      'table{width:100%;border-collapse:collapse;font-size:12px;}th{background:#0f172a;color:#fff;padding:8px;text-align:right;border:1px solid #334155;}' +
      'td{padding:7px;border:1px solid #cbd5e1;}tfoot td{background:#ecfeff;font-weight:800;border-top:2px solid #06b6d4;}' +
      '.foot{margin-top:20px;border-top:1px solid #cbd5e1;padding-top:8px;display:flex;justify-content:space-between;font-size:11px;color:#64748b;}</style></head>' +
      '<body>' + wm + '<div class="head"><div class="brand"><img src="' + esc(logoUrl) + '"><div><h1 style="margin:0;font-size:20px;">Elgenius</h1><div style="font-size:12px;color:#475569;">إدارة صيانة الكمبيوتر واللابتوب</div></div></div>' +
      '<div style="font-size:12px;text-align:left;"><div><strong>' + esc(payload.title) + '</strong></div><div>التاريخ: ' + esc(dateStr) + '</div><div>عدد السجلات: ' + payload.rows.length + '</div></div></div>' +
      '<table><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody><tfoot><tr><td colspan="' + Math.max(1, payload.columns.length - 1) + '">' + esc(payload.totalsLabel) + '</td><td>' + esc(payload.totalsValue) + '</td></tr></tfoot></table>' +
      '<div class="foot"><span>Elgenius — تقرير رسمي</span><span>' + esc(dateStr) + '</span></div></body></html>';

    var old = document.getElementById('elgenius-print-frame');
    if (old) old.remove();
    var iframe = document.createElement('iframe');
    iframe.id = 'elgenius-print-frame';
    iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;';
    iframe.srcdoc = doc;
    iframe.onload = function () {
      setTimeout(function () {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }, 250);
    };
    document.body.appendChild(iframe);
  }

  function renderExportDropdown(btnId, getPayload) {
    return '<div class="dropdown" data-export-wrap="' + btnId + '">' +
      '<button type="button" class="btn btn-outline export-toggle-btn">🖨️ طباعة / تصدير ▾</button>' +
      '<div class="dropdown-menu hidden">' +
      '<button type="button" class="dropdown-item" data-exp="print">🖨️ طباعة على ورق (A4)</button>' +
      '<button type="button" class="dropdown-item" data-exp="excel">📊 تصدير Excel (.csv)</button>' +
      '<button type="button" class="dropdown-item" data-exp="word">📄 تصدير Word (.doc)</button>' +
      '<button type="button" class="dropdown-item" data-exp="pdf">📕 تصدير PDF</button>' +
      '</div></div>';
  }

  function bindExportDropdown(container, getPayload) {
    var wrap = container.querySelector('[data-export-wrap]');
    if (!wrap) return;
    var toggle = wrap.querySelector('.export-toggle-btn');
    var menu = wrap.querySelector('.dropdown-menu');
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      menu.classList.toggle('hidden');
    });
    document.addEventListener('click', function () {
      menu.classList.add('hidden');
    });
    wrap.querySelectorAll('[data-exp]').forEach(function (item) {
      item.addEventListener('click', function () {
        menu.classList.add('hidden');
        var mode = item.getAttribute('data-exp');
        var payload = getPayload();
        if (mode === 'print') {
          printReport(payload);
          E.toast('success', 'تم تجهيز نافذة الطباعة A4');
        } else if (mode === 'excel') {
          exportExcel(payload);
          E.toast('success', 'تم تصدير ملف Excel بنجاح');
        } else if (mode === 'word') {
          exportWord(payload);
          E.toast('success', 'تم تصدير ملف Word بنجاح');
        } else if (mode === 'pdf') {
          printReport(payload);
          E.toast('success', 'اختر Save as PDF من نافذة الطباعة');
        }
      });
    });
  }

  E.renderExportDropdown = renderExportDropdown;
  E.bindExportDropdown = bindExportDropdown;
})(window);
