import { useState, useEffect } from "react";
import { Settings, Users, ArrowRightLeft, Star, Clock, DollarSign, X, Search } from "lucide-react";
import { Employee, ShiftRecord, loadScheduleData } from "./calendarTypes";

// ── Shift Analytics (п.6) ─────────────────────────────────────
function ShiftAnalyticsModal({ emp, shifts, onClose, onUpdateShifts }: {
  emp: Employee;
  shifts: ShiftRecord[];
  onClose: () => void;
  onUpdateShifts: (s: ShiftRecord[]) => void;
}) {
  const [mode, setMode] = useState<"week" | "month">("week");
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date(); const diff = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - diff); d.setHours(0,0,0,0); return d;
  });
  const [monthDate, setMonthDate] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [commentEdit, setCommentEdit] = useState<{ shiftId: string; value: string } | null>(null);
  const schedule = loadScheduleData();

  const RU_DOW = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
  const RU_MONTHS = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];

  const fmtDate = (s: string) => {
    const d = new Date(s);
    return `${d.getDate()} ${["янв","фев","мар","апр","май","июн","июл","авг","сен","окт","ноя","дек"][d.getMonth()]}`;
  };

  const days: string[] = [];
  if (mode === "week") {
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart); d.setDate(weekStart.getDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }
  } else {
    const y = monthDate.getFullYear(); const m = monthDate.getMonth();
    const count = new Date(y, m + 1, 0).getDate();
    for (let i = 1; i <= count; i++)
      days.push(`${y}-${String(m+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`);
  }

  const periodLabel = mode === "week"
    ? `${fmtDate(days[0])} – ${fmtDate(days[6])}`
    : `${RU_MONTHS[monthDate.getMonth()]} ${monthDate.getFullYear()}`;

  const navigate = (dir: number) => {
    if (mode === "week") setWeekStart(d => { const nd = new Date(d); nd.setDate(d.getDate() + 7*dir); return nd; });
    else setMonthDate(d => { const nd = new Date(d); nd.setMonth(nd.getMonth() + dir); return nd; });
  };

  const checkLate = (date: string, loginTime: string) => {
    const sched = schedule[emp.id]?.find(s => s.date === date);
    if (!sched) return false;
    const [lh, lm] = loginTime.split(":").map(Number);
    const [sh, sm] = sched.startTime.split(":").map(Number);
    return (lh * 60 + lm) > (sh * 60 + sm + 30);
  };

  const handleAdminComment = (shiftId: string, comment: string) => {
    onUpdateShifts(shifts.map(s => s.id === shiftId ? { ...s, adminComment: comment } : s));
  };

  const periodShifts = days.map(d => shifts.find(s => s.employeeId === emp.id && s.date === d)).filter(Boolean) as ShiftRecord[];
  const lateCount = periodShifts.filter(s => checkLate(s.date, s.loginTime)).length;
  const totalHours = days.reduce((sum, date) => {
    const sched = schedule[emp.id]?.find(s => s.date === date);
    if (!sched) return sum;
    const [sh, sm] = sched.startTime.split(":").map(Number);
    const [eh, em] = sched.endTime.split(":").map(Number);
    return sum + (eh * 60 + em - sh * 60 - sm) / 60;
  }, 0);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: emp.color }}>
              {emp.name.slice(0,1)}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{emp.name}</p>
              <p className="text-xs text-gray-400">Аналитика смен</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
              {(["week","month"] as const).map(m => (
                <button key={m} onClick={() => setMode(m)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-all ${mode === m ? "bg-white shadow-sm font-medium text-gray-900" : "text-gray-500"}`}>
                  {m === "week" ? "Неделя" : "Месяц"}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-gray-50 flex-shrink-0">
          <button onClick={() => navigate(-1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100">
            <span className="text-sm">‹</span>
          </button>
          <span className="text-sm font-semibold text-gray-700 flex-1 text-center">{periodLabel}</span>
          <button onClick={() => navigate(1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100">
            <span className="text-sm">›</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {days.map((date, i) => {
            const shift = shifts.find(s => s.employeeId === emp.id && s.date === date);
            const scheduled = schedule[emp.id]?.find(s => s.date === date);
            const late = shift ? checkLate(date, shift.loginTime) : false;
            const dowIdx = mode === "week" ? i : (new Date(date).getDay() + 6) % 7;
            return (
              <div key={date} className={`px-5 py-3 ${shift ? "" : "opacity-40"}`}>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <p className="text-sm font-semibold text-gray-800">{RU_DOW[dowIdx]} · {fmtDate(date)}</p>
                  {scheduled && (
                    <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                      по графику {scheduled.startTime}–{scheduled.endTime}
                    </span>
                  )}
                  {late && <span className="text-xs font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">⏰ Опоздание</span>}
                  {!shift && <span className="text-xs text-gray-400 ml-auto">Нет данных</span>}
                </div>
                {shift && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className={`rounded-xl px-3 py-2 ${late ? "bg-orange-50 border border-orange-200" : "bg-blue-50"}`}>
                      <p className="text-xs mb-0.5 flex items-center gap-1 text-blue-400"><Clock className="w-3 h-3" />Пришёл</p>
                      <p className={`text-sm font-bold ${late ? "text-orange-700" : "text-blue-700"}`}>{shift.loginTime}</p>
                    </div>
                    <div className="bg-green-50 rounded-xl px-3 py-2">
                      <p className="text-xs text-green-500 mb-0.5 flex items-center gap-1">
                        <DollarSign className="w-3 h-3" />Касса (приход)
                        {shift.employeeComment && (
                          <span className="relative group cursor-help ml-auto">
                            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                            <span className="absolute bottom-full right-0 mb-1 w-52 bg-gray-900 text-white text-xs rounded-xl p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 whitespace-pre-wrap">
                              💬 {shift.employeeComment}
                            </span>
                          </span>
                        )}
                        {shift.adminComment && (
                          <span className="relative group cursor-help">
                            <Star className="w-3 h-3 text-blue-400 fill-blue-400" />
                            <span className="absolute bottom-full right-0 mb-1 w-52 bg-gray-900 text-white text-xs rounded-xl p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 whitespace-pre-wrap">
                              🔵 {shift.adminComment}
                            </span>
                          </span>
                        )}
                        <button onClick={() => setCommentEdit({ shiftId: shift.id, value: shift.adminComment || "" })}
                          className="ml-auto text-gray-300 hover:text-blue-500 transition-colors">✎</button>
                      </p>
                      <p className="text-sm font-bold text-green-700">{shift.openCash.toLocaleString()} ₽</p>
                    </div>
                    <div className={`rounded-xl px-3 py-2 ${shift.closeCash !== undefined ? "bg-orange-50" : "bg-gray-50"}`}>
                      <p className="text-xs text-orange-400 mb-0.5 flex items-center gap-1"><DollarSign className="w-3 h-3" />Касса (уход)</p>
                      <p className="text-sm font-bold text-orange-700">{shift.closeCash !== undefined ? `${shift.closeCash.toLocaleString()} ₽` : "—"}</p>
                    </div>
                    <div className={`rounded-xl px-3 py-2 ${shift.closeTime ? "bg-purple-50" : "bg-gray-50"}`}>
                      <p className="text-xs text-purple-400 mb-0.5 flex items-center gap-1"><Clock className="w-3 h-3" />Ушёл</p>
                      <p className="text-sm font-bold text-purple-700">{shift.closeTime || "—"}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="border-t border-gray-100 px-5 py-3 flex-shrink-0 bg-gray-50/60">
          <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide mb-2">Итого за период</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-xl px-3 py-2 text-center border border-gray-100 shadow-sm">
              <p className="text-xs text-gray-400">Смен</p>
              <p className="text-xl font-bold text-gray-900">{periodShifts.length}</p>
            </div>
            <div className="bg-white rounded-xl px-3 py-2 text-center border border-gray-100 shadow-sm">
              <p className="text-xs text-gray-400">Часов по графику</p>
              <p className="text-xl font-bold text-blue-700">{Math.round(totalHours * 10) / 10}</p>
            </div>
            <div className={`rounded-xl px-3 py-2 text-center border shadow-sm ${lateCount > 0 ? "bg-orange-50 border-orange-200" : "bg-white border-gray-100"}`}>
              <p className={`text-xs ${lateCount > 0 ? "text-orange-500" : "text-gray-400"}`}>Опозданий</p>
              <p className={`text-xl font-bold ${lateCount > 0 ? "text-orange-600" : "text-gray-300"}`}>{lateCount}</p>
            </div>
          </div>
        </div>

        {commentEdit && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10 rounded-2xl">
            <div className="bg-white rounded-2xl shadow-xl p-5 w-80">
              <p className="text-sm font-semibold text-gray-800 mb-1">Комментарий администратора</p>
              <p className="text-xs text-gray-400 mb-3">Отображается как 🔵 рядом с кассой</p>
              <textarea value={commentEdit.value} onChange={e => setCommentEdit(c => c ? { ...c, value: e.target.value } : null)}
                rows={3} autoFocus placeholder="Введите комментарий..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400 resize-none" />
              <div className="flex gap-2 mt-3">
                <button onClick={() => setCommentEdit(null)} className="flex-1 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">Отмена</button>
                <button onClick={() => { handleAdminComment(commentEdit.shiftId, commentEdit.value); setCommentEdit(null); }}
                  className="flex-1 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Сохранить</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Shift Handover list ───────────────────────────────────────
function ShiftHandoverModal({ employees, shifts, onClose, onUpdateShifts }: {
  employees: Employee[];
  shifts: ShiftRecord[];
  onClose: () => void;
  onUpdateShifts: (s: ShiftRecord[]) => void;
}) {
  const [selected, setSelected] = useState<Employee | null>(null);
  const [search, setSearch] = useState("");
  const active = employees.filter(e => !e.isArchived && e.name.toLowerCase().includes(search.toLowerCase()));
  const today = new Date().toISOString().slice(0, 10);

  if (selected) {
    return <ShiftAnalyticsModal emp={selected} shifts={shifts} onClose={() => setSelected(null)} onUpdateShifts={onUpdateShifts} />;
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-500" />
            <p className="font-semibold text-gray-900">Пересменка</p>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {employees.filter(e => !e.isArchived).length > 4 && (
          <div className="px-4 pt-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Поиск сотрудника..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400" />
            </div>
          </div>
        )}

        <div className="p-3 space-y-1 max-h-80 overflow-y-auto">
          {active.length === 0 ? (
            <p className="py-8 text-center text-gray-400 text-sm">Нет сотрудников</p>
          ) : active.map(emp => {
            const todayShift = shifts.find(s => s.employeeId === emp.id && s.date === today);
            return (
              <button key={emp.id} onClick={() => setSelected(emp)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors text-left border border-transparent hover:border-gray-200">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ backgroundColor: emp.color }}>
                  {emp.name.slice(0,1)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-800">{emp.name}</p>
                  <p className="text-xs text-gray-400">{emp.role === "admin" ? "Администратор" : "Сотрудник"}</p>
                </div>
                <div className="text-right">
                  {todayShift ? (
                    <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-lg font-medium">
                      с {todayShift.loginTime}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-300">не работал</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Main SettingsView (только для сотрудников/администраторов) ──
interface SettingsViewProps {
  onBackup?: () => void;
  onRestore?: () => void;
  onOpenBlacklist?: () => void;
}

export function SettingsView({ onBackup, onRestore, onOpenBlacklist }: SettingsViewProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [handoverOpen, setHandoverOpen] = useState(false);

  useEffect(() => {
    fetch("/api/employees").then(r => r.ok ? r.json() : []).then(setEmployees).catch(() => {});
    fetch("/api/shifts").then(r => r.ok ? r.json() : []).then(setShifts).catch(() => {});
  }, []);

  const handleUpdateShifts = async (updated: ShiftRecord[]) => {
    setShifts(updated);
    try {
      await fetch("/api/shifts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(updated) });
    } catch {}
  };

  const active = employees.filter(e => !e.isArchived);

  return (
    <>
    <div className="flex-1 overflow-auto bg-slate-50">
      <div className="bg-white border-b border-gray-200 px-5 py-4 sticky top-0 z-10 shadow-sm">
        <h2 className="text-gray-900 font-bold text-lg flex items-center gap-2">
          <Settings className="w-5 h-5 text-blue-500" />
          Настройки
        </h2>
        <p className="text-xs text-gray-400 mt-0.5">Управление сменами и данными</p>
      </div>

      <div className="p-5 max-w-2xl mx-auto space-y-4">

        {/* Employees + Handover */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-500" />
              <p className="font-semibold text-gray-800">Сотрудники</p>
              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{active.length}</span>
            </div>
            <button onClick={() => setHandoverOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-medium rounded-xl transition-colors">
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Пересменка
            </button>
          </div>
          {active.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-gray-400">
              Нет активных сотрудников
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {active.map(emp => (
                <div key={emp.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ backgroundColor: emp.color }}>
                    {emp.name.slice(0,1)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{emp.name}</p>
                    <p className="text-xs text-gray-400">{emp.role === "admin" ? "Администратор" : "Сотрудник"}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Backup / Restore */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm divide-y divide-gray-100">
          <button onClick={onBackup} className="w-full flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors">
            <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-lg">💾</div>
            <div className="text-left flex-1">
              <p className="font-semibold text-gray-800">Сохранить бэкап</p>
              <p className="text-xs text-gray-400">Скачать все данные в файл .json</p>
            </div>
            <span className="text-gray-300">↓</span>
          </button>
          <button onClick={onRestore} className="w-full flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors">
            <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center text-lg">📂</div>
            <div className="text-left flex-1">
              <p className="font-semibold text-gray-800">Восстановить из бэкапа</p>
              <p className="text-xs text-gray-400">Загрузить данные из файла .json</p>
            </div>
            <span className="text-gray-300">↑</span>
          </button>
        </div>

        {/* Blacklist */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <button onClick={onOpenBlacklist} className="w-full flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors">
            <div className="w-9 h-9 rounded-xl bg-red-100 flex items-center justify-center text-lg">🚫</div>
            <div className="text-left flex-1">
              <p className="font-semibold text-gray-800">Чёрный список</p>
              <p className="text-xs text-gray-400">Контакты, перенесённые в чёрный список</p>
            </div>
            <span className="text-gray-300">→</span>
          </button>
        </div>

      </div>
    </div>

    {handoverOpen && (
      <ShiftHandoverModal
        employees={employees}
        shifts={shifts}
        onClose={() => setHandoverOpen(false)}
        onUpdateShifts={handleUpdateShifts}
      />
    )}
    </>
  );
}
