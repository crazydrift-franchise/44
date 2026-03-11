import { useState, useEffect } from "react";
import {
  Shield, Save, Eye, EyeOff, Plus, Archive, RotateCcw,
  User, Lock, CheckCircle2, Loader2, AlertCircle, X, ChevronDown,
  Calendar, Clock, History, Search, Filter, ArrowRightLeft, LogOut
} from "lucide-react";
import {
  Employee, Manager, ASSIGNEE_COLORS,
  loadScheduleData, saveScheduleData, ScheduleData, timeTotalMins, minsToTimeStr
} from "./calendarTypes";
import { loadLog, LogEntry, fmtTs, logAction } from "../logger";
import type { AuthUser } from "./LoginView";

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

type SaveStatus = "idle" | "saving" | "saved" | "error";

// ── Small status pill ──────────────────────────────────────────
function StatusPill({ status }: { status: SaveStatus }) {
  if (status === "idle") return null;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
      status === "saving" ? "bg-blue-50 text-blue-600" :
      status === "saved"  ? "bg-green-50 text-green-600" :
                            "bg-red-50 text-red-600"
    }`}>
      {status === "saving" && <Loader2 className="w-3 h-3 animate-spin" />}
      {status === "saved"  && <CheckCircle2 className="w-3 h-3" />}
      {status === "error"  && <AlertCircle className="w-3 h-3" />}
      {status === "saving" ? "Сохранение..." : status === "saved" ? "Сохранено" : "Ошибка"}
    </span>
  );
}

// ── Employee Row ───────────────────────────────────────────────
function EmployeeRow({
  emp, onEdit, onArchiveToggle, onSchedule
}: {
  emp: Employee;
  onEdit: (emp: Employee) => void;
  onArchiveToggle: (id: string) => void;
  onSchedule: (emp: Employee) => void;
}) {
  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
      emp.isArchived
        ? "bg-gray-50 border-gray-100 opacity-60"
        : "bg-white border-gray-200 hover:border-blue-200 hover:shadow-sm"
    }`}>
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
        style={{ backgroundColor: emp.color }}
      >
        {emp.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-800 truncate">{emp.name}</span>
          {emp.isArchived && (
            <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-full">архив</span>
          )}
          <span className={`text-xs px-1.5 py-0.5 rounded-full ${
            emp.role === "admin"
              ? "bg-violet-100 text-violet-600"
              : "bg-blue-50 text-blue-600"
          }`}>
            {emp.role === "admin" ? "Администратор" : "Сотрудник"}
          </span>
        </div>
        <div className="text-xs text-gray-400 mt-0.5">Логин: <span className="font-mono">{emp.login}</span></div>
      </div>
      <div className="flex items-center gap-2">
        {!emp.isArchived && (
          <button
            onClick={() => onSchedule(emp)}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-green-200 text-green-700 hover:bg-green-50 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" />График
          </button>
        )}
        <button
          onClick={() => onEdit(emp)}
          className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600 transition-colors"
        >
          Изменить
        </button>
        <button
          onClick={() => onArchiveToggle(emp.id)}
          className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
            emp.isArchived
              ? "border-green-200 text-green-600 hover:bg-green-50"
              : "border-orange-200 text-orange-600 hover:bg-orange-50"
          }`}
        >
          {emp.isArchived ? "Восстановить" : "Архивировать"}
        </button>
      </div>
    </div>
  );
}

// ── Work Schedule Modal ────────────────────────────────────────
const DAY_START_MINS = 8 * 60;   // 08:00
const DAY_END_MINS   = 23 * 60;  // 23:00
const DAY_RANGE_MINS = DAY_END_MINS - DAY_START_MINS; // 900

const RU_MONTHS_SCHED = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const RU_DOW_SHORT = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];

function WorkScheduleModal({ emp, onClose }: { emp: Employee; onClose: () => void }) {
  const [schedMode, setSchedMode] = useState<"week"|"month">("month");
  const [viewDate, setViewDate] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [scheduleData, setScheduleData] = useState<ScheduleData>(loadScheduleData);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Default slider values for new days
  const DEFAULT_START = 9 * 60;  // 09:00 in total mins
  const DEFAULT_END   = 18 * 60; // 18:00

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // 0=Mon

  const empShifts: { date: string; startTime: string; endTime: string }[] = scheduleData[emp.id] || [];

  const getShift = (date: string) => empShifts.find(s => s.date === date);

  const today = new Date().toISOString().slice(0, 10);

  // Week view: Mon–Sun around viewDate
  const weekStart = (() => {
    const d = new Date(viewDate);
    const dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return d;
  })();
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart); d.setDate(weekStart.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const allDays = schedMode === "month"
    ? Array.from({ length: daysInMonth }, (_, i) => {
        const d = new Date(year, month, i + 1);
        return d.toISOString().slice(0, 10);
      })
    : weekDays;

  const selectedShift = selectedDate ? getShift(selectedDate) : null;
  const [startMins, setStartMins] = useState(DEFAULT_START);
  const [endMins, setEndMins]     = useState(DEFAULT_END);

  const selectDay = (date: string) => {
    setSelectedDate(date);
    const s = getShift(date);
    if (s) {
      setStartMins(timeTotalMins(s.startTime));
      setEndMins(timeTotalMins(s.endTime));
    } else {
      setStartMins(DEFAULT_START);
      setEndMins(DEFAULT_END);
    }
  };

  const toggleDay = (date: string) => {
    const existing = getShift(date);
    let updated: { date: string; startTime: string; endTime: string }[];
    if (existing) {
      updated = empShifts.filter(s => s.date !== date);
    } else {
      updated = [...empShifts, { date, startTime: minsToTimeStr(startMins), endTime: minsToTimeStr(endMins) }];
    }
    const newData = { ...scheduleData, [emp.id]: updated };
    setScheduleData(newData);
    saveScheduleData(newData);
    selectDay(date);
  };

  const applyTime = () => {
    if (!selectedDate) return;
    const updated = empShifts.map(s =>
      s.date === selectedDate
        ? { ...s, startTime: minsToTimeStr(startMins), endTime: minsToTimeStr(endMins) }
        : s
    );
    // if day doesn't exist, add it
    if (!getShift(selectedDate)) {
      updated.push({ date: selectedDate, startTime: minsToTimeStr(startMins), endTime: minsToTimeStr(endMins) });
    }
    const newData = { ...scheduleData, [emp.id]: updated };
    setScheduleData(newData);
    saveScheduleData(newData);
  };

  // Slider input = 0..900 (minutes offset from 08:00)
  const sliderToMins = (v: number) => DAY_START_MINS + v;
  const minsToSlider = (m: number) => m - DAY_START_MINS;

  const navigate = (dir: number) => {
    setViewDate(d => {
      const nd = new Date(d);
      if (schedMode === "month") nd.setMonth(nd.getMonth() + dir);
      else nd.setDate(nd.getDate() + 7 * dir);
      return nd;
    });
  };

  const periodLabel = schedMode === "month"
    ? `${RU_MONTHS_SCHED[month]} ${year}`
    : `${weekDays[0].slice(8)} – ${weekDays[6].slice(8)} (${RU_MONTHS_SCHED[new Date(weekDays[0]).getMonth()]})`;

  const workingCount = empShifts.filter(s => {
    const d = new Date(s.date);
    if (schedMode === "month") return d.getFullYear() === year && d.getMonth() === month;
    return weekDays.includes(s.date);
  }).length;

  const totalHours = empShifts
    .filter(s => {
      const d = new Date(s.date);
      if (schedMode === "month") return d.getFullYear() === year && d.getMonth() === month;
      return weekDays.includes(s.date);
    })
    .reduce((sum, s) => sum + (timeTotalMins(s.endTime) - timeTotalMins(s.startTime)) / 60, 0);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: emp.color }}>
              {emp.name.slice(0,1)}
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-sm">{emp.name}</p>
              <p className="text-xs text-gray-400">График работы</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
              {(["week","month"] as const).map(m => (
                <button key={m} onClick={() => setSchedMode(m)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-all ${schedMode === m ? "bg-white shadow-sm text-gray-900 font-medium" : "text-gray-500"}`}>
                  {m === "week" ? "Неделя" : "Месяц"}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Navigation */}
          <div className="flex items-center justify-between">
            <button onClick={() => navigate(-1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors">
              <ChevronDown className="w-4 h-4 rotate-90" />
            </button>
            <span className="text-sm font-semibold text-gray-800">{periodLabel}</span>
            <button onClick={() => navigate(1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors">
              <ChevronDown className="w-4 h-4 -rotate-90" />
            </button>
          </div>

          {schedMode === "month" ? (
            <>
              {/* Month Calendar */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {RU_DOW_SHORT.map(d => (
                  <div key={d} className="text-center text-xs text-gray-400 font-medium py-0.5">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} />)}
                {allDays.map(date => {
                  const shift = getShift(date);
                  const isSelected = selectedDate === date;
                  const isToday = date === today;
                  return (
                    <button key={date} onClick={() => { toggleDay(date); selectDay(date); }}
                      className={`aspect-square rounded-lg flex flex-col items-center justify-center transition-all border-2 ${
                        isSelected ? "border-blue-400" : "border-transparent"
                      } ${shift ? "shadow-sm" : isToday ? "border-blue-200" : "hover:bg-gray-50"}`}
                      style={shift ? { backgroundColor: emp.color + "33", color: emp.color } : {}}
                    >
                      <span className={`font-semibold leading-none ${shift ? "" : isToday ? "text-blue-600" : "text-gray-700"}`} style={{ fontSize: 13 }}>
                        {new Date(date).getDate()}
                      </span>
                      {shift && (
                        <span className="leading-none mt-0.5" style={{ fontSize: 8, color: emp.color }}>
                          {shift.startTime.slice(0,5).replace(":00","")}-{shift.endTime.slice(0,5).replace(":00","")}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Week view */
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((date, i) => {
                const shift = getShift(date);
                const isSelected = selectedDate === date;
                const isToday = date === today;
                const isWeekend = i >= 5;
                return (
                  <button key={date} onClick={() => { toggleDay(date); selectDay(date); }}
                    className={`rounded-xl p-2 flex flex-col items-center gap-1 transition-all border-2 ${
                      isSelected ? "border-blue-400" : "border-transparent"
                    } ${shift ? "shadow-sm" : isWeekend ? "bg-orange-50 hover:bg-orange-100" : "bg-gray-50 hover:bg-gray-100"}`}
                    style={shift ? { backgroundColor: emp.color + "22" } : {}}
                  >
                    <span className={`text-xs font-medium ${isToday ? "text-blue-600" : isWeekend ? "text-orange-500" : "text-gray-500"}`}>
                      {RU_DOW_SHORT[i]}
                    </span>
                    <span className={`text-base font-bold ${isToday ? "text-blue-600" : "text-gray-800"}`}>
                      {new Date(date).getDate()}
                    </span>
                    {shift ? (
                      <span className="text-xs font-semibold rounded-md px-1 py-0.5 text-white leading-none"
                        style={{ backgroundColor: emp.color, fontSize: 10 }}>
                        {shift.startTime.replace(":00","")}&ndash;{shift.endTime.replace(":00","")}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Time sliders - shown when day selected */}
          {selectedDate && (
            <div className="bg-blue-50 rounded-xl p-4 space-y-3 border border-blue-100">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-blue-800 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  {new Date(selectedDate).toLocaleDateString("ru", { day: "numeric", month: "long" })}
                  {selectedShift ? " · изменить время" : " · задать время"}
                </p>
                {!selectedShift && (
                  <span className="text-xs text-blue-500 bg-blue-100 px-2 py-1 rounded-lg">
                    Кликните на день чтобы включить смену
                  </span>
                )}
              </div>

              {/* Start time slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-blue-700">
                  <span>Начало смены</span>
                  <span className="font-bold">{minsToTimeStr(startMins)}</span>
                </div>
                <input type="range" min={0} max={DAY_RANGE_MINS} step={15}
                  value={minsToSlider(startMins)}
                  onChange={e => {
                    const v = sliderToMins(Number(e.target.value));
                    setStartMins(v);
                    if (v >= endMins) setEndMins(Math.min(DAY_END_MINS, v + 60));
                  }}
                  className="w-full accent-blue-600 h-2 cursor-pointer"
                />
                <div className="flex justify-between text-xs text-blue-300">
                  <span>08:00</span><span>23:00</span>
                </div>
              </div>

              {/* End time slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-blue-700">
                  <span>Конец смены</span>
                  <span className="font-bold">{minsToTimeStr(endMins)}</span>
                </div>
                <input type="range" min={0} max={DAY_RANGE_MINS} step={15}
                  value={minsToSlider(endMins)}
                  onChange={e => {
                    const v = sliderToMins(Number(e.target.value));
                    setEndMins(v);
                    if (v <= startMins) setStartMins(Math.max(DAY_START_MINS, v - 60));
                  }}
                  className="w-full accent-blue-600 h-2 cursor-pointer"
                />
                <div className="flex justify-between text-xs text-blue-300">
                  <span>08:00</span><span>23:00</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <div className="flex-1 bg-white rounded-lg p-2 text-center border border-blue-200">
                  <p className="text-xs text-blue-500">Длительность</p>
                  <p className="text-sm font-bold text-blue-800">
                    {Math.round((endMins - startMins) / 60 * 10) / 10} ч
                  </p>
                </div>
                {selectedShift && (
                  <button onClick={applyTime}
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors">
                    Сохранить время
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Period summary */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-green-50 rounded-xl p-3 text-center">
              <p className="text-xs text-green-600">Смен в периоде</p>
              <p className="text-2xl font-bold text-green-700">{workingCount}</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-center">
              <p className="text-xs text-blue-600">Часов в периоде</p>
              <p className="text-2xl font-bold text-blue-700">{Math.round(totalHours * 10) / 10}</p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-sm font-medium transition-colors">
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Employee Form Modal ────────────────────────────────────────
function EmployeeModal({
  emp, onSave, onClose, existingLogins
}: {
  emp: Employee | null;
  onSave: (emp: Employee) => void;
  onClose: () => void;
  existingLogins: string[];
}) {
  const isNew = !emp;
  const [name, setName]         = useState(emp?.name ?? "");
  const [login, setLogin]       = useState(emp?.login ?? "");
  const [password, setPassword] = useState(emp?.password ?? "");
  const [role, setRole]         = useState<Employee["role"]>(emp?.role ?? "employee");
  const [showPw, setShowPw]     = useState(false);
  const [errors, setErrors]     = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Введите ФИО";
    if (!login.trim()) e.login = "Введите логин";
    else if (login === "manager") e.login = "Логин 'manager' зарезервирован";
    else if (isNew && existingLogins.includes(login.trim())) e.login = "Этот логин уже занят";
    if (!password.trim()) e.password = "Введите пароль";
    else if (password.length < 4) e.password = "Минимум 4 символа";
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    const color = emp?.color ?? ASSIGNEE_COLORS[Math.floor(Math.random() * ASSIGNEE_COLORS.length)];
    onSave({
      id: emp?.id ?? genId(),
      name: name.trim(),
      login: login.trim(),
      password,
      role,
      isArchived: emp?.isArchived ?? false,
      color,
      createdAt: emp?.createdAt ?? new Date().toISOString().slice(0, 10),
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">{isNew ? "Новый сотрудник" : "Изменить сотрудника"}</h3>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* ФИО */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ФИО</label>
            <input
              value={name}
              onChange={e => { setName(e.target.value); setErrors(p => ({ ...p, name: "" })); }}
              placeholder="Иванов Иван Иванович"
              className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                errors.name ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-blue-400 focus:bg-white"
              }`}
            />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
          </div>

          {/* Логин */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Логин</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={login}
                onChange={e => { setLogin(e.target.value); setErrors(p => ({ ...p, login: "" })); }}
                placeholder="ivanov"
                disabled={!isNew}
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                  !isNew ? "bg-gray-100 text-gray-500 cursor-not-allowed border-gray-200" :
                  errors.login ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-blue-400 focus:bg-white"
                }`}
              />
            </div>
            {errors.login && <p className="text-xs text-red-500 mt-1">{errors.login}</p>}
            {!isNew && <p className="text-xs text-gray-400 mt-1">Логин нельзя изменить</p>}
          </div>

          {/* Пароль */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Пароль</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={e => { setPassword(e.target.value); setErrors(p => ({ ...p, password: "" })); }}
                placeholder="Минимум 4 символа"
                className={`w-full pl-9 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                  errors.password ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-blue-400 focus:bg-white"
                }`}
              />
              <button onClick={() => setShowPw(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
          </div>

          {/* Роль */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Роль</label>
            <div className="relative">
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <select
                value={role}
                onChange={e => setRole(e.target.value as Employee["role"])}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all appearance-none"
              >
                <option value="employee">Сотрудник</option>
                <option value="admin">Администратор</option>
              </select>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors">
            Отмена
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors"
          >
            <Save className="w-4 h-4" />
            {isNew ? "Создать" : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main ManagerPanel ──────────────────────────────────────────
// ── Activity Log Modal ─────────────────────────────────────────
function ActivityLogModal({ onClose }: { onClose: () => void }) {
  const [entries] = useState<LogEntry[]>(() => loadLog().reverse()); // newest first
  const [filterEmp, setFilterEmp] = useState<string>("all");
  const [filterDate, setFilterDate] = useState("");
  const [search, setSearch] = useState("");

  // Unique employees from log
  const empList = Array.from(
    new Map(entries.map(e => [e.whoId, e.who])).entries()
  ).map(([id, name]) => ({ id, name }));

  const filtered = entries.filter(e => {
    if (filterEmp !== "all" && e.whoId !== filterEmp) return false;
    if (filterDate && !e.ts.startsWith(filterDate)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!e.action.toLowerCase().includes(q) && !e.page.toLowerCase().includes(q) && !e.who.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const PAGE_COLORS: Record<string, string> = {
    "Вход": "#3B82F6", "Система": "#6366F1", "Смена": "#10B981",
    "Канбан": "#F59E0B", "Линейный": "#8B5CF6", "Коммуникации": "#EC4899",
    "Отчёт": "#14B8A6", "График": "#22C55E", "Настройки": "#64748B",
    "Панель управленца": "#7C3AED",
  };
  const pageColor = (p: string) => {
    for (const [k, v] of Object.entries(PAGE_COLORS)) {
      if (p.includes(k)) return v;
    }
    return "#9CA3AF";
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-violet-500" />
            <p className="font-semibold text-gray-900">История действий</p>
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{filtered.length} записей</span>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-gray-50 flex gap-2 flex-wrap flex-shrink-0">
          {/* Employee filter */}
          <select
            value={filterEmp}
            onChange={e => setFilterEmp(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-sm text-gray-700 bg-white outline-none focus:border-blue-400"
          >
            <option value="all">Все сотрудники</option>
            {empList.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>

          {/* Date filter */}
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-sm text-gray-700 outline-none focus:border-blue-400"
          />

          {/* Search */}
          <div className="relative flex-1 min-w-[140px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Поиск по действию..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-400"
            />
          </div>

          {(filterEmp !== "all" || filterDate || search) && (
            <button
              onClick={() => { setFilterEmp("all"); setFilterDate(""); setSearch(""); }}
              className="px-3 py-1.5 text-xs text-gray-500 hover:text-red-500 border border-gray-200 rounded-xl transition-colors"
            >
              Сбросить
            </button>
          )}
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <History className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm">Нет записей</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 border-b border-gray-100 z-10">
                <tr>
                  <th className="text-left px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide w-36">Время</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide w-32">Сотрудник</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Действие</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide w-28">Страница</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(e => (
                  <tr key={e.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-5 py-2.5 text-xs text-gray-400 font-mono whitespace-nowrap">{fmtTs(e.ts)}</td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs font-semibold text-gray-700">{e.who}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-800">{e.action}</td>
                    <td className="px-3 py-2.5">
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: pageColor(e.page) }}>
                        {e.page}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-100 flex-shrink-0 flex items-center justify-between">
          <p className="text-xs text-gray-400">Хранятся 180 дней</p>
          <button onClick={onClose} className="px-4 py-2 bg-gray-900 text-white text-sm rounded-xl hover:bg-gray-800 transition-colors">
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}

export function ManagerPanel({ currentUser, onLogout }: { currentUser: AuthUser; onLogout: () => void }) {
  const [employees, setEmployees]   = useState<Employee[]>([]);
  const [manager, setManager]       = useState<Manager>({ name: "", password: "admin" });
  const [loading, setLoading]       = useState(true);

  const [managerName, setManagerName]       = useState("");
  const [managerPw, setManagerPw]           = useState("");
  const [managerPwConfirm, setManagerPwConfirm] = useState("");
  const [showManagerPw, setShowManagerPw]   = useState(false);
  const [managerStatus, setManagerStatus]   = useState<SaveStatus>("idle");
  const [managerError, setManagerError]     = useState("");

  const [editEmp, setEditEmp]       = useState<Employee | null | "new">(null);
  const [empStatus, setEmpStatus]   = useState<SaveStatus>("idle");
  const [showArchived, setShowArchived] = useState(false);
  const [scheduleEmp, setScheduleEmp] = useState<Employee | null>(null);
  const [logOpen, setLogOpen]       = useState(false);
  const [maxDailyComm, setMaxDailyComm] = useState(50);

  useEffect(() => {
    Promise.all([
      fetch("/api/employees").then(r => r.json()),
      fetch("/api/manager").then(r => r.json()),
    ]).then(([emps, mgr]) => {
      setEmployees(emps || []);
      setManager(mgr || { name: "", password: "admin" });
      setManagerName(mgr?.name || "");
    }).finally(() => setLoading(false));
  }, []);

  // ── Save manager ──────────────────────────────────────────────
  const saveManager = async () => {
    if (managerPw && managerPw !== managerPwConfirm) {
      setManagerError("Пароли не совпадают");
      return;
    }
    setManagerError("");
    setManagerStatus("saving");
    const updated: Manager = {
      name: managerName.trim(),
      password: managerPw || manager.password,
    };
    try {
      await fetch("/api/manager", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      setManager(updated);
      setManagerPw(""); setManagerPwConfirm("");
      setManagerStatus("saved");
    } catch { setManagerStatus("error"); }
    setTimeout(() => setManagerStatus("idle"), 2500);
  };

  // ── Save employees ─────────────────────────────────────────────
  const saveEmployees = async (list: Employee[]) => {
    setEmpStatus("saving");
    try {
      await fetch("/api/employees", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(list),
      });
      setEmpStatus("saved");
    } catch { setEmpStatus("error"); }
    setTimeout(() => setEmpStatus("idle"), 2500);
  };

  const handleEmployeeSave = (emp: Employee) => {
    const list = editEmp === "new"
      ? [...employees, emp]
      : employees.map(e => e.id === emp.id ? emp : e);
    setEmployees(list);
    saveEmployees(list);
    setEditEmp(null);
  };

  const toggleArchive = (id: string) => {
    const list = employees.map(e => e.id === id ? { ...e, isArchived: !e.isArchived } : e);
    setEmployees(list);
    saveEmployees(list);
  };

  const visible = employees.filter(e => showArchived ? e.isArchived : !e.isArchived);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 to-blue-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-200">
            <Shield className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900">Панель управляющего</h1>
            <p className="text-sm text-gray-500">Настройки системы и сотрудники</p>
          </div>
          <button
            onClick={() => setLogOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl hover:border-violet-300 hover:text-violet-700 shadow-sm transition-colors"
          >
            <History className="w-4 h-4" />
            История
          </button>
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-gray-500 text-sm rounded-xl hover:border-red-300 hover:text-red-600 shadow-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>

        {/* ── Manager Info ────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">Данные управляющего</h2>
            <StatusPill status={managerStatus} />
          </div>
          <div className="p-6 space-y-4">
            {/* ФИО */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">ФИО управляющего</label>
              <input
                value={managerName}
                onChange={e => setManagerName(e.target.value)}
                placeholder="Введите ваше ФИО"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all"
              />
              <p className="text-xs text-gray-400 mt-1">Будет отображаться как «Управляющий» в списках ответственных</p>
            </div>

            {/* Смена пароля */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Новый пароль</label>
                <div className="relative">
                  <input
                    type={showManagerPw ? "text" : "password"}
                    value={managerPw}
                    onChange={e => { setManagerPw(e.target.value); setManagerError(""); }}
                    placeholder="Оставьте пустым"
                    className="w-full pl-3 pr-8 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all"
                  />
                  <button onClick={() => setShowManagerPw(p => !p)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400">
                    {showManagerPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Повторите пароль</label>
                <input
                  type={showManagerPw ? "text" : "password"}
                  value={managerPwConfirm}
                  onChange={e => { setManagerPwConfirm(e.target.value); setManagerError(""); }}
                  placeholder="Подтверждение"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all"
                />
              </div>
            </div>

            {managerError && (
              <p className="text-sm text-red-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />{managerError}
              </p>
            )}

            <button
              onClick={saveManager}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium rounded-xl transition-colors"
            >
              <Save className="w-4 h-4" />Сохранить
            </button>
          </div>
        </div>

        {/* ── Employees ────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="font-semibold text-gray-800">Сотрудники</h2>
              <StatusPill status={empStatus} />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowArchived(p => !p)}
                className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  showArchived
                    ? "bg-orange-50 border-orange-200 text-orange-600"
                    : "border-gray-200 text-gray-500 hover:border-gray-300"
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                {showArchived ? "Показать активных" : "Архив"}
              </button>
              <button
                onClick={() => setEditEmp("new")}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить
              </button>
            </div>
          </div>

          <div className="p-4 space-y-2">
            {visible.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <User className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">{showArchived ? "Нет архивных сотрудников" : "Сотрудников пока нет"}</p>
                {!showArchived && (
                  <button
                    onClick={() => setEditEmp("new")}
                    className="mt-3 text-sm text-blue-600 hover:underline"
                  >
                    Добавить первого сотрудника
                  </button>
                )}
              </div>
            ) : (
              visible.map(emp => (
                <EmployeeRow
                  key={emp.id}
                  emp={emp}
                  onEdit={e => setEditEmp(e)}
                  onArchiveToggle={toggleArchive}
                  onSchedule={e => setScheduleEmp(e)}
                />
              ))
            )}
          </div>
        </div>

        {/* ── Лимит коммуникаций ──────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50">
            <h2 className="font-semibold text-gray-800">Лимит коммуникаций в день</h2>
            <p className="text-xs text-gray-400 mt-0.5">Макс. задач-звонков на один день при импорте</p>
          </div>
          <div className="px-6 py-4 flex items-center gap-3">
            <input
              type="number" min="1" max="500" value={maxDailyComm}
              onChange={e => {
                const v = Math.max(1, Math.min(500, Number(e.target.value)));
                setMaxDailyComm(v);
                // Persist to planner data
                try {
                  const raw = localStorage.getItem("planner_data");
                  if (raw) { const d = JSON.parse(raw); d.maxDailyCommTasks = v; localStorage.setItem("planner_data", JSON.stringify(d)); }
                } catch {}
              }}
              className="w-24 px-3 py-2 rounded-xl border border-gray-200 text-sm text-center font-semibold outline-none focus:border-violet-400"
            />
            <span className="text-sm text-gray-500">задач/день</span>
          </div>
        </div>

        {/* ── YClients ─────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50">
            <h2 className="font-semibold text-gray-800">YClients</h2>
            <p className="text-xs text-gray-400 mt-0.5">Синхронизация клиентов из YClients</p>
          </div>
          <button
            onClick={() => { window.location.hash = ""; setTimeout(() => { window.location.hash = "#/yclients"; }, 50); }}
            className="w-full flex items-center gap-3 px-6 py-4 hover:bg-gray-50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center">
              <span className="text-sm font-black text-violet-600">YC</span>
            </div>
            <div className="text-left flex-1">
              <p className="font-semibold text-gray-800">Открыть YClients</p>
              <p className="text-xs text-gray-400">Перейти к синхронизации клиентов</p>
            </div>
            <span className="text-gray-300">→</span>
          </button>
        </div>

        {/* Return hint */}
        <p className="text-center text-xs text-gray-400 pb-4">
          Для возврата нажмите «Выйти» — вы попадёте на экран входа
        </p>
      </div>

      {/* Employee Modal */}
      {editEmp !== null && (
        <EmployeeModal
          emp={editEmp === "new" ? null : editEmp}
          onSave={handleEmployeeSave}
          onClose={() => setEditEmp(null)}
          existingLogins={employees.map(e => e.login)}
        />
      )}

      {/* Work Schedule Modal */}
      {scheduleEmp && (
        <WorkScheduleModal emp={scheduleEmp} onClose={() => setScheduleEmp(null)} />
      )}

      {/* Activity Log Modal */}
      {logOpen && <ActivityLogModal onClose={() => setLogOpen(false)} />}
    </div>
  );
}
