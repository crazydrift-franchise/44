import { useState } from "react";
import { ChevronLeft, ChevronRight, Calendar, Clock } from "lucide-react";
import { Employee, loadScheduleData, ScheduleData, timeTotalMins } from "./calendarTypes";
import { addDays, startOfWeek, startOfMonth, getDaysInMonth, format } from "date-fns";

interface ScheduleViewProps { employees: Employee[]; }

const RU_DAYS_SHORT = ["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const RU_MONTHS = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];

const DAY_START = 8 * 60;   // 08:00 in total mins
const DAY_END   = 23 * 60;  // 23:00
const DAY_RANGE = DAY_END - DAY_START; // 900 min

function ShiftBar({ startTime, endTime, color, wide }: {
  startTime: string; endTime: string; color: string; wide: boolean;
}) {
  const s = timeTotalMins(startTime);
  const e = timeTotalMins(endTime);
  const leftPct  = Math.max(0, ((s - DAY_START) / DAY_RANGE) * 100);
  const widthPct = Math.max(4, ((e - s) / DAY_RANGE) * 100);
  const label = `${startTime.replace(":00","")}–${endTime.replace(":00","")}`;

  if (wide) {
    // Week view: horizontal bar inside cell
    return (
      <div className="relative w-full h-7 flex items-center" title={`${startTime}–${endTime}`}>
        <div
          className="absolute h-5 rounded-md flex items-center justify-center overflow-hidden"
          style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: color, minWidth: 28 }}
        >
          <span className="text-white font-semibold select-none leading-none" style={{ fontSize: 10 }}>
            {label}
          </span>
        </div>
      </div>
    );
  } else {
    // Month view: compact colored dot with tooltip
    return (
      <div className="flex items-center justify-center w-full h-7" title={`${startTime}–${endTime}`}>
        <div className="w-5 h-5 rounded" style={{ backgroundColor: color }} />
      </div>
    );
  }
}

export function ScheduleView({ employees }: ScheduleViewProps) {
  const [mode, setMode] = useState<"week" | "month">("week");
  const [baseDate, setBaseDate] = useState(() => {
    const d = new Date(); d.setHours(0,0,0,0);
    return startOfWeek(d, { weekStartsOn: 1 });
  });
  const [schedule] = useState<ScheduleData>(loadScheduleData);

  const days: Date[] = [];
  if (mode === "week") {
    const ws = startOfWeek(baseDate, { weekStartsOn: 1 });
    for (let i = 0; i < 7; i++) days.push(addDays(ws, i));
  } else {
    const ms = startOfMonth(baseDate);
    for (let i = 0; i < getDaysInMonth(ms); i++) days.push(addDays(ms, i));
  }

  const today = format(new Date(), "yyyy-MM-dd");

  const navigate = (dir: number) => {
    setBaseDate(d => {
      const nd = new Date(d);
      nd.setDate(nd.getDate() + (mode === "week" ? 7 * dir : getDaysInMonth(d) * dir));
      return nd;
    });
  };

  const periodLabel = mode === "week"
    ? `${format(days[0], "d MMM")} – ${format(days[days.length - 1], "d MMM yyyy")}`
    : `${RU_MONTHS[days[0].getMonth()]} ${days[0].getFullYear()}`;

  const active = employees.filter(e => !e.isArchived);
  const wide = mode === "week";

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-5 py-3 flex items-center gap-3 flex-shrink-0 flex-wrap">
        <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
        <h2 className="font-semibold text-gray-900">График работы</h2>

        <div className="flex items-center bg-gray-100 rounded-xl p-1">
          {(["week","month"] as const).map(m => (
            <button key={m} onClick={() => setMode(m)}
              className={`px-3 py-1 rounded-lg text-sm transition-all ${mode === m ? "bg-white shadow-sm text-gray-900 font-medium" : "text-gray-500 hover:text-gray-700"}`}>
              {m === "week" ? "Неделя" : "Месяц"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 ml-auto">
          <button onClick={() => navigate(-1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-medium text-gray-700 min-w-[160px] text-center">{periodLabel}</span>
          <button onClick={() => navigate(1)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {wide && (
          <div className="w-full flex items-center gap-1 text-xs text-gray-300 pl-1 mt-1">
            <Clock className="w-3 h-3" />
            <span>Полоса = 08:00–23:00</span>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto p-4">
        {active.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Calendar className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">Нет активных сотрудников</p>
            <p className="text-xs mt-1">Добавьте сотрудников в панели управляющего</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
            <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
              <colgroup>
                <col style={{ width: wide ? "160px" : "120px" }} />
                {days.map((_, i) => (
                  <col key={i} style={{ width: wide ? `${Math.max(60, (window.innerWidth - 200) / 7)}px` : `${Math.max(28, 600 / days.length)}px` }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide sticky left-0 bg-gray-50 z-10">
                    Сотрудник
                  </th>
                  {days.map(d => {
                    const ds = format(d, "yyyy-MM-dd");
                    const isToday = ds === today;
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    return (
                      <th key={ds} className={`py-2 text-center text-xs font-medium ${
                        isToday ? "bg-blue-50 text-blue-600" :
                        isWeekend ? "bg-orange-50/60 text-orange-400" :
                        "text-gray-500"
                      }`}>
                        <div className="text-xs">{RU_DAYS_SHORT[d.getDay()]}</div>
                        <div className={`font-bold mt-0.5 ${
                          isToday ? "text-blue-600" : isWeekend ? "text-orange-500" : "text-gray-800"
                        }`} style={{ fontSize: wide ? 13 : 11 }}>
                          {d.getDate()}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {active.map((emp, ri) => (
                  <tr key={emp.id} className={ri % 2 === 0 ? "bg-white" : "bg-gray-50/40"}>
                    <td className={`px-3 py-1.5 sticky left-0 z-10 border-r border-gray-100 ${ri % 2 === 0 ? "bg-white" : "bg-gray-50/40"}`}>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                          style={{ backgroundColor: emp.color }}>
                          {emp.name.slice(0,1)}
                        </div>
                        <span className="text-sm text-gray-800 truncate font-medium">{emp.name}</span>
                      </div>
                    </td>
                    {days.map(d => {
                      const ds = format(d, "yyyy-MM-dd");
                      const isToday = ds === today;
                      const shift = schedule[emp.id]?.find(s => s.date === ds);
                      return (
                        <td key={ds} className={`px-1 py-0.5 border-l border-gray-100 ${isToday ? "bg-blue-50/20" : ""}`}>
                          {shift ? (
                            <ShiftBar
                              startTime={shift.startTime}
                              endTime={shift.endTime}
                              color={emp.color}
                              wide={wide}
                            />
                          ) : (
                            <div className="h-7" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 px-1 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-14 h-4 rounded" style={{ background: "linear-gradient(90deg, #6366F1 0%, #6366F1 60%, transparent 60%)" }} />
            Смена (цвет = сотрудник)
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-4 h-4 rounded bg-blue-100" />Сегодня
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-4 h-4 rounded bg-orange-50 border border-orange-100" />Выходной
          </div>
          <p className="ml-auto text-xs text-gray-400">Смены устанавливаются управляющим</p>
        </div>
      </div>
    </div>
  );
}
