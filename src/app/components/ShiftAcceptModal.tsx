import { useState } from "react";
import { DollarSign, MessageSquare, CheckCircle2, Clock } from "lucide-react";
import { ShiftRecord } from "./calendarTypes";

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

interface ShiftAcceptModalProps {
  employeeId: string;
  employeeName: string;
  onAccept: (record: ShiftRecord) => void;
}

export function ShiftAcceptModal({ employeeId, employeeName, onAccept }: ShiftAcceptModalProps) {
  const [cash, setCash]       = useState("");
  const [comment, setComment] = useState("");
  const [error, setError]     = useState("");

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const dateStr = now.toISOString().slice(0, 10);

  const handleAccept = () => {
    const num = parseFloat(cash.replace(",", "."));
    if (!cash.trim() || isNaN(num)) {
      setError("Введите сумму в кассе");
      return;
    }
    const record: ShiftRecord = {
      id: genId(),
      employeeId,
      date: dateStr,
      loginTime: timeStr,
      openCash: num,
      employeeComment: comment.trim() || undefined,
    };
    onAccept(record);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-green-100 text-green-600 mb-3">
            <Clock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-gray-900">Принять смену</h2>
          <p className="text-sm text-gray-500 mt-1">
            Привет, <span className="font-medium text-gray-700">{employeeName}</span>!<br />
            Заполните данные для начала смены
          </p>
          <div className="mt-2 text-xs text-gray-400">
            {dateStr} · {timeStr}
          </div>
        </div>

        <div className="px-6 pb-6 space-y-4">
          {/* Cash amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <span className="flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-green-500" />
                Сумма в кассе на текущий момент
              </span>
            </label>
            <input
              type="number"
              value={cash}
              onChange={e => { setCash(e.target.value); setError(""); }}
              placeholder="0.00"
              className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                error ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50 focus:border-green-400 focus:bg-white"
              }`}
              autoFocus
            />
            {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
          </div>

          {/* Comment */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-blue-400" />
                Комментарий <span className="font-normal text-gray-400">(необязательно)</span>
              </span>
            </label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Заметки по смене, особые ситуации..."
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:border-blue-400 focus:bg-white transition-all resize-none"
            />
          </div>

          <button
            onClick={handleAccept}
            className="w-full flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-xl transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            Принять смену
          </button>
        </div>
      </div>
    </div>
  );
}
