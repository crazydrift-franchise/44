import { useState, useEffect } from "react";
import { LinearCalendar } from "./components/LinearCalendar";
import { LoginView, AuthUser } from "./components/LoginView";
import { ManagerPanel } from "./components/ManagerPanel";
import { ShiftAcceptModal } from "./components/ShiftAcceptModal";
import { ShiftRecord } from "./components/calendarTypes";
import { apiLoadShifts, apiSaveShifts } from "./api";
import { logAction } from "./logger";

const SESSION_KEY = "planner_session";

export default function App() {
  const [user, setUser]               = useState<AuthUser | null>(null);
  const [shiftPending, setShiftPending] = useState(false);
  const [shifts, setShifts]           = useState<ShiftRecord[]>([]);
  const [initialized, setInitialized] = useState(false);

  const isManagerRoute = window.location.hash === "#/manager" ||
                         window.location.pathname.includes("/manager-panel");

  // ── Restore session ────────────────────────────────────────
  useEffect(() => {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as AuthUser;
        setUser(saved);
        if (!isManagerRoute) checkShiftPending(saved);
      } catch {}
    }
    setInitialized(true);
  }, []);

  const checkShiftPending = async (u: AuthUser) => {
    if (u.role === "manager") return;
    const allShifts = await apiLoadShifts();
    setShifts(allShifts);
    const today = new Date().toISOString().slice(0, 10);
    const alreadyAccepted = allShifts.some(s => s.employeeId === u.id && s.date === today);
    if (!alreadyAccepted) setShiftPending(true);
  };

  const handleLogin = async (u: AuthUser) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    setUser(u);
    logAction(u.name, u.id, "Вход в систему", "Вход");
    await checkShiftPending(u);
  };

  const handleLogout = () => {
    if (user) logAction(user.name, user.id, "Выход из системы", "Система");
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
    setShiftPending(false);
  };

  const handleShiftAccept = async (record: ShiftRecord) => {
    const updated = [...shifts, record];
    setShifts(updated);
    await apiSaveShifts(updated);
    setShiftPending(false);
    if (user) logAction(user.name, user.id, `Принята смена, касса: ${record.openCash} ₽`, "Смена");
  };

  if (!initialized) return null;

  // ── Manager route: only accessible if logged in as manager ──
  if (isManagerRoute) {
    if (!user || user.role !== "manager") {
      // Not logged in as manager — show login screen
      return (
        <LoginView
          onLogin={(u) => {
            handleLogin(u);
            // After login, if manager — stay on manager page; else go to main
            if (u.role !== "manager") {
              window.location.hash = "";
            }
          }}
          hint="Эта страница доступна только управляющему"
        />
      );
    }
    return <ManagerPanel currentUser={user} onLogout={handleLogout} />;
  }

  if (!user) return <LoginView onLogin={handleLogin} />;

  return (
    <>
      <LinearCalendar
        currentUser={user}
        onLogout={handleLogout}
        shifts={shifts}
        onShiftsChange={setShifts}
      />
      {shiftPending && (
        <ShiftAcceptModal
          employeeId={user.id}
          employeeName={user.name}
          onAccept={handleShiftAccept}
        />
      )}
    </>
  );
}
