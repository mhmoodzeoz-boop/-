import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Banknote,
  CheckCircle,
  Copy,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ClientCategory,
  OrderStage,
  Part,
  Ticket,
  UnitType,
} from '../types/elgenius';
import {
  formatMoney,
  formatWhatsAppPhone,
  sortByDateDesc,
  todayISO,
  uid,
} from '../utils/storage';
import { printTicketReceipt } from '../utils/printExport';
import { PrintExportMenu } from './PrintExportMenu';

interface TicketsViewProps {
  tickets: Ticket[];
  parts: Part[];
  appName: string;
  appSubtitle: string;
  customLogo: string;
  shopPhone?: string;
  shopAddress?: string;
  watermark: boolean;
  onSave: (tickets: Ticket[]) => void;
  onReceiveDeposit: (ticket: Ticket) => void;
  onReceiveTicket: (ticket: Ticket) => void;
  onRejectTicket: (ticketId: string, reason: string, returnedToCustomer: boolean) => void;
  onDeductPart: (partId: string) => void;
  onOpenWhatsAppChat?: (name: string, phone: string, orderNumber?: string) => void;
  onRequestConfirm: (title: string, message: string, onConfirm: () => void) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const STAGE_OPTIONS: OrderStage[] = [
  'استلام طلب',
  'قص',
  'خياطة وتشطيب',
  'كي وتغليف',
  'جاهز للتسليم',
  'تم التسليم',
];

const CLIENT_CATEGORIES: ClientCategory[] = [
  'مكتب جملة',
  'تاجر بالة',
  'معرض / محل',
  'تصدير / أونلاين',
];

const UNIT_OPTIONS: { type: UnitType; pieces: number; label: string }[] = [
  { type: 'دستة', pieces: 12, label: 'دستة (12 قطعة)' },
  { type: 'بالة', pieces: 50, label: 'بالة (50 قطعة)' },
  { type: 'بالة', pieces: 25, label: 'بالة (25 قطعة)' },
  { type: 'قطعة', pieces: 1, label: 'بالقطعة (فردي)' },
];

const REJECT_REASONS = [
  'إلغاء العميل للطلبية قبل التسليم',
  'تأخر موعد التوريد المتفق عليه',
  'ملاحظات في المقاسات أو الباترون',
  'اختلاف درجة لون الصبغة',
  'تعديل كمية أو استبدال الموديل',
];

function generateNextOrderNumber(tickets: Ticket[]): string {
  let max = 1000;
  for (const t of tickets) {
    const match = t.ticketNumber.match(/\d+/);
    if (match) {
      const n = parseInt(match[0], 10);
      if (n > max) max = n;
    }
  }
  return `ORD-${max + 1}`;
}

export function TicketsView({
  tickets,
  parts,
  appName,
  appSubtitle,
  customLogo,
  shopPhone,
  shopAddress,
  watermark,
  onSave,
  onReceiveDeposit,
  onReceiveTicket,
  onRejectTicket,
  onDeductPart,
  onOpenWhatsAppChat,
  onRequestConfirm,
  onNotify,
}: TicketsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('الكل');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [whatsAppTicket, setWhatsAppTicket] = useState<Ticket | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Ticket | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectReturned, setRejectReturned] = useState(false);

  const [ticketNumber, setTicketNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [clientCategory, setClientCategory] = useState<ClientCategory>('مكتب جملة');
  const [deviceType, setDeviceType] = useState('هودي شتوي');
  const [model, setModel] = useState('');
  const [fabricType, setFabricType] = useState('');
  const [accessories, setAccessories] = useState('');
  const [unitType, setUnitType] = useState<UnitType>('دستة');
  const [unitsCount, setUnitsCount] = useState('10');
  const [piecesPerUnit, setPiecesPerUnit] = useState('12');
  const [unitPrice, setUnitPrice] = useState('0');
  const [cost, setCost] = useState('0');
  const [deposit, setDeposit] = useState('0');
  const [issue, setIssue] = useState('');
  const [status, setStatus] = useState<OrderStage>('استلام طلب');
  const [technician, setTechnician] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(todayISO());
  const [selectedPartId, setSelectedPartId] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(todayISO());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortByDateDesc(tickets)
      .filter((t) => !t.rejected)
      .filter((t) => {
        if (statusFilter !== 'الكل' && t.status !== statusFilter) return false;
        if (!q) return true;
        return (
          t.ticketNumber.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          (t.customerPhone || '').toLowerCase().includes(q) ||
          (t.clientCategory || '').toLowerCase().includes(q) ||
          t.deviceType.toLowerCase().includes(q) ||
          t.model.toLowerCase().includes(q) ||
          (t.fabricType || '').toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          (t.technician || '').toLowerCase().includes(q)
        );
      });
  }, [tickets, search, statusFilter]);

  const totals = useMemo(() => {
    let totalOrders = 0;
    let totalDeposits = 0;
    let totalRemaining = 0;
    let totalPieces = 0;
    for (const t of filtered) {
      const c = Math.max(0, Number(t.cost) || 0);
      const dep = Math.min(c, Math.max(0, Number(t.deposit) || 0));
      const rem = t.postedToIncome ? 0 : Math.max(0, c - dep);
      totalOrders += c;
      totalDeposits += dep;
      totalRemaining += rem;
      totalPieces += Number(t.totalPieces) || 0;
    }
    return { totalOrders, totalDeposits, totalRemaining, totalPieces };
  }, [filtered]);

  const recalcCost = (uCountStr: string, uPriceStr: string) => {
    const u = Math.max(0, Number(uCountStr) || 0);
    const p = Math.max(0, Number(uPriceStr) || 0);
    if (u > 0 && p > 0) {
      setCost(String(Math.round(u * p * 100) / 100));
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setTicketNumber(generateNextOrderNumber(tickets));
    setCustomerName('');
    setCustomerPhone('');
    setClientCategory('مكتب جملة');
    setDeviceType('هودي شتوي');
    setModel('');
    setFabricType('');
    setAccessories('M / L / XL / XXL');
    setUnitType('دستة');
    setUnitsCount('10');
    setPiecesPerUnit('12');
    setUnitPrice('0');
    setCost('0');
    setDeposit('0');
    setIssue('');
    setStatus('استلام طلب');
    setTechnician('');
    setDeliveryDate(todayISO());
    setSelectedPartId('');
    setNotes('');
    setDate(todayISO());
    setModalOpen(true);
  };

  const openEditModal = (t: Ticket) => {
    setEditingId(t.id);
    setTicketNumber(t.ticketNumber);
    setCustomerName(t.customerName);
    setCustomerPhone(t.customerPhone || '');
    setClientCategory(t.clientCategory || 'مكتب جملة');
    setDeviceType(t.deviceType);
    setModel(t.model);
    setFabricType(t.fabricType || '');
    setAccessories(t.accessories || '');
    setUnitType(t.unitType || 'دستة');
    setUnitsCount(String(t.unitsCount ?? 1));
    setPiecesPerUnit(String(t.piecesPerUnit ?? 12));
    setUnitPrice(String(t.unitPrice ?? 0));
    setCost(String(t.cost));
    setDeposit(String(t.deposit ?? 0));
    setIssue(t.issue);
    setStatus(t.status);
    setTechnician(t.technician || '');
    setDeliveryDate(t.deliveryDate || t.date || todayISO());
    setSelectedPartId('');
    setNotes(t.notes);
    setDate(t.date || todayISO());
    setModalOpen(true);
  };

  const uniqueCustomerSuggestions = useMemo(() => {
    const map = new Map<string, { phone: string; category?: ClientCategory }>();
    for (const t of tickets) {
      const name = t.customerName.trim();
      if (name && !map.has(name)) {
        map.set(name, { phone: t.customerPhone || '', category: t.clientCategory });
      }
    }
    return Array.from(map.entries()).map(([name, info]) => ({
      name,
      phone: info.phone,
      category: info.category,
    }));
  }, [tickets]);

  const handleCustomerNameChange = (val: string) => {
    setCustomerName(val);
    const match = uniqueCustomerSuggestions.find((c) => c.name === val.trim());
    if (match) {
      if (match.phone && !customerPhone) setCustomerPhone(match.phone);
      if (match.category) setClientCategory(match.category);
    }
  };

  const handleApplyPart = (partId: string) => {
    setSelectedPartId(partId);
    const part = parts.find((p) => p.id === partId);
    if (!part) return;
    setNotes((prev) =>
      prev ? `${prev} | خامة مستخدمة: ${part.name}` : `خامة مستخدمة: ${part.name}`
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !model.trim()) {
      onNotify('error', 'يرجى إدخال اسم المكتب/العميل واسم الموديل');
      return;
    }

    const parsedUnits = Math.max(1, Number(unitsCount) || 1);
    const parsedPieces = Math.max(1, Number(piecesPerUnit) || 1);
    const totalPieces = parsedUnits * parsedPieces;
    const parsedUnitPrice = Math.max(0, Number(unitPrice) || 0);
    const parsedCost = Math.max(0, Number(cost) || 0);
    const parsedDeposit = Math.min(parsedCost, Math.max(0, Number(deposit) || 0));

    if (selectedPartId) {
      onDeductPart(selectedPartId);
    }

    if (editingId) {
      const updated = tickets.map((t) =>
        t.id === editingId
          ? {
              ...t,
              ticketNumber: ticketNumber.trim() || t.ticketNumber,
              customerName: customerName.trim(),
              customerPhone: customerPhone.trim(),
              clientCategory,
              deviceType: deviceType.trim() || 'ملابس جاهزة',
              model: model.trim(),
              fabricType: fabricType.trim(),
              accessories: accessories.trim(),
              unitType,
              unitsCount: parsedUnits,
              piecesPerUnit: parsedPieces,
              totalPieces,
              unitPrice: parsedUnitPrice,
              issue: issue.trim() || 'تشطيب قياسي للمصنع',
              cost: parsedCost,
              deposit: parsedDeposit,
              status,
              technician: technician.trim(),
              deliveryDate,
              notes: notes.trim(),
              date,
            }
          : t
      );
      onSave(updated);
      onNotify('success', 'تم تحديث بيانات الطلبية بنجاح');
    } else {
      const newOrder: Ticket = {
        id: uid('ord'),
        ticketNumber: ticketNumber.trim() || generateNextOrderNumber(tickets),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        clientCategory,
        deviceType: deviceType.trim() || 'ملابس جاهزة',
        model: model.trim(),
        fabricType: fabricType.trim(),
        accessories: accessories.trim(),
        unitType,
        unitsCount: parsedUnits,
        piecesPerUnit: parsedPieces,
        totalPieces,
        unitPrice: parsedUnitPrice,
        issue: issue.trim() || 'تشطيب قياسي للمصنع',
        cost: parsedCost,
        deposit: parsedDeposit,
        depositPosted: false,
        status,
        technician: technician.trim(),
        deliveryDate,
        postedToIncome: false,
        notes: notes.trim(),
        date,
        createdAt: Date.now(),
      };
      onSave([newOrder, ...tickets]);
      onNotify('success', 'تم تسجيل طلبية التشغيل بنجاح');
    }
    setModalOpen(false);
  };

  const openRejectModal = (t: Ticket) => {
    setRejectTarget(t);
    setRejectReason('');
    setRejectReturned(false);
  };

  const handleConfirmReject = (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason = rejectReason.trim() || 'مرتجع / إلغاء بدون سبب محدد';
    onRejectTicket(rejectTarget.id, reason, rejectReturned);
    setRejectTarget(null);
  };

  const handleDelete = (t: Ticket) => {
    onRequestConfirm(
      'حذف طلبية توريد',
      `هل أنت متأكد من حذف الطلبية رقم ${t.ticketNumber} الخاصة بـ "${t.customerName}"؟`,
      () => {
        onSave(tickets.filter((item) => item.id !== t.id));
        onNotify('success', 'تم حذف الطلبية بنجاح');
      }
    );
  };

  const buildWhatsAppText = (t: Ticket): string => {
    const qtyText = t.unitsCount
      ? `${t.unitsCount} ${t.unitType || 'دستة'} (${t.totalPieces || t.unitsCount} قطعة)`
      : '';
    const dep = Number(t.deposit) || 0;
    const rem = Math.max(0, (Number(t.cost) || 0) - dep);

    if (t.status === 'جاهز للتسليم') {
      return `أهلاً بحضرتك (${t.customerName})، نبلغكم من مصنع ${appName} أن طلبية ${t.ticketNumber} — موديل "${t.model}" (${qtyText}) أصبحت جاهزة للتسليم والشحن. الإجمالي: ${formatMoney(t.cost)}${dep > 0 ? ` · العربون المدفوع: ${formatMoney(dep)} · المتبقي: ${formatMoney(rem)}` : ''}.`;
    }
    if (t.status === 'تم التسليم') {
      return `شكراً لتعاملكم مع مصنع ${appName}. تم تسليم طلبية ${t.ticketNumber} (${t.model} — ${qtyText}) بإجمالي ${formatMoney(t.cost)}. نتشرف بتوريد طلبياتكم القادمة.`;
    }
    return `تحية طيبة من مصنع ${appName} لـ ${t.customerName}، حالة طلبية ${t.ticketNumber} (${t.model} ${qtyText}) حالياً في مرحلة: "${t.status}". موعد التسليم المتوقع: ${t.deliveryDate || t.date}.`;
  };

  const copyWhatsAppMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', 'تم نسخ رسالة الواتساب بنجاح');
    } catch {
      onNotify('error', 'تعذر النسخ التلقائي — يمكنك نسخ النص يدوياً');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold">طلبيات التوريد وخطوط الإنتاج</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            الطلبيات: <strong className="tabular-nums">{filtered.length}</strong> ({totals.totalPieces.toLocaleString('en-US')} قطعة) · الإجمالي:{' '}
            <span className="tabular-nums font-bold" style={{ color: 'var(--primary)' }}>
              {formatMoney(totals.totalOrders)}
            </span>{' '}
            · العربون: <span className="tabular-nums font-bold text-emerald-400">{formatMoney(totals.totalDeposits)}</span> · المتبقي للتحصيل:{' '}
            <span className="tabular-nums font-bold text-amber-400">{formatMoney(totals.totalRemaining)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PrintExportMenu
            onNotify={onNotify}
            getPayload={() => ({
              title: 'تقرير طلبيات المصنع وموقف العربون',
              filenameBase: 'factory_orders',
              watermark,
              appName,
              appSubtitle,
              customLogo,
              columns: [
                { key: 'ticketNumber', label: 'رقم الطلب' },
                { key: 'customerName', label: 'المكتب / التاجر' },
                { key: 'model', label: 'الموديل والقماش' },
                { key: 'qty', label: 'الكمية' },
                { key: 'status', label: 'المرحلة' },
                { key: 'cost', label: 'الإجمالي' },
                { key: 'deposit', label: 'العربون' },
                { key: 'remaining', label: 'المتبقي' },
                { key: 'deliveryDate', label: 'التسليم' },
              ],
              rows: filtered.map((t) => {
                const dep = Math.min(t.cost, Number(t.deposit) || 0);
                const rem = t.postedToIncome ? 0 : Math.max(0, t.cost - dep);
                return {
                  ticketNumber: t.ticketNumber,
                  customerName: `${t.customerName} (${t.clientCategory || 'جملة'})`,
                  model: `${t.deviceType} — ${t.model}${t.fabricType ? ' · ' + t.fabricType : ''}`,
                  qty: t.unitsCount ? `${t.unitsCount} ${t.unitType || 'دستة'} (${t.totalPieces || 0} ق)` : '—',
                  status: t.status,
                  cost: formatMoney(t.cost),
                  deposit: formatMoney(dep),
                  remaining: formatMoney(rem),
                  deliveryDate: t.deliveryDate || t.date,
                };
              }),
              totalsLabel: 'إجمالي قيمة الطلبيات المعروضة',
              totalsValue: formatMoney(totals.totalOrders),
              summaryRows: [
                { label: 'إجمالي القطع', value: `${totals.totalPieces.toLocaleString('en-US')} قطعة` },
                { label: 'إجمالي العربون', value: formatMoney(totals.totalDeposits) },
                { label: 'المتبقي تحت التحصيل', value: formatMoney(totals.totalRemaining) },
              ],
            })}
          />
          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-950 transition-all whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة طلبية / أمر تشغيل</span>
          </button>
        </div>
      </div>

      {/* Search & Stage Filter */}
      <div
        className="theme-card rounded-xl border p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، المكتب، تاجر البالة، الموديل، القماش، أو خط الإنتاج..."
            className="w-full pr-9 pl-3 py-2 rounded-lg border text-sm focus:outline-none focus:border-cyan-400"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
            }}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {['الكل', ...STAGE_OPTIONS].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === st ? 'text-slate-950' : 'hover:bg-white/5'
              }`}
              style={
                statusFilter === st
                  ? { backgroundColor: 'var(--primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div
        className="theme-card rounded-xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr
                className="border-b text-right"
                style={{
                  backgroundColor: 'var(--bg-panel-alt)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-3 px-3 font-semibold">رقم الطلب</th>
                <th className="py-3 px-3 font-semibold">المكتب / العميل</th>
                <th className="py-3 px-3 font-semibold">الموديل والقماش</th>
                <th className="py-3 px-3 font-semibold">الكمية والمقاسات</th>
                <th className="py-3 px-3 font-semibold">مرحلة الإنتاج</th>
                <th className="py-3 px-3 font-semibold">الحساب والعربون</th>
                <th className="py-3 px-3 font-semibold">التسليم</th>
                <th className="py-3 px-3 font-semibold text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-sm"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    لا توجد طلبيات مطابقة لبحثك.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const total = Math.max(0, Number(t.cost) || 0);
                  const dep = Math.min(total, Math.max(0, Number(t.deposit) || 0));
                  const rem = t.postedToIncome ? 0 : Math.max(0, total - dep);
                  return (
                    <tr
                      key={t.id}
                      className="border-b last:border-b-0 hover:bg-white/5 transition-colors"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td
                        className="py-3 px-3 font-mono-num font-bold whitespace-nowrap"
                        style={{ color: 'var(--primary)' }}
                      >
                        <div>{t.ticketNumber}</div>
                        <div className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}>
                          {t.date}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{t.customerName}</div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
                          <span className="px-1.5 py-0.5 rounded bg-white/5" style={{ color: 'var(--text-muted)' }}>
                            {t.clientCategory || 'مكتب جملة'}
                          </span>
                          {t.customerPhone && (
                            <span className="flex items-center gap-1 font-mono-num text-cyan-300/90">
                              <Phone className="w-3 h-3 shrink-0" />
                              {t.customerPhone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-bold">
                          {t.deviceType} — {t.model}
                        </div>
                        {t.fabricType && (
                          <div className="text-xs text-amber-300/90 mt-0.5">
                            قماش: {t.fabricType}
                          </div>
                        )}
                        <div className="text-[11px] line-clamp-1 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {t.issue}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {t.unitsCount ? (
                          <div className="font-bold tabular-nums">
                            {t.unitsCount} {t.unitType || 'دستة'}{' '}
                            <span className="text-xs font-normal" style={{ color: 'var(--primary)' }}>
                              ({t.totalPieces || t.unitsCount} قطعة)
                            </span>
                          </div>
                        ) : (
                          <div>—</div>
                        )}
                        {t.accessories && (
                          <div className="text-[11px] mt-0.5 max-w-[200px] truncate" style={{ color: 'var(--text-muted)' }}>
                            {t.accessories}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div
                          className={`font-semibold ${
                            t.status === 'تم التسليم'
                              ? 'text-emerald-400'
                              : t.status === 'جاهز للتسليم'
                              ? 'text-cyan-400'
                              : t.status === 'خياطة وتشطيب' || t.status === 'كي وتغليف'
                              ? 'text-amber-400'
                              : 'text-slate-300'
                          }`}
                        >
                          {t.status}
                        </div>
                        {t.technician && (
                          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {t.technician}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                        <div className="font-bold">{formatMoney(total)}</div>
                        {dep > 0 && (
                          <div className="text-[11px] text-emerald-400">
                            عربون: {formatMoney(dep)} {t.depositPosted ? '✓' : '(غير مرحل)'}
                          </div>
                        )}
                        {!t.postedToIncome && rem > 0 && (
                          <div className="text-[11px] text-amber-400 font-semibold">
                            متبقي: {formatMoney(rem)}
                          </div>
                        )}
                        {t.postedToIncome && (
                          <div className="text-[11px] text-emerald-400 font-semibold">
                            محصّل بالكامل ✓
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono-num whitespace-nowrap text-xs" style={{ color: 'var(--text-muted)' }}>
                        {t.deliveryDate || t.date}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              printTicketReceipt({
                                ...t,
                                shopPhone,
                                shopAddress,
                                watermark,
                                appName,
                                customLogo,
                              })
                            }
                            className="p-1.5 rounded-lg hover:bg-white/10 text-sky-400 cursor-pointer"
                            title="طباعة فاتورة / أمر شغل A5"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenWhatsAppChat
                                ? onOpenWhatsAppChat(
                                    t.customerName,
                                    t.customerPhone || '',
                                    t.ticketNumber
                                  )
                                : setWhatsAppTicket(t)
                            }
                            className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-400 cursor-pointer"
                            title="فتح شات واتساب العميل"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>

                          {dep > 0 && !t.depositPosted && !t.postedToIncome && (
                            <button
                              type="button"
                              onClick={() => onReceiveDeposit(t)}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 hover:bg-amber-400/30 whitespace-nowrap cursor-pointer"
                              title="ترحيل مبلغ العربون إلى سجل الدخل الآن"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>تحصيل العربون</span>
                            </button>
                          )}

                          {!t.postedToIncome ? (
                            <button
                              type="button"
                              onClick={() => onReceiveTicket(t)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              title="تسليم الطلبية وترحيل المتبقي إلى سجل الدخل"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>{dep > 0 && t.depositPosted ? 'تسليم وباقي' : 'تسليم وتحصيل'}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 whitespace-nowrap shrink-0">
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>تم التسليم</span>
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => openRejectModal(t)}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-bold border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            title="تحويل الطلبية لقسم المرتجع والملغي"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>مرتجع</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 cursor-pointer"
                            title="تعديل"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-rose-400 cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Order Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div
            className="w-full max-w-3xl rounded-2xl border p-6 shadow-2xl animate-[elgeniusFadeUp_0.2s_ease-out] my-6"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                {editingId ? 'تعديل طلبية تشغيل' : 'إضافة طلبية توريد / أمر تشغيل جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    رقم الطلبية
                  </label>
                  <input
                    type="text"
                    value={ticketNumber}
                    onChange={(e) => setTicketNumber(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    تصنيف العميل
                  </label>
                  <select
                    value={clientCategory}
                    onChange={(e) => setClientCategory(e.target.value as ClientCategory)}
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    {CLIENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    مرحلة الإنتاج
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStage)}
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    {STAGE_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    موعد التسليم المتفق عليه
                  </label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    اسم المكتب / تاجر البالة
                  </label>
                  <input
                    type="text"
                    list="factory-clients-list"
                    value={customerName}
                    onChange={(e) => handleCustomerNameChange(e.target.value)}
                    placeholder="اكتب اسم المكتب أو التاجر"
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                  <datalist id="factory-clients-list">
                    {uniqueCustomerSuggestions.map((c) => (
                      <option key={c.name} value={c.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    رقم الواتساب / الهاتف
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full px-3 py-2 rounded-lg border text-sm font-mono-num"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    الصنف (هودي / تيشيرت / ترينج...)
                  </label>
                  <input
                    type="text"
                    value={deviceType}
                    onChange={(e) => setDeviceType(e.target.value)}
                    placeholder="هودي / بنطلون / بولو"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    اسم وكود الموديل *
                  </label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="مثال: هودي أوفر سايز H-402"
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    نوع القماش والوزن
                  </label>
                  <input
                    type="text"
                    value={fabricType}
                    onChange={(e) => setFabricType(e.target.value)}
                    placeholder="ميلتون 350 جم / بيكيه 220 جم"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              {/* Quantity, Bales/Dozens & Deposit Pricing Calculator */}
              <div
                className="rounded-xl border p-3.5 space-y-3"
                style={{ backgroundColor: 'var(--bg-panel-alt)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                  حاسبة التوريد والبالات والدست والعربون
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                      نظام التعبئة
                    </label>
                    <select
                      value={`${unitType}_${piecesPerUnit}`}
                      onChange={(e) => {
                        const opt = UNIT_OPTIONS.find(
                          (o) => `${o.type}_${o.pieces}` === e.target.value
                        );
                        if (opt) {
                          setUnitType(opt.type);
                          setPiecesPerUnit(String(opt.pieces));
                        }
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border text-xs"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    >
                      {UNIT_OPTIONS.map((o) => (
                        <option key={`${o.type}_${o.pieces}`} value={`${o.type}_${o.pieces}`}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                      العدد ({unitType})
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={unitsCount}
                      onChange={(e) => {
                        setUnitsCount(e.target.value);
                        recalcCost(e.target.value, unitPrice);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border text-sm tabular-nums"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                      سعر الـ{unitType}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={unitPrice}
                      onChange={(e) => {
                        setUnitPrice(e.target.value);
                        recalcCost(unitsCount, e.target.value);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border text-sm tabular-nums"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                      إجمالي الطلبية (ج.م)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border text-sm font-bold tabular-nums"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1 text-emerald-400">
                      العربون المدفوع (ج.م)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={deposit}
                      onChange={(e) => setDeposit(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border text-sm font-bold tabular-nums text-emerald-300"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <span>
                    إجمالي القطع:{' '}
                    <strong className="tabular-nums" style={{ color: 'var(--primary)' }}>
                      {(Math.max(1, Number(unitsCount) || 1) * Math.max(1, Number(piecesPerUnit) || 1)).toLocaleString('en-US')} قطعة
                    </strong>
                  </span>
                  <span>
                    المتبقي عند التسليم:{' '}
                    <strong className="tabular-nums text-amber-400">
                      {formatMoney(Math.max(0, (Number(cost) || 0) - (Number(deposit) || 0)))}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    الألوان وتوزيع المقاسات
                  </label>
                  <input
                    type="text"
                    value={accessories}
                    onChange={(e) => setAccessories(e.target.value)}
                    placeholder="أسود / بيج (M:30 · L:50 · XL:40)"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    خط الإنتاج / الأسطى المشرف
                  </label>
                  <input
                    type="text"
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                    placeholder="مثال: خط الأوفر 1 — أسطى حسن"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  سحب خامة / منتج من المخزن (اختياري — يخصم 1 وحدة عند الحفظ)
                </label>
                <select
                  value={selectedPartId}
                  onChange={(e) => handleApplyPart(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="">-- بدون خصم مباشر من الخامات --</option>
                  {parts
                    .filter((p) => p.quantity > 0)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (متوفر: {p.quantity} {p.unit || ''})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    تفاصيل التشطيب والتغليف والتيكت
                  </label>
                  <textarea
                    rows={2}
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    placeholder="تطريز، طباعة، تغليف سيلوفان، تيكت المكتب..."
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    ملاحظات إضافية
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border hover:bg-white/5 cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-bold text-slate-950 cursor-pointer hover:brightness-110"
                  style={{ backgroundColor: 'var(--primary)' }}
                >
                  حفظ الطلبية
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Fallback Modal */}
      {whatsAppTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl animate-[elgeniusFadeUp_0.2s_ease-out]"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold">رسالة واتساب جاهزة للعميل</h3>
              <button
                type="button"
                onClick={() => setWhatsAppTicket(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              readOnly
              rows={4}
              value={buildWhatsAppText(whatsAppTicket)}
              className="w-full px-3 py-2 rounded-lg border text-sm mb-4"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            />
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => copyWhatsAppMessage(buildWhatsAppText(whatsAppTicket))}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>نسخ الرسالة</span>
              </button>
              {whatsAppTicket.customerPhone && (
                <a
                  href={`https://wa.me/${formatWhatsAppPhone(whatsAppTicket.customerPhone)}?text=${encodeURIComponent(
                    buildWhatsAppText(whatsAppTicket)
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>فتح واتساب</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fast Return / Cancel Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 animate-[elgeniusFadeUp_0.2s_ease-out]"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-rose-400">
                <Ban className="w-5 h-5" />
                <span>تحويل الطلبية {rejectTarget.ticketNumber} للمرتجع والملغي</span>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="rounded-xl border p-3 text-xs space-y-1"
              style={{ backgroundColor: 'var(--bg-panel-alt)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                العميل: <strong>{rejectTarget.customerName}</strong>
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                الموديل: {rejectTarget.deviceType} — {rejectTarget.model}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                سبب الإلغاء أو المرتجع
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {REJECT_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReason(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      rejectReason === preset
                        ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                        : 'hover:bg-white/5'
                    }`}
                    style={
                      rejectReason === preset ? undefined : { borderColor: 'var(--border-subtle)' }
                    }
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="اكتب سبب المرتجع أو الإلغاء..."
                className="w-full px-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
              />
            </div>

            <label className="flex items-center gap-2 text-xs sm:text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rejectReturned}
                onChange={(e) => setRejectReturned(e.target.checked)}
                className="w-4 h-4 accent-rose-400 cursor-pointer"
              />
              <span>تمت تسوية العربون / إغلاق المرتجع بالكامل</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold border hover:bg-white/5 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-sm font-bold text-white bg-rose-500 hover:bg-rose-400 cursor-pointer"
              >
                نقل إلى المرتجع والملغي
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
