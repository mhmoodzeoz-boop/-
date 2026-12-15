export type SectionId =
  | 'dashboard'
  | 'orders'
  | 'returns'
  | 'tasks'
  | 'warehouses'
  | 'materials'
  | 'income'
  | 'expenses'
  | 'advances'
  | 'whatsapp'
  | 'inventory'
  | 'settings'
  | 'arcade';

export type ThemeId =
  | 'default'
  | 'crimson'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'arctic'
  | 'rose'
  | 'cobalt'
  | 'lime'
  | 'obsidian';

export type MouseEffectId =
  | 'smoke'
  | 'fire'
  | 'water'
  | 'lightning'
  | 'stars'
  | 'snow'
  | 'bubbles'
  | 'matrix'
  | 'laser'
  | 'confetti'
  | 'none';

export type DashboardStyleId =
  | 'classic'
  | 'executive'
  | 'production'
  | 'finance'
  | 'compact';

export type TaskSortMode = 'manual' | 'priority' | 'schedule' | 'status';

export type OrderStage =
  | 'استلام طلب'
  | 'قص'
  | 'خياطة وتشطيب'
  | 'كي وتغليف'
  | 'جاهز للتسليم'
  | 'تم التسليم';

export type ClientCategory =
  | 'مكتب جملة'
  | 'تاجر بالة'
  | 'معرض / محل'
  | 'تصدير / أونلاين';

export type UnitType = 'دستة' | 'بالة' | 'قطعة';

// Compatibility alias
export type TicketStatus = OrderStage;

export type TaskSourceType = 'ticket' | 'custom';
export type TaskPriority = 'عاجل' | 'متوسط' | 'عادي';
export type TaskStatus = 'في القائمة' | 'قيد التنفيذ' | 'تمت';

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  order: number;
  sourceType: TaskSourceType;
  ticketId?: string;
  ticketNumber?: string;
  customerName?: string;
  customerPhone?: string;
  deviceInfo?: string;
  title: string;
  nextSteps: string;
  checklist?: TaskChecklistItem[];
  priority: TaskPriority;
  scheduledDate: string;
  scheduledTime?: string;
  status: TaskStatus;
  createdAt: number;
}

export type ReminderRepeat = 'once' | 'daily' | 'weekly';

export interface ReminderItem {
  id: string;
  title: string;
  notes: string;
  date: string;
  time: string;
  repeat: ReminderRepeat;
  priority: 'عاجل' | 'عادي';
  clientName?: string;
  clientPhone?: string;
  orderNumber?: string;
  done: boolean;
  snoozedUntil?: number;
  lastTriggeredDate?: string;
  createdAt: number;
}

export interface WhatsAppMessage {
  id: string;
  contactPhone: string;
  contactName: string;
  direction: 'outgoing' | 'note';
  text: string;
  orderNumber?: string;
  createdAt: number;
}

export type WarehouseTxType =
  | 'taken_from'
  | 'given_to'
  | 'paid_to'
  | 'received_from';

export type AccountRole = 'مكتب جملة' | 'تاجر بالة' | 'تاجر قماش / مصبغة' | 'ورشة شريكة';

export interface Warehouse {
  id: string;
  name: string;
  role?: AccountRole;
  phone: string;
  location: string;
  openingBalance: number;
  notes: string;
  createdAt: number;
}

export interface WarehouseTx {
  id: string;
  warehouseId: string;
  type: WarehouseTxType;
  itemName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  date: string;
  notes: string;
  createdAt: number;
}

export type PartCategory =
  | 'أقمشة (أثواب)'
  | 'خيوط وإبر'
  | 'سوست وزراير وإكسسوار'
  | 'أستك وبليسيه'
  | 'تغليف وأكياس وتيكت'
  | 'منتج تام (بالات جاهزة)'
  | 'أخرى';

export type MaterialUnit = 'كيلو' | 'متر' | 'ثوب' | 'بكرة' | 'قطعة' | 'دستة' | 'بالة';

export type PaymentMethod =
  | 'نقدي'
  | 'فودافون كاش'
  | 'انستاباي'
  | 'تحويل بنكي';

export type ExpenseCategory =
  | 'أجور عمال وصنايعية'
  | 'شراء أقمشة وخامات'
  | 'مصبغة وتطريز وطباعة'
  | 'كهرباء وإيجار المصنع'
  | 'صيانة ماكينات'
  | 'شحن ونقل'
  | 'أخرى';

export type AdvanceStatus = 'معلقة' | 'مسددة';

export interface Ticket {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerPhone: string;
  clientCategory?: ClientCategory;
  deviceType: string; // تصنيف الصنف (هودي / تيشيرت / بنطلون...)
  model: string; // اسم الموديل وكود الباترون
  fabricType?: string; // نوع القماش والوزن
  accessories?: string; // الألوان والمقاسات (توزيع المقاسات)
  unitType?: UnitType;
  unitsCount?: number;
  piecesPerUnit?: number;
  totalPieces?: number;
  unitPrice?: number;
  issue: string; // تفاصيل التشطيب والمواصفات
  cost: number; // إجمالي قيمة الطلبية
  deposit?: number; // العربون المدفوع مقدماً
  depositPosted?: boolean; // هل تم ترحيل العربون لسجل الدخل
  status: OrderStage;
  technician?: string; // خط الإنتاج / الأسطى المشرف
  deliveryDate?: string; // موعد التسليم المتفق عليه
  warrantyDays?: number;
  postedToIncome?: boolean; // تم ترحيل باقي المبلغ عند التسليم النهائي
  rejected?: boolean; // قسم المرتجع والملغي
  rejectedReason?: string;
  rejectedDate?: string;
  returnedToCustomer?: boolean; // تمت التسوية / استرجاع البضاعة أو العربون
  notes: string;
  date: string;
  createdAt: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  date: string;
  createdAt: number;
}

export interface Part {
  id: string;
  name: string;
  type: PartCategory;
  unit?: MaterialUnit;
  colorOrSpec?: string;
  quantity: number;
  alertThreshold: number;
  buyPrice: number;
  sellPrice: number;
  date: string;
  createdAt: number;
}

export interface IncomeRecord {
  id: string;
  description: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  createdAt: number;
}

export interface ExpenseRecord {
  id: string;
  description: string;
  amount: number;
  date: string;
  category: ExpenseCategory;
  createdAt: number;
}

export interface AdvanceRecord {
  id: string;
  personName: string;
  amount: number;
  date: string;
  status: AdvanceStatus;
  notes: string;
  createdAt: number;
}

export interface CellStyle {
  color?: string;
  bg?: string;
  bold?: boolean;
  align?: 'right' | 'center' | 'left';
  fontSize?: 'sm' | 'md' | 'lg';
}

export interface InventoryColumn {
  id: string;
  label: string;
  type?: 'text' | 'number';
  isCore?: boolean;
}

export interface InventoryRow {
  id: string;
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
  date: string;
  createdAt: number;
}

export interface InventorySheet {
  id: string;
  name: string;
  columns: InventoryColumn[];
  rows: InventoryRow[];
}

export interface ScratchCell {
  id: string;
  text: string;
  color?: string;
  bg?: string;
  bold?: boolean;
}

export interface DailySnapshot {
  id: string;
  date: string;
  savedAt: string;
  ordersCount: number;
  incomeTotal: number;
  payloadJson: string;
}

export interface AppSettings {
  appName: string;
  appSubtitle: string;
  customLogo: string;
  theme: ThemeId;
  mouseEffect: MouseEffectId;
  dashboardStyle: DashboardStyleId;
  taskSortMode: TaskSortMode;
  animationsEnabled: boolean;
  printWatermark: boolean;
  autoDailyBackup: boolean;
  lastAutoBackupDate?: string;
  transferLockEnabled?: boolean;
  pinCode: string;
  shopPhone: string;
  shopAddress: string;
  inventoryColumns: InventoryColumn[];
  inventorySheets: InventorySheet[];
  activeInventorySheetId: string;
  scratchCells: ScratchCell[];
}

export interface ElgeniusDB {
  tickets: Ticket[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  whatsappMessages: WhatsAppMessage[];
  warehouses: Warehouse[];
  warehouseTxs: WarehouseTx[];
  customers: Customer[];
  parts: Part[];
  income: IncomeRecord[];
  expenses: ExpenseRecord[];
  advances: AdvanceRecord[];
  inventory: InventoryRow[];
  settings: AppSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  text: string;
}
