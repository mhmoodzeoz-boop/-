import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlarmClock,
  BellRing,
  CheckCircle2,
  Clock,
  Gamepad2,
  KeyRound,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ElgeniusDB,
  InventorySheet,
  ReminderItem,
  SectionId,
  Ticket,
  ToastMessage,
} from './types/elgenius';
import {
  addDaysISO,
  createDefaultDB,
  formatMoney,
  getActiveLogo,
  loadDB,
  saveDailySnapshot,
  saveDB,
  todayISO,
  uid,
} from './utils/storage';
import { SplashIntro } from './components/SplashIntro';
import { MouseCanvas } from './components/MouseCanvas';
import { Header } from './components/Header';
import {
  ConfirmModal,
  LogoModal,
  ToastContainer,
} from './components/ToastContainer';
import { DashboardView } from './components/DashboardView';
import { TicketsView } from './components/TicketsView';
import { TasksView } from './components/TasksView';
import { PartsView } from './components/PartsView';
import {
  AdvancesView,
  ExpensesView,
  IncomeView,
} from './components/FinanceViews';
import { InventoryView } from './components/InventoryView';
import { WarehousesView } from './components/WarehousesView';
import { RejectedTicketsView } from './components/RejectedTicketsView';
import { WhatsAppView } from './components/WhatsAppView';
import { SettingsView } from './components/SettingsView';
import { ArcadeView } from './components/arcade/ArcadeView';
import { ARCADE_PIN } from './utils/arcadeStorage';

function playAlarmChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const freqs = [660, 880, 1046.5];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.18);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.38);
    });
  } catch {
    // Ignore autoplay constraints before first click
  }
}

function isReminderDueNow(rem: ReminderItem, now: Date): boolean {
  if (rem.done) return false;
  if (rem.snoozedUntil && now.getTime() < rem.snoozedUntil) return false;

  const today = todayISO();
  if (rem.lastTriggeredDate === today) return false;

  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  if (rem.repeat === 'daily') {
    return rem.date <= today && rem.time <= hhmm;
  }
  if (rem.repeat === 'weekly') {
    const startDay = new Date(rem.date + 'T00:00:00').getDay();
    return rem.date <= today && now.getDay() === startDay && rem.time <= hhmm;
  }
  // 'once'
  if (rem.date < today) return true;
  if (rem.date === today) return rem.time <= hhmm;
  return false;
}

export default function App() {
  const [db, setDb] = useState<ElgeniusDB>(() => loadDB());
  const [activeSection, setActiveSection] = useState<SectionId>('dashboard');
  const [showSplash, setShowSplash] = useState(() => db.settings.animationsEnabled);
  const [isLocked, setIsLocked] = useState(() => Boolean(db.settings.pinCode));
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [arcadeModalOpen, setArcadeModalOpen] = useState(false);
  const [arcadePinInput, setArcadePinInput] = useState('');
  const [arcadePinError, setArcadePinError] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [whatsappTarget, setWhatsappTarget] = useState<{
    name: string;
    phone: string;
    draft?: string;
  } | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<ReminderItem | null>(null);

  // Desktop Single-PC Hardware Lock State (only triggers in packaged Desktop EXE/RPM)
  const [desktopLockState, setDesktopLockState] = useState<{
    locked: boolean;
    machineId: string;
  } | null>(null);
  const [activationCode, setActivationCode] = useState('');
  const [activationError, setActivationError] = useState('');

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const activeLogoSrc = getActiveLogo(db.settings.customLogo);
  const appName = db.settings.appName || 'تيكستايل برو';
  const appSubtitle =
    db.settings.appSubtitle || 'نظام إدارة مصنع الملابس وتوريد المكاتب والبالات';

  // Apply theme, animation preference, and dynamic document title
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', db.settings.theme);
    root.classList.toggle('animations-off', !db.settings.animationsEnabled);
    document.title = `${appName} — ${appSubtitle}`;
  }, [db.settings.theme, db.settings.animationsEnabled, appName, appSubtitle]);

  // Check Desktop Hardware License if running inside hardened Electron wrapper
  useEffect(() => {
    if (window.desktopBridge?.getLicenseStatus) {
      window.desktopBridge
        .getLicenseStatus()
        .then((status) => {
          if (status.locked) {
            setDesktopLockState({ locked: true, machineId: status.machineId });
          }
        })
        .catch(() => {});
    }
  }, []);

  // Auto-Daily Local Snapshot once per day
  useEffect(() => {
    const today = todayISO();
    if (db.settings.autoDailyBackup && db.settings.lastAutoBackupDate !== today) {
      saveDailySnapshot(db);
      setDb((prev) => {
        const next = {
          ...prev,
          settings: { ...prev.settings, lastAutoBackupDate: today },
        };
        saveDB(next);
        return next;
      });
    }
  }, [db.settings.autoDailyBackup, db.settings.lastAutoBackupDate]);

  // Secret Arcade shortcut Alt+G
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setArcadePinInput('');
        setArcadePinError(false);
        setArcadeModalOpen(true);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  // Live Background Reminder & Alarm Scheduler (runs every 15s)
  useEffect(() => {
    const checkReminders = () => {
      if (activeAlarm) return;
      const now = new Date();
      const due = db.reminders.find((r) => isReminderDueNow(r, now));
      if (due) {
        const today = todayISO();
        playAlarmChime();
        setActiveAlarm(due);
        setDb((prev) => {
          const next = {
            ...prev,
            reminders: prev.reminders.map((r) =>
              r.id === due.id ? { ...r, lastTriggeredDate: today } : r
            ),
          };
          saveDB(next);
          return next;
        });
      }
    };

    const timer = setInterval(checkReminders, 15000);
    const startupTimer = setTimeout(checkReminders, 3500);
    return () => {
      clearInterval(timer);
      clearTimeout(startupTimer);
    };
  }, [db.reminders, activeAlarm]);

  const updateDB = useCallback((updater: (prev: ElgeniusDB) => ElgeniusDB) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDB(next);
      return next;
    });
  }, []);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const requestConfirm = useCallback(
    (title: string, message: string, onConfirm: () => void) => {
      setConfirmState({
        open: true,
        title,
        message,
        onConfirm: () => {
          setConfirmState((s) => ({ ...s, open: false }));
          onConfirm();
        },
      });
    },
    []
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      updateDB((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [updateDB]
  );

  // Post Partial Deposit (عربون) to Income
  const handleReceiveDeposit = useCallback(
    (ticket: Ticket) => {
      const dep = Math.max(0, Number(ticket.deposit) || 0);
      if (dep <= 0) {
        notify('error', 'قيمة العربون تساوي صفر — عدّل الطلبية وأدخل قيمة العربون أولاً');
        return;
      }
      if (ticket.depositPosted) {
        notify('error', 'تم ترحيل العربون إلى سجل الدخل مسبقاً');
        return;
      }
      updateDB((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === ticket.id ? { ...t, depositPosted: true } : t
        ),
        income: [
          {
            id: uid('inc'),
            description: `عربون طلبية ${ticket.ticketNumber} (${ticket.customerName} - ${ticket.model || ticket.deviceType})`,
            amount: dep,
            date: todayISO(),
            paymentMethod: 'نقدي',
            createdAt: Date.now(),
          },
          ...prev.income,
        ],
      }));
      notify('success', `تم تحصيل عربون ${formatMoney(dep)} وترحيله لسجل الدخل`);
    },
    [updateDB, notify]
  );

  // Final Delivery & Collect Remaining (or Total if no deposit posted yet)
  const handleReceiveTicket = useCallback(
    (ticket: Ticket) => {
      const totalCost = Math.max(0, Number(ticket.cost) || 0);
      const depositAmt = Math.max(0, Number(ticket.deposit) || 0);
      const amountToPost = ticket.depositPosted
        ? Math.max(0, totalCost - depositAmt)
        : totalCost;

      updateDB((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === ticket.id
            ? {
                ...t,
                depositPosted: true,
                postedToIncome: true,
                status: 'تم التسليم',
              }
            : t
        ),
        income:
          amountToPost > 0
            ? [
                {
                  id: uid('inc'),
                  description: `${
                    ticket.depositPosted && depositAmt > 0 ? 'باقي حساب' : 'تحصيل كامل'
                  } طلبية ${ticket.ticketNumber} (${ticket.customerName} - ${ticket.model || ticket.deviceType})`,
                  amount: amountToPost,
                  date: todayISO(),
                  paymentMethod: 'نقدي',
                  createdAt: Date.now(),
                },
                ...prev.income,
              ]
            : prev.income,
      }));
      if (amountToPost > 0) {
        notify(
          'success',
          `تم التسليم وإضافة ${formatMoney(amountToPost)} إلى سجل الدخل تلقائياً`
        );
      } else {
        notify('success', `تم تسليم الطلبية ${ticket.ticketNumber} (مسددة بالكامل)`);
      }
    },
    [updateDB, notify]
  );

  const handleDeductPart = useCallback(
    (partId: string) => {
      updateDB((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === partId
            ? { ...p, quantity: Math.max(0, (Number(p.quantity) || 0) - 1) }
            : p
        ),
      }));
    },
    [updateDB]
  );

  const handleRejectTicket = useCallback(
    (ticketId: string, reason: string, returnedToCustomer: boolean) => {
      updateDB((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                rejected: true,
                rejectedReason: reason,
                rejectedDate: todayISO(),
                returnedToCustomer,
              }
            : t
        ),
      }));
      notify('success', 'تم تحويل الطلبية إلى قسم المرتجع والملغي');
    },
    [updateDB, notify]
  );

  const handleRestoreRejectedTicket = useCallback(
    (ticketId: string) => {
      updateDB((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === ticketId ? { ...t, rejected: false } : t
        ),
      }));
      notify('success', 'تمت إعادة الطلبية إلى جدول التشغيل بنجاح');
    },
    [updateDB, notify]
  );

  const handleToggleRejectedReturned = useCallback(
    (ticketId: string) => {
      updateDB((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === ticketId
            ? { ...t, returnedToCustomer: !t.returnedToCustomer }
            : t
        ),
      }));
    },
    [updateDB]
  );

  const handleDeleteRejectedTicket = useCallback(
    (ticket: Ticket) => {
      requestConfirm(
        'حذف سجل المرتجع',
        `هل أنت متأكد من حذف الطلبية رقم ${ticket.ticketNumber} نهائياً؟`,
        () => {
          updateDB((prev) => ({
            ...prev,
            tickets: prev.tickets.filter((t) => t.id !== ticket.id),
          }));
          notify('success', 'تم حذف السجل نهائياً');
        }
      );
    },
    [requestConfirm, updateDB, notify]
  );

  const handleSaveInventorySheets = useCallback(
    (sheets: InventorySheet[], nextActiveId?: string) => {
      updateDB((prev) => {
        const resolvedActiveId =
          nextActiveId ||
          prev.settings.activeInventorySheetId ||
          sheets[0]?.id ||
          'sheet_main';
        const activeSheet =
          sheets.find((s) => s.id === resolvedActiveId) || sheets[0];
        return {
          ...prev,
          inventory: activeSheet ? activeSheet.rows : prev.inventory,
          settings: {
            ...prev.settings,
            inventorySheets: sheets,
            activeInventorySheetId: resolvedActiveId,
            inventoryColumns: activeSheet
              ? activeSheet.columns
              : prev.settings.inventoryColumns,
          },
        };
      });
    },
    [updateDB]
  );

  const handleOpenWhatsAppChat = useCallback(
    (name: string, phone: string, draft?: string) => {
      setWhatsappTarget({ name, phone, draft });
      setActiveSection('whatsapp');
    },
    []
  );

  const handleSnoozeAlarm = (minutes: number) => {
    if (!activeAlarm) return;
    const targetMs = Date.now() + minutes * 60 * 1000;
    updateDB((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === activeAlarm.id
          ? { ...r, snoozedUntil: targetMs, lastTriggeredDate: undefined }
          : r
      ),
    }));
    setActiveAlarm(null);
    notify('success', `تم تأجيل التذكير لمدة ${minutes} دقيقة`);
  };

  const handleCompleteAlarm = () => {
    if (!activeAlarm) return;
    const rem = activeAlarm;
    updateDB((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => {
        if (r.id !== rem.id) return r;
        if (r.repeat === 'daily') {
          return { ...r, date: addDaysISO(1), snoozedUntil: undefined };
        }
        if (r.repeat === 'weekly') {
          return { ...r, date: addDaysISO(7), snoozedUntil: undefined };
        }
        return { ...r, done: true, snoozedUntil: undefined };
      }),
    }));
    setActiveAlarm(null);
    notify('success', 'تم تأكيد تنفيذ التذكير');
  };

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === db.settings.pinCode) {
      setIsLocked(false);
      setPinInput('');
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleArcadeUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (arcadePinInput.trim() === ARCADE_PIN) {
      setArcadeModalOpen(false);
      setArcadePinInput('');
      setArcadePinError(false);
      setActiveSection('arcade');
    } else {
      setArcadePinError(true);
    }
  };

  const handleActivateDesktop = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.desktopBridge?.activateLicense) return;
    const res = await window.desktopBridge.activateLicense(activationCode.trim());
    if (res.ok) {
      setDesktopLockState(null);
      notify('success', res.message || 'تم تفعيل النسخة على هذا الجهاز بنجاح');
    } else {
      setActivationError(res.message || 'كود التفعيل غير صالح لهذا الجهاز');
    }
  };

  const activeRemindersCount = db.reminders.filter((r) => !r.done).length;
  const rejectedCount = db.tickets.filter((t) => Boolean(t.rejected)).length;

  return (
    <div className="min-h-screen relative flex flex-col">
      {showSplash && (
        <SplashIntro
          enabled={db.settings.animationsEnabled}
          appName={appName}
          appSubtitle={appSubtitle}
          logoSrc={activeLogoSrc}
          onFinish={() => setShowSplash(false)}
        />
      )}

      {/* Hardware Machine Lock Screen (Desktop Only) */}
      {desktopLockState?.locked && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/95 backdrop-blur-lg p-4">
          <form
            onSubmit={handleActivateDesktop}
            className="w-full max-w-md rounded-2xl border border-rose-500/40 p-6 shadow-2xl space-y-4 text-center"
            style={{ backgroundColor: 'var(--bg-panel)' }}
          >
            <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
            <h2 className="text-lg font-extrabold text-rose-300">
              هذا البرنامج مرخص لجهاز آخر فقط
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              النسخة محمية ضد النسخ والنقل بين الأجهزة. لتفعيل التشغيل على هذا الكمبيوتر أدخل كود التفعيل الخاص بمعرف الجهاز التالي:
            </p>
            <div className="rounded-xl border p-3 font-mono-num text-sm font-extrabold text-cyan-300 select-all" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              {desktopLockState.machineId}
            </div>
            <input
              type="text"
              required
              value={activationCode}
              onChange={(e) => {
                setActivationCode(e.target.value);
                setActivationError('');
              }}
              placeholder="أدخل كود التفعيل (XXXX-XXXX-XXXX)"
              className="w-full px-4 py-2.5 rounded-xl border text-center font-mono-num text-sm uppercase"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            />
            {activationError && (
              <div className="text-xs font-bold text-rose-400">{activationError}</div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-slate-950 flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--primary)' }}
            >
              <KeyRound className="w-4 h-4" />
              <span>تفعيل على هذا الجهاز</span>
            </button>
          </form>
        </div>
      )}

      {/* PIN Lock Screen */}
      {isLocked && db.settings.pinCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
          <form
            onSubmit={handleUnlock}
            className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <img
              src={activeLogoSrc}
              alt={appName}
              className="w-20 h-20 rounded-full mx-auto object-cover border-2"
              style={{ borderColor: 'var(--primary)' }}
            />
            <div className="flex items-center justify-center gap-2 font-bold text-lg">
              <Lock className="w-5 h-5 text-amber-400" />
              <span>{appName} مقفل برقم سري</span>
            </div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              placeholder="أدخل الرقم السري (PIN)"
              className="w-full px-4 py-2.5 rounded-xl border text-center text-lg font-mono-num tracking-widest"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            />
            {pinError && (
              <div className="text-xs font-semibold text-rose-400">
                الرقم السري غير صحيح، حاول مرة أخرى.
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-slate-950 cursor-pointer hover:brightness-110"
              style={{ backgroundColor: 'var(--primary)' }}
            >
              فتح النظام
            </button>
          </form>
        </div>
      )}

      {/* Live Scheduled Reminder Alarm Modal */}
      {activeAlarm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-md rounded-2xl border-2 p-6 shadow-2xl space-y-4 animate-[elgeniusFadeUp_0.25s_ease-out]"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: activeAlarm.priority === 'عاجل' ? '#f43f5e' : 'var(--primary)',
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-400 font-extrabold">
                <BellRing className="w-6 h-6 animate-bounce" />
                <span>تذكير موعد من {appName}!</span>
              </div>
              <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-white/10">
                {activeAlarm.time}
              </span>
            </div>

            <div className="rounded-xl border p-4 space-y-1.5" style={{ backgroundColor: 'var(--bg-panel-alt)', borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-extrabold">{activeAlarm.title}</h3>
              {activeAlarm.notes && (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {activeAlarm.notes}
                </p>
              )}
              {(activeAlarm.clientName || activeAlarm.orderNumber) && (
                <div className="text-xs font-bold text-cyan-400 pt-1">
                  {activeAlarm.clientName} {activeAlarm.orderNumber ? `· ${activeAlarm.orderNumber}` : ''}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSnoozeAlarm(15)}
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-xs font-bold hover:bg-white/10 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>غفوة 15د</span>
              </button>
              <button
                type="button"
                onClick={() => handleSnoozeAlarm(60)}
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-xs font-bold hover:bg-white/10 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <AlarmClock className="w-3.5 h-3.5 text-cyan-400" />
                <span>غفوة ساعة</span>
              </button>
              <button
                type="button"
                onClick={handleCompleteAlarm}
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl text-xs font-extrabold text-slate-950 bg-emerald-400 hover:bg-emerald-300 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تم التنفيذ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <MouseCanvas
        effect={db.settings.mouseEffect}
        animationsEnabled={db.settings.animationsEnabled}
      />

      <Header
        activeSection={activeSection}
        appName={appName}
        appSubtitle={appSubtitle}
        logoSrc={activeLogoSrc}
        hasPin={Boolean(db.settings.pinCode)}
        returnsCount={rejectedCount}
        dueRemindersCount={activeRemindersCount}
        onSelectSection={setActiveSection}
        onOpenLogoModal={() => setLogoModalOpen(true)}
        onLockScreen={() => setIsLocked(true)}
        onTriggerSecretArcade={() => {
          setArcadePinInput('');
          setArcadePinError(false);
          setArcadeModalOpen(true);
        }}
      />

      <main className="relative z-10 flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        <div key={activeSection} className="animate-[elgeniusFadeUp_0.28s_ease-out]">
          {activeSection === 'dashboard' && (
            <DashboardView
              db={db}
              onNavigate={setActiveSection}
              onChangeDashboardStyle={(dashboardStyle) =>
                handleUpdateSettings({ dashboardStyle })
              }
              onNotify={notify}
            />
          )}

          {activeSection === 'orders' && (
            <TicketsView
              tickets={db.tickets}
              parts={db.parts}
              shopPhone={db.settings.shopPhone}
              shopAddress={db.settings.shopAddress}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(tickets) => updateDB((p) => ({ ...p, tickets }))}
              onReceiveDeposit={handleReceiveDeposit}
              onReceiveTicket={handleReceiveTicket}
              onRejectTicket={handleRejectTicket}
              onDeductPart={handleDeductPart}
              onOpenWhatsAppChat={(name, phone, orderNumber) =>
                handleOpenWhatsAppChat(
                  name,
                  phone,
                  orderNumber
                    ? `تحياتنا ${name}، بخصوص طلبيتكم رقم ${orderNumber} في ${appName}:`
                    : undefined
                )
              }
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'returns' && (
            <RejectedTicketsView
              tickets={db.tickets}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onRestoreTicket={handleRestoreRejectedTicket}
              onToggleReturned={handleToggleRejectedReturned}
              onDeleteTicket={handleDeleteRejectedTicket}
              onNotify={notify}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksView
              tasks={db.tasks}
              tickets={db.tickets}
              reminders={db.reminders}
              taskSortMode={db.settings.taskSortMode || 'manual'}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(tasks) => updateDB((p) => ({ ...p, tasks }))}
              onSaveReminders={(reminders) => updateDB((p) => ({ ...p, reminders }))}
              onChangeSortMode={(taskSortMode) => handleUpdateSettings({ taskSortMode })}
              onTestAlarmSound={playAlarmChime}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'warehouses' && (
            <WarehousesView
              warehouses={db.warehouses}
              transactions={db.warehouseTxs}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSaveWarehouses={(warehouses) =>
                updateDB((p) => ({ ...p, warehouses }))
              }
              onSaveTransactions={(warehouseTxs) =>
                updateDB((p) => ({ ...p, warehouseTxs }))
              }
              onOpenWhatsApp={handleOpenWhatsAppChat}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'materials' && (
            <PartsView
              parts={db.parts}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(parts) => updateDB((p) => ({ ...p, parts }))}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'whatsapp' && (
            <WhatsAppView
              tickets={db.tickets}
              warehouses={db.warehouses}
              warehouseTxs={db.warehouseTxs}
              messages={db.whatsappMessages}
              appName={appName}
              initialTarget={whatsappTarget}
              onSaveMessages={(whatsappMessages) =>
                updateDB((p) => ({ ...p, whatsappMessages }))
              }
              onNotify={notify}
            />
          )}

          {activeSection === 'income' && (
            <IncomeView
              records={db.income}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(income) => updateDB((p) => ({ ...p, income }))}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'expenses' && (
            <ExpensesView
              records={db.expenses}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(expenses) => updateDB((p) => ({ ...p, expenses }))}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'advances' && (
            <AdvancesView
              records={db.advances}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSave={(advances) => updateDB((p) => ({ ...p, advances }))}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'inventory' && (
            <InventoryView
              sheets={db.settings.inventorySheets}
              activeSheetId={db.settings.activeInventorySheetId}
              scratchCells={db.settings.scratchCells}
              watermark={db.settings.printWatermark}
              appName={appName}
              appSubtitle={appSubtitle}
              customLogo={db.settings.customLogo}
              onSaveSheets={handleSaveInventorySheets}
              onSaveScratchCells={(scratchCells) =>
                handleUpdateSettings({ scratchCells })
              }
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              db={db}
              onUpdateSettings={handleUpdateSettings}
              onRestoreDB={(restored) => {
                saveDB(restored);
                setDb(restored);
              }}
              onClearAllData={() => {
                updateDB(() => createDefaultDB());
              }}
              onRequestConfirm={requestConfirm}
              onNotify={notify}
            />
          )}

          {activeSection === 'arcade' && (
            <ArcadeView
              onExitAndHide={() => setActiveSection('dashboard')}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      {arcadeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <form
            onSubmit={handleArcadeUnlock}
            className="w-full max-w-xs rounded-2xl border p-6 text-center shadow-2xl space-y-4 animate-[elgeniusFadeUp_0.2s_ease-out]"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Gamepad2 className="w-4 h-4" style={{ color: 'var(--primary)' }} />
                <span>دخول المنطقة السرية</span>
              </div>
              <button
                type="button"
                onClick={() => setArcadeModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={arcadePinInput}
              onChange={(e) => {
                setArcadePinInput(e.target.value);
                setArcadePinError(false);
              }}
              placeholder="أدخل كلمة المرور"
              className="w-full px-4 py-2.5 rounded-xl border text-center text-lg font-mono-num tracking-widest"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            />
            {arcadePinError && (
              <div className="text-xs font-semibold text-rose-400">
                كلمة المرور غير صحيحة
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl font-bold text-slate-950 cursor-pointer hover:brightness-110"
              style={{ backgroundColor: 'var(--primary)' }}
            >
              فتح الصالة
            </button>
          </form>
        </div>
      )}

      <LogoModal
        open={logoModalOpen}
        appName={appName}
        appSubtitle={appSubtitle}
        logoSrc={activeLogoSrc}
        onClose={() => setLogoModalOpen(false)}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </div>
  );
}
