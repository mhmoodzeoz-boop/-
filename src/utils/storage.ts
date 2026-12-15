import type { DailySnapshot, ElgeniusDB, InventoryColumn } from '../types/elgenius';

export const DB_STORAGE_KEY = 'atelier_factory_db_v1';
export const DAILY_SNAPSHOTS_KEY = 'atelier_factory_daily_snapshots_v1';
export const DEFAULT_LOGO_SRC = '/src/assets/images/factory_brand_logo_1797341504499.jpg';
export const LOGO_SRC = DEFAULT_LOGO_SRC;

export function getActiveLogo(customLogo?: string): string {
  return customLogo && customLogo.trim().startsWith('data:image/')
    ? customLogo.trim()
    : DEFAULT_LOGO_SRC;
}

export function uid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`;
}

/**
 * XSS Sanitization helper for rendering/exporting user text safely.
 */
export function esc(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatArabicDateFull(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return todayISO();
  }
}

export function formatMoney(val: number): string {
  const num = Number(val) || 0;
  return `${num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ج.م`;
}

export function formatWhatsAppPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  if (!digits.startsWith('20') && digits.length === 10) return `20${digits}`;
  return digits;
}

export function sortByDateDesc<T extends { date?: string; createdAt?: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : 0;
    const db = b.date ? new Date(b.date).getTime() : 0;
    if (db !== da) return db - da;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export const DEFAULT_INVENTORY_COLUMNS: InventoryColumn[] = [
  { id: 'category', label: 'التصنيف', type: 'text', isCore: true },
  { id: 'itemName', label: 'الموديل / الخامة والمواصفات', type: 'text', isCore: true },
  { id: 'qty', label: 'الكمية', type: 'number', isCore: true },
  { id: 'unit', label: 'الوحدة', type: 'text' },
  { id: 'condition', label: 'الألوان والمقاسات', type: 'text' },
  { id: 'location', label: 'مكان التخزين', type: 'text' },
  { id: 'notes', label: 'ملاحظات', type: 'text' },
];

export function createDefaultDB(): ElgeniusDB {
  const today = todayISO();
  const inThreeDays = addDaysISO(3);
  const inFiveDays = addDaysISO(5);

  return {
    tickets: [
      {
        id: 'ord_seed_1',
        ticketNumber: 'ORD-1001',
        customerName: 'مكتب الصفوة للملابس الجاهزة',
        customerPhone: '01012345678',
        clientCategory: 'مكتب جملة',
        deviceType: 'هودي شتوي',
        model: 'هودي أوفر سايز ميلتون 350 جم — كود H-402',
        fabricType: 'قطن ميلتون مبطن 350 جرام',
        accessories: 'أسود / بيج / كحلي (M:40 · L:60 · XL:60 · XXL:40)',
        unitType: 'دستة',
        unitsCount: 20,
        piecesPerUnit: 12,
        totalPieces: 240,
        unitPrice: 2850,
        issue: 'تطريز أمامي + سحّاب معدن + كيس وتيكت المكتب',
        cost: 57000,
        deposit: 20000,
        depositPosted: true,
        status: 'خياطة وتشطيب',
        technician: 'خط الأوفر 1 — أسطى حسن',
        deliveryDate: inThreeDays,
        postedToIncome: false,
        notes: 'تم قص كامل الكمية وتجربة العينة والموافقة عليها',
        date: today,
        createdAt: Date.now() - 100000,
      },
      {
        id: 'ord_seed_2',
        ticketNumber: 'ORD-1002',
        customerName: 'الحاج محمود للبالات والتصفية',
        customerPhone: '01198765432',
        clientCategory: 'تاجر بالة',
        deviceType: 'تيشيرت بولو',
        model: 'بالة تيشيرت بولو بيكيه صيفي — كود T-118',
        fabricType: 'بيكيه لاكوست 220 جرام',
        accessories: 'ألوان مشكّلة 6 ألوان (S إلى XXL)',
        unitType: 'بالة',
        unitsCount: 6,
        piecesPerUnit: 50,
        totalPieces: 300,
        unitPrice: 7500,
        issue: 'تطبيق وتكيس حراري داخل شكاير بالة 50 قطعة',
        cost: 45000,
        deposit: 15000,
        depositPosted: true,
        status: 'جاهز للتسليم',
        technician: 'خط السنجر 2 — أسطى سامح',
        deliveryDate: today,
        postedToIncome: false,
        notes: 'جاهز للتحميل على عربية النقل — باقي 30,000 ج.م عند التسليم',
        date: today,
        createdAt: Date.now() - 200000,
      },
      {
        id: 'ord_seed_3',
        ticketNumber: 'ORD-1003',
        customerName: 'مكتب النور التجاري — الموسكي',
        customerPhone: '01234567890',
        clientCategory: 'مكتب جملة',
        deviceType: 'بنطلون سويت بانتس',
        model: 'بنطلون كارجو قطن ليكرا — كود P-205',
        fabricType: 'سكوبا قطن ليكرا 280 جرام',
        accessories: 'زيتي / رصاصي / أسود (M/L/XL/XXL)',
        unitType: 'دستة',
        unitsCount: 15,
        piecesPerUnit: 12,
        totalPieces: 180,
        unitPrice: 2400,
        issue: 'استيك عريض مزدوج + 4 جيوب كارجو + رباط قطن',
        cost: 36000,
        deposit: 10000,
        depositPosted: false,
        status: 'قص',
        technician: 'قسم القص — أسطى عادل',
        deliveryDate: inFiveDays,
        postedToIncome: false,
        notes: 'قماش الزيتي وصل من المصبغة وجاري الفرد والقص',
        date: today,
        createdAt: Date.now() - 300000,
      },
      {
        id: 'ord_seed_4',
        ticketNumber: 'ORD-1004',
        customerName: 'سلسلة معارض فيوجن',
        customerPhone: '01099887766',
        clientCategory: 'معرض / محل',
        deviceType: 'طقم ترينج كامل',
        model: 'ترينج رياضي قطن 3 خيوط — كود TR-90',
        fabricType: '3 خيوط معالج ضد الوبرة',
        accessories: 'أسود × ذهبي + كحلي × أبيض',
        unitType: 'دستة',
        unitsCount: 10,
        piecesPerUnit: 12,
        totalPieces: 120,
        unitPrice: 3800,
        issue: 'طباعة حرارية على الصدر والكم + تغليف كل طقم في شنطة سوستة',
        cost: 38000,
        deposit: 38000,
        depositPosted: true,
        status: 'تم التسليم',
        technician: 'خط التشطيب — أسطى حسن',
        deliveryDate: today,
        postedToIncome: true,
        notes: 'تم التسليم والتحصيل بالكامل',
        date: today,
        createdAt: Date.now() - 400000,
      },
    ],
    tasks: [
      {
        id: 'tsk_seed_1',
        order: 1,
        sourceType: 'ticket',
        ticketId: 'ord_seed_1',
        ticketNumber: 'ORD-1001',
        customerName: 'مكتب الصفوة للملابس الجاهزة',
        customerPhone: '01012345678',
        deviceInfo: '20 دستة — هودي أوفر سايز ميلتون',
        title: 'تشغيل 20 دستة هودي H-402 — خط الأوفر 1',
        nextSteps: 'استكمال تركيب الأساور والياقة ثم التحويل لقسم الكي والتغليف',
        checklist: [
          { id: 'chk_1', text: 'قص القماش وتفريز المقاسات', done: true },
          { id: 'chk_2', text: 'التطريز الأمامي على الصدر', done: true },
          { id: 'chk_3', text: 'تقفيل الأوفر وتركيب الزعبوط', done: false },
          { id: 'chk_4', text: 'مراجعة الجودة والكي بالبخار', done: false },
        ],
        priority: 'عاجل',
        scheduledDate: today,
        scheduledTime: '14:00',
        status: 'قيد التنفيذ',
        createdAt: Date.now() - 100000,
      },
      {
        id: 'tsk_seed_2',
        order: 2,
        sourceType: 'ticket',
        ticketId: 'ord_seed_2',
        ticketNumber: 'ORD-1002',
        customerName: 'الحاج محمود للبالات والتصفية',
        customerPhone: '01198765432',
        deviceInfo: '6 بالات (300 قطعة) — تيشيرت بولو',
        title: 'وزن وتعبئة 6 بالات تيشيرت بولو للتسليم',
        nextSteps: 'إصدار فاتورة الباقي (30,000 ج.م) والتنسيق مع سائق النقل',
        checklist: [
          { id: 'chk_4b', text: 'فرز كل بالة 50 قطعة مقاسات مشكّلة', done: true },
          { id: 'chk_5b', text: 'تقفيل الشكاير ووضع تيكت رقم البالة', done: false },
        ],
        priority: 'عاجل',
        scheduledDate: today,
        scheduledTime: '17:00',
        status: 'في القائمة',
        createdAt: Date.now() - 200000,
      },
      {
        id: 'tsk_seed_3',
        order: 3,
        sourceType: 'custom',
        title: 'استلام 18 ثوب قماش ميلتون من المصبغة',
        nextSteps: 'التأكد من ثبات الصبغة ووزن الأثواب على الميزان قبل التخزين',
        checklist: [],
        priority: 'متوسط',
        scheduledDate: today,
        scheduledTime: '19:00',
        status: 'في القائمة',
        createdAt: Date.now() - 300000,
      },
    ],
    reminders: [
      {
        id: 'rem_seed_1',
        title: 'تسليم 6 بالات بولو للحاج محمود وتحصيل 30,000 ج.م',
        notes: 'تجهيز فاتورة التوريد والتواصل على واتساب قبل وصول العربية بساعة',
        date: today,
        time: '18:30',
        repeat: 'once',
        priority: 'عاجل',
        clientName: 'الحاج محمود للبالات والتصفية',
        clientPhone: '01198765432',
        orderNumber: 'ORD-1002',
        done: false,
        createdAt: Date.now() - 150000,
      },
      {
        id: 'rem_seed_2',
        title: 'أخذ نسخة احتياطية من قاعدة بيانات المصنع',
        notes: 'مراجعة حسابات المكاتب وقفل الدرج وحفظ نسخة آخر اليوم',
        date: today,
        time: '21:00',
        repeat: 'daily',
        priority: 'عادي',
        done: false,
        createdAt: Date.now() - 250000,
      },
    ],
    whatsappMessages: [
      {
        id: 'wa_seed_1',
        contactPhone: '01198765432',
        contactName: 'الحاج محمود للبالات والتصفية',
        direction: 'outgoing',
        text: 'أهلاً بحضرتك حاج محمود، الـ 6 بالات تيشيرت بولو (300 قطعة) جاهزين للشحن اليوم إن شاء الله.',
        orderNumber: 'ORD-1002',
        createdAt: Date.now() - 3600000,
      },
      {
        id: 'wa_seed_2',
        contactPhone: '01012345678',
        contactName: 'مكتب الصفوة للملابس الجاهزة',
        direction: 'outgoing',
        text: 'تحية طيبة أستاذ سامي، تم استلام عربون 20,000 ج.م وبدأت ماكينات الأوفر في تشغيل موديل H-402.',
        orderNumber: 'ORD-1001',
        createdAt: Date.now() - 7200000,
      },
    ],
    warehouses: [
      {
        id: 'wh_seed_1',
        name: 'مكتب الصفوة للملابس — العتبة',
        role: 'مكتب جملة',
        phone: '01012345678',
        location: 'شارع الجيش - العتبة',
        openingBalance: 0,
        notes: 'توريد هوديز وترينجات جملة بالدستة',
        createdAt: Date.now() - 300000,
      },
      {
        id: 'wh_seed_2',
        name: 'شركة النيل للأقمشة والمصبغة',
        role: 'تاجر قماش / مصبغة',
        phone: '01022334455',
        location: 'شبرا الخيمة - المنطقة الصناعية',
        openingBalance: 0,
        notes: 'توريد أثواب قطن ميلتون وبيكيه وسنجل ليكرا',
        createdAt: Date.now() - 250000,
      },
      {
        id: 'wh_seed_3',
        name: 'الحاج محمود للبالات والتصفية',
        role: 'تاجر بالة',
        phone: '01198765432',
        location: 'الوكالة - بولاق',
        openingBalance: 0,
        notes: 'سحب بالات جاهزة 50 قطعة ودفع مقدمات',
        createdAt: Date.now() - 200000,
      },
    ],
    warehouseTxs: [
      {
        id: 'wtx_seed_1',
        warehouseId: 'wh_seed_2',
        type: 'taken_from',
        itemName: 'قماش ميلتون قطن 350 جم (بالكيلو)',
        quantity: 180,
        unitPrice: 230,
        total: 41400,
        date: today,
        notes: '9 أثواب أسود وبيج وكحلي',
        createdAt: Date.now() - 250000,
      },
      {
        id: 'wtx_seed_2',
        warehouseId: 'wh_seed_2',
        type: 'paid_to',
        itemName: 'دفعة سداد لحساب القماش',
        quantity: 1,
        unitPrice: 25000,
        total: 25000,
        date: today,
        notes: 'تحويل بنكي لحساب المصبغة',
        createdAt: Date.now() - 200000,
      },
      {
        id: 'wtx_seed_3',
        warehouseId: 'wh_seed_1',
        type: 'given_to',
        itemName: 'ترينج رياضي كود TR-90 (دستة)',
        quantity: 10,
        unitPrice: 3800,
        total: 38000,
        date: today,
        notes: 'توريد الدفعة الأولى',
        createdAt: Date.now() - 180000,
      },
      {
        id: 'wtx_seed_4',
        warehouseId: 'wh_seed_1',
        type: 'received_from',
        itemName: 'تحصيل دفعة نقدية من مكتب الصفوة',
        quantity: 1,
        unitPrice: 22000,
        total: 22000,
        date: today,
        notes: 'استلام نقدي بمقر المصنع',
        createdAt: Date.now() - 150000,
      },
    ],
    customers: [
      {
        id: 'cust_seed_1',
        name: 'مكتب الصفوة للملابس الجاهزة',
        phone: '01012345678',
        address: 'العتبة - القاهرة',
        notes: 'توريد أسبوعي بالدسات',
        date: today,
        createdAt: Date.now() - 100000,
      },
      {
        id: 'cust_seed_2',
        name: 'الحاج محمود للبالات والتصفية',
        phone: '01198765432',
        address: 'الوكالة - القاهرة',
        notes: 'سحب بالات جاهزة 50 قطعة',
        date: today,
        createdAt: Date.now() - 200000,
      },
    ],
    parts: [
      {
        id: 'mat_seed_1',
        name: 'قماش ميلتون قطن مبطن 350 جم — أسود',
        type: 'أقمشة (أثواب)',
        unit: 'كيلو',
        colorOrSpec: 'عرض 180 سم — صباغة ثابتة',
        quantity: 145,
        alertThreshold: 40,
        buyPrice: 225,
        sellPrice: 270,
        date: today,
        createdAt: Date.now() - 100000,
      },
      {
        id: 'mat_seed_2',
        name: 'أكياس تغليف سيلوفان بتيكت ومقاسات',
        type: 'تغليف وأكياس وتيكت',
        unit: 'قطعة',
        colorOrSpec: '35×45 سم شريط لاصق',
        quantity: 180,
        alertThreshold: 250,
        buyPrice: 2.5,
        sellPrice: 4,
        date: today,
        createdAt: Date.now() - 200000,
      },
      {
        id: 'mat_seed_3',
        name: 'بكر خيط أوفر وسنجر ألوان أساسية',
        type: 'خيوط وإبر',
        unit: 'بكرة',
        colorOrSpec: 'أسود / أبيض / كحلي / بيج',
        quantity: 64,
        alertThreshold: 20,
        buyPrice: 28,
        sellPrice: 40,
        date: today,
        createdAt: Date.now() - 300000,
      },
      {
        id: 'mat_seed_4',
        name: 'بالة تيشيرت أوفر سايز جاهز للفرز (25 قطعة)',
        type: 'منتج تام (بالات جاهزة)',
        unit: 'بالة',
        colorOrSpec: 'مقاسات L / XL / XXL مشكل',
        quantity: 4,
        alertThreshold: 2,
        buyPrice: 3100,
        sellPrice: 4200,
        date: today,
        createdAt: Date.now() - 400000,
      },
    ],
    income: [
      {
        id: 'inc_seed_1',
        description: 'تسوية كاملة طلبية TR-90 — سلسلة معارض فيوجن',
        amount: 38000,
        date: today,
        paymentMethod: 'تحويل بنكي',
        createdAt: Date.now() - 100000,
      },
      {
        id: 'inc_seed_2',
        description: 'عربون طلبية ORD-1001 — مكتب الصفوة للملابس الجاهزة',
        amount: 20000,
        date: today,
        paymentMethod: 'انستاباي',
        createdAt: Date.now() - 200000,
      },
      {
        id: 'inc_seed_3',
        description: 'عربون طلبية ORD-1002 — الحاج محمود للبالات (6 بالات)',
        amount: 15000,
        date: today,
        paymentMethod: 'نقدي',
        createdAt: Date.now() - 300000,
      },
    ],
    expenses: [
      {
        id: 'exp_seed_1',
        description: 'أجور يومية صنايعية خط الأوفر والسنجر (أسبوعي)',
        amount: 14500,
        date: today,
        category: 'أجور عمال وصنايعية',
        createdAt: Date.now() - 100000,
      },
      {
        id: 'exp_seed_2',
        description: 'شراء أستك عريض وزراير ورباط هودي جملة',
        amount: 3800,
        date: today,
        category: 'شراء أقمشة وخامات',
        createdAt: Date.now() - 200000,
      },
    ],
    advances: [
      {
        id: 'adv_seed_1',
        personName: 'أسطى حسن (رئيس خط الأوفر)',
        amount: 1500,
        date: today,
        status: 'معلقة',
        notes: 'تُخصم من حساب الإنتاج يوم الخميس',
        createdAt: Date.now() - 100000,
      },
      {
        id: 'adv_seed_2',
        personName: 'أسطى عادل (مقصدار)',
        amount: 800,
        date: today,
        status: 'مسددة',
        notes: 'تم الخصم من أسبوعية القص',
        createdAt: Date.now() - 200000,
      },
    ],
    inventory: [
      {
        id: 'inv_seed_1',
        cells: {
          category: 'أقمشة',
          itemName: 'ميلتون قطن 350 جرام — أسود وكحلي',
          qty: '145',
          unit: 'كيلو',
          condition: 'أسود 90 كجم / كحلي 55 كجم',
          location: 'مخزن الخامات - رف A1',
          notes: 'جاهز للقص لموديلات الشتوي',
        },
        styles: {
          category: { color: '#06b6d4', bold: true },
        },
        date: today,
        createdAt: Date.now() - 100000,
      },
      {
        id: 'inv_seed_2',
        cells: {
          category: 'منتج تام',
          itemName: 'بالة تيشيرت بولو بيكيه (50 قطعة)',
          qty: '6',
          unit: 'بالة',
          condition: '6 ألوان مشكّلة S-XXL',
          location: 'صالة الشحن - ممر 2',
          notes: 'محجوز للحاج محمود (ORD-1002)',
        },
        styles: {
          category: { color: '#10b981', bold: true },
        },
        date: today,
        createdAt: Date.now() - 200000,
      },
      {
        id: 'inv_seed_3',
        cells: {
          category: 'إكسسوار',
          itemName: 'سوست معدن رقم 5 + رباط قطن هودي',
          qty: '420',
          unit: 'قطعة',
          condition: 'أسود / فضي / أبيض',
          location: 'دولاب الإكسسوارات B',
          notes: 'يكفي حتى نهاية الأسبوع',
        },
        styles: {},
        date: today,
        createdAt: Date.now() - 300000,
      },
    ],
    settings: {
      appName: 'تيكستايل برو',
      appSubtitle: 'نظام إدارة مصنع الملابس وتوريد المكاتب والبالات',
      customLogo: '',
      theme: 'default',
      mouseEffect: 'smoke',
      dashboardStyle: 'classic',
      taskSortMode: 'manual',
      animationsEnabled: true,
      printWatermark: true,
      autoDailyBackup: true,
      lastAutoBackupDate: '',
      pinCode: '',
      shopPhone: '01000000000',
      shopAddress: 'المنطقة الصناعية — مصنع تيكستايل برو لتصنيع وتوريد الملابس الجاهزة',
      inventoryColumns: DEFAULT_INVENTORY_COLUMNS,
      inventorySheets: [
        {
          id: 'sheet_main',
          name: 'جرد المصنع العام',
          columns: DEFAULT_INVENTORY_COLUMNS,
          rows: [],
        },
      ],
      activeInventorySheetId: 'sheet_main',
      scratchCells: [
        {
          id: 'sc_1',
          text: 'تنبيه قص: البدء في 15 دستة بنطلون كارجو زيتي لمكتب النور غداً صباحاً',
          color: '#fbbf24',
          bg: '#2b2416',
          bold: true,
        },
        {
          id: 'sc_2',
          text: 'طلب 500 كيس تغليف مقاس 35×45 قبل نهاية الأسبوع',
          color: '#38bdf8',
          bg: '#151f33',
          bold: false,
        },
      ],
    },
  };
}

export function createEmptyDB(preserveSettings?: ElgeniusDB['settings']): ElgeniusDB {
  const def = createDefaultDB();
  return {
    tickets: [],
    tasks: [],
    reminders: [],
    whatsappMessages: [],
    warehouses: [],
    warehouseTxs: [],
    customers: [],
    parts: [],
    income: [],
    expenses: [],
    advances: [],
    inventory: [],
    settings: preserveSettings || def.settings,
  };
}

export function loadDB(): ElgeniusDB {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultDB();
      initial.settings.inventorySheets = [
        {
          id: 'sheet_main',
          name: 'جرد المصنع العام',
          columns: initial.settings.inventoryColumns,
          rows: initial.inventory,
        },
      ];
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<ElgeniusDB>;
    const defaults = createDefaultDB();
    const invRows = Array.isArray(parsed.inventory) ? parsed.inventory : [];
    const invCols =
      Array.isArray(parsed.settings?.inventoryColumns) &&
      parsed.settings.inventoryColumns.length > 0
        ? parsed.settings.inventoryColumns
        : defaults.settings.inventoryColumns;
    const sheets =
      Array.isArray(parsed.settings?.inventorySheets) &&
      parsed.settings.inventorySheets.length > 0
        ? parsed.settings.inventorySheets
        : [
            {
              id: 'sheet_main',
              name: 'جرد المصنع العام',
              columns: invCols,
              rows: invRows,
            },
          ];
    const activeSheetId =
      typeof parsed.settings?.activeInventorySheetId === 'string' &&
      sheets.some((s) => s.id === parsed.settings?.activeInventorySheetId)
        ? parsed.settings.activeInventorySheetId
        : sheets[0].id;

    return {
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      whatsappMessages: Array.isArray(parsed.whatsappMessages)
        ? parsed.whatsappMessages
        : [],
      warehouses: Array.isArray(parsed.warehouses) ? parsed.warehouses : [],
      warehouseTxs: Array.isArray(parsed.warehouseTxs) ? parsed.warehouseTxs : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      parts: Array.isArray(parsed.parts) ? parsed.parts : [],
      income: Array.isArray(parsed.income) ? parsed.income : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      advances: Array.isArray(parsed.advances) ? parsed.advances : [],
      inventory: invRows,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        inventoryColumns: invCols,
        inventorySheets: sheets,
        activeInventorySheetId: activeSheetId,
        scratchCells: Array.isArray(parsed.settings?.scratchCells)
          ? parsed.settings.scratchCells
          : [],
      },
    };
  } catch {
    return createDefaultDB();
  }
}

export function saveDB(db: ElgeniusDB): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage quota exceeded or private browsing fallback
  }
}

export function loadDailySnapshots(): DailySnapshot[] {
  try {
    const raw = localStorage.getItem(DAILY_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDailySnapshot(db: ElgeniusDB): DailySnapshot[] {
  const today = todayISO();
  const incomeTotal = db.income.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const payloadJson = JSON.stringify(
    {
      ...db,
      _meta: {
        app: db.settings.appName || 'تيكستايل برو',
        version: '2.0',
        exportedAt: new Date().toISOString(),
      },
    },
    null,
    2
  );
  const nextSnap: DailySnapshot = {
    id: `snap_${today}`,
    date: today,
    savedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    ordersCount: db.tickets.length,
    incomeTotal,
    payloadJson,
  };
  const current = loadDailySnapshots().filter((s) => s.date !== today);
  const updated = [nextSnap, ...current].slice(0, 7);
  try {
    localStorage.setItem(DAILY_SNAPSHOTS_KEY, JSON.stringify(updated));
  } catch {
    // Keep at least latest 2 if quota tight
    try {
      localStorage.setItem(DAILY_SNAPSHOTS_KEY, JSON.stringify(updated.slice(0, 2)));
    } catch {
      // ignore
    }
  }
  return updated;
}
