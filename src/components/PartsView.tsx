import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { MaterialUnit, Part, PartCategory } from '../types/elgenius';
import { formatMoney, sortByDateDesc, todayISO, uid } from '../utils/storage';
import { PrintExportMenu } from './PrintExportMenu';

interface PartsViewProps {
  parts: Part[];
  appName: string;
  appSubtitle: string;
  customLogo: string;
  watermark: boolean;
  onSave: (parts: Part[]) => void;
  onRequestConfirm: (title: string, message: string, onConfirm: () => void) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const MATERIAL_CATEGORIES: PartCategory[] = [
  'أقمشة (أثواب)',
  'خيوط وإبر',
  'سوست وزراير وإكسسوار',
  'أستك وبليسيه',
  'تغليف وأكياس وتيكت',
  'منتج تام (بالات جاهزة)',
  'أخرى',
];

const UNIT_OPTIONS: MaterialUnit[] = [
  'كيلو',
  'متر',
  'ثوب',
  'بكرة',
  'قطعة',
  'دستة',
  'بالة',
];

export function PartsView({
  parts,
  appName,
  appSubtitle,
  customLogo,
  watermark,
  onSave,
  onRequestConfirm,
  onNotify,
}: PartsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('الكل');
  const [onlyLow, setOnlyLow] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<PartCategory>('أقمشة (أثواب)');
  const [unit, setUnit] = useState<MaterialUnit>('كيلو');
  const [colorOrSpec, setColorOrSpec] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [alertThreshold, setAlertThreshold] = useState('10');
  const [buyPrice, setBuyPrice] = useState('0');
  const [sellPrice, setSellPrice] = useState('0');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortByDateDesc(parts).filter((p) => {
      if (typeFilter !== 'الكل' && p.type !== typeFilter) return false;
      if (onlyLow && p.quantity > p.alertThreshold) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        (p.colorOrSpec || '').toLowerCase().includes(q)
      );
    });
  }, [parts, search, typeFilter, onlyLow]);

  const inventoryValue = useMemo(
    () =>
      filtered.reduce(
        (sum, p) => sum + (Number(p.sellPrice) || 0) * (Number(p.quantity) || 0),
        0
      ),
    [filtered]
  );

  const adjustQty = (partId: string, delta: number) => {
    onSave(
      parts.map((p) =>
        p.id === partId
          ? { ...p, quantity: Math.max(0, (Number(p.quantity) || 0) + delta) }
          : p
      )
    );
  };

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setType('أقمشة (أثواب)');
    setUnit('كيلو');
    setColorOrSpec('');
    setQuantity('1');
    setAlertThreshold('10');
    setBuyPrice('0');
    setSellPrice('0');
    setModalOpen(true);
  };

  const openEdit = (p: Part) => {
    setEditingId(p.id);
    setName(p.name);
    setType(p.type);
    setUnit(p.unit || 'كيلو');
    setColorOrSpec(p.colorOrSpec || '');
    setQuantity(String(p.quantity));
    setAlertThreshold(String(p.alertThreshold));
    setBuyPrice(String(p.buyPrice));
    setSellPrice(String(p.sellPrice));
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'يرجى إدخال اسم الخامة أو الصنف');
      return;
    }

    const qty = Math.max(0, Number(quantity) || 0);
    const thresh = Math.max(0, Number(alertThreshold) || 0);
    const buy = Math.max(0, Number(buyPrice) || 0);
    const sell = Math.max(0, Number(sellPrice) || 0);

    if (editingId) {
      onSave(
        parts.map((p) =>
          p.id === editingId
            ? {
                ...p,
                name: name.trim(),
                type,
                unit,
                colorOrSpec: colorOrSpec.trim(),
                quantity: qty,
                alertThreshold: thresh,
                buyPrice: buy,
                sellPrice: sell,
              }
            : p
        )
      );
      onNotify('success', 'تم تحديث بيانات الخامة / المنتج');
    } else {
      const next: Part = {
        id: uid('mat'),
        name: name.trim(),
        type,
        unit,
        colorOrSpec: colorOrSpec.trim(),
        quantity: qty,
        alertThreshold: thresh,
        buyPrice: buy,
        sellPrice: sell,
        date: todayISO(),
        createdAt: Date.now(),
      };
      onSave([next, ...parts]);
      onNotify('success', 'تمت إضافة الصنف إلى مخزن المصنع');
    }
    setModalOpen(false);
  };

  const handleDelete = (p: Part) => {
    onRequestConfirm(
      'حذف خامة / منتج',
      `هل أنت متأكد من حذف "${p.name}" من المخزون؟`,
      () => {
        onSave(parts.filter((item) => item.id !== p.id));
        onNotify('success', 'تم حذف الصنف من المخزون');
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold">مخزن الأقمشة والخامات والمنتج التام</h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            عدد الأصناف: {filtered.length} · القيمة الإجمالية للتقييم:{' '}
            <span className="tabular-nums font-semibold text-emerald-400">
              {formatMoney(inventoryValue)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PrintExportMenu
            onNotify={onNotify}
            getPayload={() => ({
              title: 'تقرير مخزون الأقمشة والخامات والبالات',
              filenameBase: 'factory_materials',
              watermark,
              appName,
              appSubtitle,
              customLogo,
              columns: [
                { key: 'name', label: 'الصنف' },
                { key: 'type', label: 'التصنيف' },
                { key: 'quantity', label: 'الرصيد' },
                { key: 'alertThreshold', label: 'حد النقص' },
                { key: 'buyPrice', label: 'التكلفة' },
                { key: 'sellPrice', label: 'سعر الجملة' },
                { key: 'totalValue', label: 'إجمالي القيمة' },
              ],
              rows: filtered.map((p) => ({
                name: `${p.name}${p.colorOrSpec ? ' (' + p.colorOrSpec + ')' : ''}`,
                type: p.type,
                quantity: `${p.quantity} ${p.unit || ''}`,
                alertThreshold: p.alertThreshold,
                buyPrice: formatMoney(p.buyPrice),
                sellPrice: formatMoney(p.sellPrice),
                totalValue: formatMoney(p.sellPrice * p.quantity),
              })),
              totalsLabel: 'إجمالي قيمة المخزون المتوفر',
              totalsValue: formatMoney(inventoryValue),
            })}
          />
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-950 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة خامة / بالة</span>
          </button>
        </div>
      </div>

      <div
        className="theme-card rounded-xl border p-3.5 flex flex-col md:flex-row items-stretch md:items-center gap-3"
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
            placeholder="بحث باسم القماش، اللون، الإكسسوار، أو البالة..."
            className="w-full pr-9 pl-3 py-2 rounded-lg border text-sm focus:outline-none focus:border-cyan-400"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
            }}
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border text-sm"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <option value="الكل">كل التصنيفات</option>
          {MATERIAL_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          className={`px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            onlyLow
              ? 'bg-amber-500/20 border-amber-500 text-amber-300'
              : 'hover:bg-white/5'
          }`}
          style={!onlyLow ? { borderColor: 'var(--border-subtle)' } : undefined}
        >
          النواقص فقط
        </button>
      </div>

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
                <th className="py-3 px-3 font-semibold">الخامة / المنتج</th>
                <th className="py-3 px-3 font-semibold">التصنيف</th>
                <th className="py-3 px-3 font-semibold">الرصيد والوحدة</th>
                <th className="py-3 px-3 font-semibold">حد النقص</th>
                <th className="py-3 px-3 font-semibold">التكلفة</th>
                <th className="py-3 px-3 font-semibold">سعر الجملة</th>
                <th className="py-3 px-3 font-semibold">الهامش</th>
                <th className="py-3 px-3 font-semibold">الحالة</th>
                <th className="py-3 px-3 font-semibold text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 text-center text-sm"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    لا توجد خامات أو منتجات مطابقة.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isLow = p.quantity <= p.alertThreshold;
                  const margin = (Number(p.sellPrice) || 0) - (Number(p.buyPrice) || 0);
                  return (
                    <tr
                      key={p.id}
                      className={`border-b last:border-b-0 transition-colors ${
                        isLow ? 'bg-amber-500/5 hover:bg-amber-500/10' : 'hover:bg-white/5'
                      }`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="py-3 px-3">
                        <div className="font-bold">{p.name}</div>
                        {p.colorOrSpec && (
                          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {p.colorOrSpec}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">{p.type}</td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustQty(p.id, -1)}
                            className="w-6 h-6 rounded border flex items-center justify-center hover:bg-white/10 cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title="إنقاص 1"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`min-w-[44px] text-center tabular-nums font-bold ${
                              isLow ? 'text-amber-400' : ''
                            }`}
                          >
                            {p.quantity} {p.unit || ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQty(p.id, 1)}
                            className="w-6 h-6 rounded border flex items-center justify-center hover:bg-white/10 cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title="زيادة 1"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {p.alertThreshold}
                      </td>
                      <td className="py-3 px-3 tabular-nums">{formatMoney(p.buyPrice)}</td>
                      <td className="py-3 px-3 tabular-nums font-semibold text-emerald-400">
                        {formatMoney(p.sellPrice)}
                      </td>
                      <td
                        className={`py-3 px-3 tabular-nums font-semibold ${
                          margin >= 0 ? 'text-cyan-400' : 'text-rose-400'
                        }`}
                      >
                        {formatMoney(margin)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>نقص</span>
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-semibold">متوفر</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 cursor-pointer"
                            title="تعديل"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl animate-[elgeniusFadeUp_0.2s_ease-out]"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                {editingId ? 'تعديل خامة / منتج' : 'إضافة خامة أو بالة جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    اسم الخامة / المنتج
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="قماش ميلتون / خيط أوفر / بالة تيشيرت"
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    التصنيف
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as PartCategory)}
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    وحدة القياس
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as MaterialUnit)}
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    الألوان / الوزن / المواصفات
                  </label>
                  <input
                    type="text"
                    value={colorOrSpec}
                    onChange={(e) => setColorOrSpec(e.target.value)}
                    placeholder="أسود وبيج — عرض 180 سم"
                    className="w-full px-3 py-2 rounded-lg border text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    الكمية
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    حد التنبيه
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={alertThreshold}
                    onChange={(e) => setAlertThreshold(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    التكلفة
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    سعر الجملة
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border text-sm tabular-nums"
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
                  حفظ الصنف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
