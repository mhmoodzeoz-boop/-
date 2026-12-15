(function (global) {
  'use strict';

  var DB_KEY = 'elgenius_db_v1';

  function uid(prefix) {
    prefix = prefix || 'id';
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function formatArabicDate(d) {
    d = d || new Date();
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(d);
    } catch (e) {
      return todayISO();
    }
  }

  function formatMoney(val) {
    var num = Number(val) || 0;
    return num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' ج.م';
  }

  function sortByDateDesc(arr) {
    return (arr || []).slice().sort(function (a, b) {
      var da = a.date ? new Date(a.date).getTime() : 0;
      var db = b.date ? new Date(b.date).getTime() : 0;
      if (db !== da) return db - da;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  var DEFAULT_INV_COLS = [
    { id: 'category', label: 'الصنف', type: 'text', isCore: true },
    { id: 'itemName', label: 'اسم الجهاز / القطعة والموديل', type: 'text', isCore: true },
    { id: 'qty', label: 'الكمية', type: 'text', isCore: true },
    { id: 'condition', label: 'الحالة', type: 'text' },
    { id: 'location', label: 'الموقع بالمحل', type: 'text' },
    { id: 'notes', label: 'ملاحظات', type: 'text' }
  ];

  function createDefaultDB() {
    var today = todayISO();
    return {
      tickets: [
        {
          id: 'tkt_seed_1',
          ticketNumber: 'ELG-1001',
          customerName: 'أحمد محمود السيد',
          customerPhone: '01012345678',
          deviceType: 'لابتوب',
          model: 'Dell Latitude 5420',
          issue: 'تغيير شاشة مكسورة وتنظيف مروحة البروسيسور',
          cost: 2850,
          status: 'قيد الإصلاح',
          postedToIncome: false,
          notes: 'تم فحص البوردة والتأكد من سلامة الكابل',
          date: today,
          createdAt: Date.now() - 100000
        },
        {
          id: 'tkt_seed_2',
          ticketNumber: 'ELG-1002',
          customerName: 'كريم عبد الرحمن',
          customerPhone: '01198765432',
          deviceType: 'كمبيوتر مكتبي',
          model: 'HP ProDesk 600 G5',
          issue: 'ترقية هارد SSD NVMe 512GB وتثبيت ويندوز 11',
          cost: 1650,
          status: 'جاهز للتسليم',
          postedToIncome: false,
          notes: 'تم أخذ نسخة احتياطية لملفات العميل',
          date: today,
          createdAt: Date.now() - 200000
        }
      ],
      tasks: [
        {
          id: 'tsk_seed_1',
          order: 1,
          sourceType: 'ticket',
          ticketId: 'tkt_seed_1',
          ticketNumber: 'ELG-1001',
          customerName: 'أحمد محمود السيد',
          customerPhone: '01012345678',
          deviceSummary: 'لابتوب Dell Latitude 5420',
          title: 'ELG-1001 — أحمد محمود السيد (Dell Latitude 5420)',
          nextStep: 'تركيب الشاشة الجديدة وتنظيف المروحة وتجربة الحرارة',
          priority: 'عاجل',
          status: 'قيد التنفيذ',
          scheduledDate: today,
          scheduledTime: '14:00',
          checklist: [
            { id: 'chk_seed_1', text: 'فحص كابل الفلاتة والتأكد من سلامة البوردة', done: true },
            { id: 'chk_seed_2', text: 'تركيب الشاشة وتنظيف المروحة', done: false }
          ],
          notes: 'أول جهاز يتصلح اليوم',
          createdAt: Date.now() - 100000
        }
      ],
      warehouses: [
        {
          id: 'wh_seed_1',
          name: 'مخزن البدر للاستيراد',
          phone: '01022334455',
          location: 'مول البستان - الدور الثاني',
          openingBalance: 0,
          notes: 'توريد لابتوبات استيراد وشواحن أصلية',
          createdAt: Date.now() - 300000
        },
        {
          id: 'wh_seed_2',
          name: 'مخزن التوحيد لقطع الغيار',
          phone: '01155667788',
          location: 'سوق العصر - روكسي',
          openingBalance: 0,
          notes: 'شاشات وبطاريات وكيبوردات',
          createdAt: Date.now() - 200000
        }
      ],
      warehouseTxs: [
        {
          id: 'wtx_seed_1',
          warehouseId: 'wh_seed_1',
          type: 'taken_from',
          itemName: 'لابتوب Dell Latitude 5420 i5',
          quantity: 2,
          unitPrice: 11500,
          total: 23000,
          date: today,
          notes: 'سحب بضاعة للبيع بالمحل',
          createdAt: Date.now() - 250000
        },
        {
          id: 'wtx_seed_2',
          warehouseId: 'wh_seed_1',
          type: 'paid_to',
          itemName: 'دفعة نقدية من الحساب',
          quantity: 1,
          unitPrice: 15000,
          total: 15000,
          date: today,
          notes: 'سداد جزئي',
          createdAt: Date.now() - 200000
        },
        {
          id: 'wtx_seed_3',
          warehouseId: 'wh_seed_2',
          type: 'given_to',
          itemName: 'شاشات 15.6 FHD Slim أصلية',
          quantity: 3,
          unitPrice: 1900,
          total: 5700,
          date: today,
          notes: 'أخدهم المخزن لحساب عميل',
          createdAt: Date.now() - 150000
        }
      ],
      customers: [],
      parts: [
        {
          id: 'prt_seed_1',
          name: 'Kingston NV2 500GB NVMe',
          type: 'SSD',
          quantity: 9,
          alertThreshold: 3,
          buyPrice: 1150,
          sellPrice: 1450,
          date: today,
          createdAt: Date.now() - 100000
        },
        {
          id: 'prt_seed_2',
          name: 'بطارية Dell Latitude 5420 أصلية',
          type: 'بطارية',
          quantity: 2,
          alertThreshold: 3,
          buyPrice: 1400,
          sellPrice: 1850,
          date: today,
          createdAt: Date.now() - 200000
        }
      ],
      income: [
        {
          id: 'inc_seed_1',
          description: 'ترقية SSD NVMe 500GB + نسخة ويندوز',
          amount: 1650,
          date: today,
          paymentMethod: 'نقدي',
          createdAt: Date.now() - 100000
        }
      ],
      expenses: [
        {
          id: 'exp_seed_1',
          description: 'شراء شحنة هاردات SSD ورامات',
          amount: 1200,
          date: today,
          category: 'شراء قطع',
          createdAt: Date.now() - 100000
        }
      ],
      advances: [
        {
          id: 'adv_seed_1',
          personName: 'يوسف خالد (فني الهاردوير)',
          amount: 500,
          date: today,
          status: 'معلقة',
          notes: 'تُخصم من راتب نهاية الشهر',
          createdAt: Date.now() - 100000
        }
      ],
      inventory: [
        {
          id: 'inv_seed_1',
          cells: {
            category: 'لابتوب',
            itemName: 'Dell Precision 5550 Core i7',
            qty: '4',
            condition: 'استيراد فرز أول',
            location: 'فاترينة A',
            notes: 'جاهز للبيع'
          },
          styles: {},
          date: today,
          createdAt: Date.now() - 100000
        },
        {
          id: 'inv_seed_2',
          cells: {
            category: 'بطارية',
            itemName: 'بطاريات Lenovo & Dell متنوعة',
            qty: '11',
            condition: 'جديد',
            location: 'دولاب القطع',
            notes: ''
          },
          styles: {},
          date: today,
          createdAt: Date.now() - 200000
        }
      ],
      inventorySheets: [
        {
          id: 'sheet_main',
          name: 'الجرد الرئيسي',
          columns: DEFAULT_INV_COLS.slice(),
          rows: [
            {
              id: 'inv_seed_1',
              cells: {
                category: 'لابتوب',
                itemName: 'Dell Precision 5550 Core i7',
                qty: '4',
                condition: 'استيراد فرز أول',
                location: 'فاترينة A',
                notes: 'جاهز للبيع'
              },
              styles: {},
              date: today,
              createdAt: Date.now() - 100000
            },
            {
              id: 'inv_seed_2',
              cells: {
                category: 'بطارية',
                itemName: 'بطاريات Lenovo & Dell متنوعة',
                qty: '11',
                condition: 'جديد',
                location: 'دولاب القطع',
                notes: ''
              },
              styles: {},
              date: today,
              createdAt: Date.now() - 200000
            }
          ]
        }
      ],
      activeInventorySheetId: 'sheet_main',
      settings: {
        theme: 'default',
        mouseEffect: 'smoke',
        animationsEnabled: true,
        printWatermark: true,
        inventoryColumns: DEFAULT_INV_COLS.slice(),
        scratchCells: [
          { id: 'sc_1', text: 'طلب 5 شواحن Lenovo 65W', color: '#fbbf24', bg: '#2b2416', bold: true }
        ]
      }
    };
  }

  function loadDB() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        var def = createDefaultDB();
        localStorage.setItem(DB_KEY, JSON.stringify(def));
        return def;
      }
      var parsed = JSON.parse(raw);
      var def2 = createDefaultDB();
      var mergedSettings = Object.assign({}, def2.settings, parsed.settings || {});
      var legacyRows = Array.isArray(parsed.inventory) ? parsed.inventory : [];
      var legacyCols = (Array.isArray(mergedSettings.inventoryColumns) && mergedSettings.inventoryColumns.length)
        ? mergedSettings.inventoryColumns
        : DEFAULT_INV_COLS.slice();
      var sheets = (Array.isArray(parsed.inventorySheets) && parsed.inventorySheets.length)
        ? parsed.inventorySheets
        : ((Array.isArray(mergedSettings.inventorySheets) && mergedSettings.inventorySheets.length)
            ? mergedSettings.inventorySheets
            : [{ id: 'sheet_main', name: 'الجرد الرئيسي', columns: legacyCols, rows: legacyRows }]);
      var activeShId = parsed.activeInventorySheetId || mergedSettings.activeInventorySheetId || (sheets[0] && sheets[0].id) || 'sheet_main';
      mergedSettings.inventorySheets = sheets;
      mergedSettings.activeInventorySheetId = activeShId;
      return {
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
    } catch (e) {
      return createDefaultDB();
    }
  }

  function saveDB(db) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  global.Elgenius = global.Elgenius || {};
  global.Elgenius.DB_KEY = DB_KEY;
  global.Elgenius.uid = uid;
  global.Elgenius.esc = esc;
  global.Elgenius.todayISO = todayISO;
  global.Elgenius.formatArabicDate = formatArabicDate;
  global.Elgenius.formatMoney = formatMoney;
  global.Elgenius.sortByDateDesc = sortByDateDesc;
  global.Elgenius.DEFAULT_INV_COLS = DEFAULT_INV_COLS;
  global.Elgenius.createDefaultDB = createDefaultDB;
  global.Elgenius.loadDB = loadDB;
  global.Elgenius.saveDB = saveDB;
})(window);
