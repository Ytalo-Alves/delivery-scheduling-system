import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Truck,
  UserPlus,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getApiError } from './api';
import { Button, IconButton, LoadingState, Toast } from './components/ui';
import { CalendarScreen } from './screens/CalendarScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { ScheduleRequestScreen } from './screens/ScheduleRequestScreen';
import { SchedulesScreen } from './screens/SchedulesScreen';
import { UsersScreen } from './screens/UsersScreen';
import type { Role, User } from './types';

type View = 'dashboard' | 'schedules' | 'calendar' | 'request' | 'users' | 'reports';

type NavItem = {
  view: View;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
};

const navItems: NavItem[] = [
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'schedules', label: 'Agendamentos', icon: ClipboardList },
  { view: 'calendar', label: 'Calendario', icon: CalendarDays },
  { view: 'request', label: 'Solicitar', icon: Truck, roles: ['CLIENT'] },
  { view: 'users', label: 'Usuarios', icon: UserPlus, roles: ['ADMIN'] },
  { view: 'reports', label: 'Relatorios', icon: BarChart3, roles: ['ADMIN', 'USER'] }
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(localStorage.getItem('delivery_token')));
  const [view, setView] = useState<View>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const showSuccess = useCallback((message: string) => showToast(message, 'success'), [showToast]);
  const showError = useCallback((message: string) => showToast(message, 'error'), [showToast]);

  useEffect(() => {
    const token = localStorage.getItem('delivery_token');
    if (!token) {
      setCheckingSession(false);
      return;
    }

    api
      .get<User>('/auth/me')
      .then((response) => setUser(response.data))
      .catch((error) => {
        localStorage.removeItem('delivery_token');
        showError(getApiError(error));
      })
      .finally(() => setCheckingSession(false));
  }, [showError]);

  const visibleNavItems = useMemo(() => {
    if (!user) return [];
    return navItems.filter((item) => !item.roles || item.roles.includes(user.role));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (!visibleNavItems.some((item) => item.view === view)) {
      setView('dashboard');
    }
  }, [user, view, visibleNavItems]);

  function handleLogin(token: string, loggedUser: User) {
    localStorage.setItem('delivery_token', token);
    setUser(loggedUser);
    setView('dashboard');
  }

  function logout() {
    localStorage.removeItem('delivery_token');
    setUser(null);
    setView('dashboard');
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="rounded-xl bg-white px-5 py-4 ring-1 ring-slate-200">
          <LoadingState label="Validando sessao..." />
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <>
        <LoginScreen onLogin={handleLogin} onError={showError} />
        {toast ? <Toast message={toast.message} type={toast.type} /> : null}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-slate-200 bg-white px-4 py-5 lg:block">
        <Brand />
        <nav className="mt-8 grid gap-1">
          {visibleNavItems.map((item) => (
            <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
          ))}
        </nav>
        <div className="absolute bottom-5 left-4 right-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-950">{user.name}</p>
          <p className="mt-1 break-words text-xs text-slate-500">{user.email}</p>
          <p className="mt-3 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-200">
            {roleLabel(user.role)}
          </p>
          <Button type="button" variant="ghost" className="mt-3 w-full justify-start" icon={<LogOut size={17} />} onClick={logout}>
            Sair
          </Button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between">
          <Brand compact />
          <IconButton aria-label="Abrir menu" onClick={() => setMobileOpen((value) => !value)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </IconButton>
        </div>
        {mobileOpen ? (
          <nav className="mt-3 grid gap-1 rounded-xl border border-slate-200 bg-white p-2">
            {visibleNavItems.map((item) => (
              <NavButton
                key={item.view}
                item={item}
                active={view === item.view}
                onClick={() => {
                  setView(item.view);
                  setMobileOpen(false);
                }}
              />
            ))}
            <Button type="button" variant="ghost" className="justify-start" icon={<LogOut size={17} />} onClick={logout}>
              Sair
            </Button>
          </nav>
        ) : null}
      </header>

      <main className="px-4 py-6 lg:ml-72 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-slate-950">{currentTitle(view)}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Sessao conectada como {roleLabel(user.role)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p className="text-xs text-slate-500">Usuario</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">{user.name}</p>
            </div>
          </div>
          {view === 'dashboard' ? <DashboardScreen onError={showError} /> : null}
          {view === 'schedules' ? (
            <SchedulesScreen role={user.role} onSuccess={showSuccess} onError={showError} />
          ) : null}
          {view === 'calendar' ? <CalendarScreen onError={showError} /> : null}
          {view === 'request' ? <ScheduleRequestScreen onSuccess={showSuccess} onError={showError} /> : null}
          {view === 'users' ? <UsersScreen onSuccess={showSuccess} onError={showError} /> : null}
          {view === 'reports' ? <ReportsScreen onSuccess={showSuccess} onError={showError} /> : null}
        </div>
      </main>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
        <Truck size={22} />
      </span>
      {!compact ? (
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-950">SAE</p>
          <p className="text-xs text-slate-500">Agendamento de entregas</p>
        </div>
      ) : null}
    </div>
  );
}

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition focus:outline-none focus:ring-4 focus:ring-blue-100 ${
        active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
      }`}
    >
      <Icon size={19} />
      {item.label}
    </button>
  );
}

function currentTitle(view: View) {
  const titles: Record<View, string> = {
    dashboard: 'Dashboard',
    schedules: 'Agendamentos',
    calendar: 'Calendario',
    request: 'Solicitar agendamento',
    users: 'Usuarios',
    reports: 'Relatorios'
  };
  return titles[view];
}

function roleLabel(role: Role) {
  const labels: Record<Role, string> = {
    ADMIN: 'Administrador',
    USER: 'Operador',
    CLIENT: 'Cliente'
  };
  return labels[role];
}
