import React, { useMemo, useState, useEffect } from "react";
import { getDaysInMonth } from "date-fns";
import {
  ChevronLeft, ChevronRight, TrendingUp, AlertOctagon,
  CheckCircle2, Clock, User, BarChart2
} from "lucide-react";
import { Task, RU_MONTHS, RU_MONTHS_SHORT, Employee } from "./calendarTypes";

function pad(n: number) { return String(n).padStart(2, "0"); }
interface Period { label: string; from: string; to: string; }

function getPeriodsForMonth(year: number, month: number): [Period, Period] {
  const lastDay = getDaysInMonth(new Date(year, month));
  const y = String(year); const m = pad(month + 1);
  return [
    { label: `1–15 ${RU_MONTHS_SHORT[month]}`, from: `${y}-${m}-01`, to: `${y}-${m}-15` },
    { label: `16–${lastDay} ${RU_MONTHS_SHORT[month]}`, from: `${y}-${m}-16`, to: `${y}-${m}-${pad(lastDay)}` },
  ];
}
function taskIntersects(t: Task, from: string, to: string) { return t.startDate <= to && t.endDate >= from; }

function StatCard({ label, value, sub, color, icon }: { label: string; value: number | string; sub?: string; color: string; icon: React.ReactNode; }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: color + "20" }}>
        <span style={{ color }}>{icon}</span>
      </div>
      <div>
        <p className="text-xs text-gray-400 font-medium">{label}</p>
        <p className="text-xl font-bold text-gray-900 leading-tight">{value}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </div>
  );
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="text-xs font-semibold text-gray-500 w-8 text-right">{pct}%</span>
    </div>
  );
}

function EmployeeRow({ emp, tasks, period }: { emp: { id: string; name: string; color: string }; tasks: Task[]; period: Period; }) {
  const today = new Date().toISOString().slice(0, 10);
  const myTasks = tasks.filter(t =>
    t.status !== "deleted" && taskIntersects(t, period.from, period.to) && t.assignees?.some(a => a.id === emp.id)
  );
  const total = myTasks.length;
  const done = myTasks.filter(t => t.status === "done").length;
  const overdue = myTasks.filter(t => t.status !== "done" && t.endDate < (period.to < today ? period.to : today)).length;
  const inProgress = myTasks.filter(t => t.status === "in-progress").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  if (total === 0) return null;
  return (
    <div className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50/60 transition-colors rounded-xl">
      <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ backgroundColor: emp.color }}>
        {emp.name.slice(0, 1)}
      </div>
      <div className="w-36 flex-shrink-0">
        <p className="text-sm font-semibold text-gray-800 truncate">{emp.name}</p>
      </div>
      <div className="flex items-center gap-5 flex-1 min-w-0">
        <div className="text-center w-10 flex-shrink-0">
          <p className="text-xs text-gray-400 mb-0.5">Всего</p>
          <p className="text-base font-bold text-gray-900">{total}</p>
        </div>
        <div className="text-center w-16 flex-shrink-0">
          <p className="text-xs text-gray-400 mb-0.5">Выполн.</p>
          <p className="text-base font-bold text-green-600">{done}</p>
        </div>
        <div className="text-center w-16 flex-shrink-0">
          <p className="text-xs text-gray-400 mb-0.5">В работе</p>
          <p className="text-base font-bold text-blue-500">{inProgress}</p>
        </div>
        <div className="text-center w-16 flex-shrink-0">
          <p className="text-xs text-gray-400 mb-0.5">Просроч.</p>
          <p className={`text-base font-bold ${overdue > 0 ? "text-red-500" : "text-gray-300"}`}>{overdue}</p>
        </div>
        <div className="flex-1 min-w-[60px]">
          <ProgressBar value={done} max={total} color={pct >= 80 ? "#10B981" : pct >= 50 ? "#3B82F6" : "#F97316"} />
        </div>
        <div className={`px-2.5 py-1 rounded-xl text-xs font-bold flex-shrink-0 ${pct >= 80 ? "bg-green-100 text-green-700" : pct >= 50 ? "bg-blue-100 text-blue-700" : pct > 0 ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-400"}`}>
          {pct}%
        </div>
      </div>
    </div>
  );
}

function PeriodSection({ period, tasks, employees }: { period: Period; tasks: Task[]; employees: { id: string; name: string; color: string }[]; }) {
  const today = new Date().toISOString().slice(0, 10);
  const periodTasks = tasks.filter(t => t.status !== "deleted" && taskIntersects(t, period.from, period.to));
  const total = periodTasks.length;
  const done = periodTasks.filter(t => t.status === "done").length;
  const overdue = periodTasks.filter(t => t.status !== "done" && t.endDate < (period.to < today ? period.to : today)).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const hasData = employees.some(e => periodTasks.some(t => t.assignees?.some(a => a.id === e.id)));
  const unassigned = periodTasks.filter(t => !t.assignees || t.assignees.length === 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-100 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-gray-900">{period.label}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{period.from} — {period.to}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right"><p className="text-xs text-gray-400">Всего</p><p className="text-lg font-bold text-gray-900">{total}</p></div>
          <div className="text-right"><p className="text-xs text-gray-400">Выполнено</p><p className="text-lg font-bold text-green-600">{done}</p></div>
          {overdue > 0 && (
            <div className="text-right">
              <p className="text-xs text-gray-400 flex items-center gap-0.5 justify-end"><AlertOctagon className="w-3 h-3 text-red-400" />Просрочено</p>
              <p className="text-lg font-bold text-red-500">{overdue}</p>
            </div>
          )}
          <div className="relative w-12 h-12 flex-shrink-0">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="16" fill="none" stroke="#E5E7EB" strokeWidth="4" />
              <circle cx="20" cy="20" r="16" fill="none"
                stroke={pct >= 80 ? "#10B981" : pct >= 50 ? "#3B82F6" : "#F97316"}
                strokeWidth="4" strokeDasharray={`${pct * 1.005} 100.5`} strokeLinecap="round" />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">{pct}%</span>
          </div>
        </div>
      </div>

      {total === 0 ? (
        <div className="px-5 py-8 text-center text-gray-400 text-sm">Нет задач в этом периоде</div>
      ) : (
        <div className="px-2 py-2 divide-y divide-gray-50">
          <div className="flex items-center gap-4 px-4 py-1.5">
            <div className="w-8 flex-shrink-0" />
            <p className="w-36 flex-shrink-0 text-xs text-gray-400 font-medium uppercase tracking-wide">Сотрудник</p>
            <div className="flex items-center gap-5 flex-1 text-xs text-gray-400 font-medium uppercase tracking-wide">
              <span className="w-10 text-center flex-shrink-0">Всего</span>
              <span className="w-16 text-center flex-shrink-0">Выполн.</span>
              <span className="w-16 text-center flex-shrink-0">В работе</span>
              <span className="w-16 text-center flex-shrink-0">Просроч.</span>
              <span className="flex-1" />
              <span className="w-12 text-center flex-shrink-0">КПД</span>
            </div>
          </div>
          {employees.map(emp => <EmployeeRow key={emp.id} emp={emp} tasks={tasks} period={period} />)}
          {unassigned.length > 0 && (() => {
            const uDone = unassigned.filter(t => t.status === "done").length;
            const uOver = unassigned.filter(t => t.status !== "done" && t.endDate < today).length;
            const uPct = unassigned.length > 0 ? Math.round((uDone / unassigned.length) * 100) : 0;
            return (
              <div className="flex items-center gap-4 px-4 py-3 opacity-60">
                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 text-gray-500 text-xs">?</div>
                <p className="w-36 flex-shrink-0 text-sm text-gray-500 truncate">Без ответственного</p>
                <div className="flex items-center gap-5 flex-1">
                  <p className="text-base font-bold text-gray-900 w-10 text-center">{unassigned.length}</p>
                  <p className="text-base font-bold text-green-600 w-16 text-center">{uDone}</p>
                  <p className="text-base font-bold text-blue-500 w-16 text-center">{unassigned.filter(t => t.status === "in-progress").length}</p>
                  <p className={`text-base font-bold w-16 text-center ${uOver > 0 ? "text-red-500" : "text-gray-300"}`}>{uOver}</p>
                  <div className="flex-1"><ProgressBar value={uDone} max={unassigned.length} color="#9CA3AF" /></div>
                  <span className="text-xs font-bold text-gray-400 px-2 py-1 bg-gray-100 rounded-xl">{uPct}%</span>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

interface ReportViewProps { tasks: Task[]; }

export function ReportView({ tasks }: ReportViewProps) {
  const now = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    fetch("/api/employees").then(r => r.ok ? r.json() : []).then(setEmployees).catch(() => {});
  }, []);

  const [p1, p2] = getPeriodsForMonth(year, month);
  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const activeEmps = employees.filter(e => !e.isArchived);
  const from = `${year}-${pad(month + 1)}-01`;
  const to   = `${year}-${pad(month + 1)}-${pad(getDaysInMonth(new Date(year, month)))}`;
  const today = new Date().toISOString().slice(0, 10);
  const monthTasks   = tasks.filter(t => t.status !== "deleted" && taskIntersects(t, from, to));
  const monthDone    = monthTasks.filter(t => t.status === "done").length;
  const monthOverdue = monthTasks.filter(t => t.status !== "done" && t.endDate < today).length;
  const monthPct     = monthTasks.length > 0 ? Math.round((monthDone / monthTasks.length) * 100) : 0;

  return (
    <div className="flex-1 overflow-auto bg-slate-50">
      <div className="bg-white border-b border-gray-200 px-5 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900">Отчёт по эффективности</h2>
              <p className="text-xs text-gray-400 mt-0.5">Аналитика по сотрудникам · без задач</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={prevMonth} className="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors">
              <ChevronLeft className="w-4 h-4 text-gray-500" />
            </button>
            <span className="text-sm font-semibold text-gray-800 min-w-[130px] text-center">{RU_MONTHS[month]} {year}</span>
            <button onClick={nextMonth} className="w-8 h-8 rounded-xl border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors">
              <ChevronRight className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-5 max-w-[1400px] mx-auto space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Всего задач" value={monthTasks.length} color="#6366F1" icon={<Clock className="w-5 h-5" />} />
          <StatCard label="Выполнено" value={monthDone} sub={`${monthPct}% от общего`} color="#10B981" icon={<CheckCircle2 className="w-5 h-5" />} />
          <StatCard label="Просрочено" value={monthOverdue} color="#EF4444" icon={<AlertOctagon className="w-5 h-5" />} />
          <StatCard label="Активных сотрудников" value={activeEmps.length} color="#3B82F6" icon={<User className="w-5 h-5" />} />
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <PeriodSection period={p1} tasks={tasks} employees={activeEmps} />
          <PeriodSection period={p2} tasks={tasks} employees={activeEmps} />
        </div>
      </div>
    </div>
  );
}
