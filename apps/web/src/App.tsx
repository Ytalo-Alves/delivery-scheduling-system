import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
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
      <main className="flex min-h-screen items-center justify-center bg-zinc-100 p-4">
        <div className="rounded-2xl bg-white px-5 py-4 shadow-soft ring-1 ring-zinc-200">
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
    <div className="min-h-screen bg-[radial-gradient(circle_at_12%_8%,rgba(20,184,166,0.16),transparent_28%),radial-gradient(circle_at_86%_0%,rgba(99,102,241,0.12),transparent_26%),linear-gradient(180deg,#f8fafc,#eef2f7)]">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-80 border-r border-white/80 bg-zinc-950 px-4 py-5 text-white shadow-2xl lg:block">
        <Brand />
        <div className="mt-6 rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-teal-200">
            <Sparkles size={14} />
            Operacao ativa
          </div>
          <p className="mt-2 text-sm font-semibold leading-6 text-zinc-300">
            Janelas, fornecedores e docas em uma visao unica.
          </p>
        </div>
        <nav className="mt-8 grid gap-1">
          {visibleNavItems.map((item) => (
            <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
          ))}
        </nav>
        <div className="absolute bottom-5 left-4 right-4 rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
          <p className="text-sm font-black text-white">{user.name}</p>
          <p className="mt-1 break-words text-xs font-semibold text-zinc-400">{user.email}</p>
          <p className="mt-3 inline-flex rounded-full bg-teal-400/10 px-2.5 py-1 text-xs font-black text-teal-100 ring-1 ring-teal-300/20">
            {roleLabel(user.role)}
          </p>
          <Button type="button" variant="ghost" className="mt-3 w-full justify-start text-zinc-200 hover:bg-white/10 hover:text-white" icon={<LogOut size={17} />} onClick={logout}>
            Sair
          </Button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-white/80 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between">
          <Brand compact />
          <IconButton aria-label="Abrir menu" onClick={() => setMobileOpen((value) => !value)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </IconButton>
        </div>
        {mobileOpen ? (
          <nav className="mt-3 grid gap-1 rounded-2xl bg-zinc-950 p-2 shadow-soft ring-1 ring-zinc-200">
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

      <main className="px-4 py-6 lg:ml-80 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-col gap-4 rounded-3xl bg-white/70 p-5 ring-1 ring-white/80 backdrop-blur md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-teal-700">
                <Command size={14} />
                Sistema de Agendamento de Entregas
              </p>
              <h1 className="mt-2 text-3xl font-black text-zinc-950">{currentTitle(view)}</h1>
              <p className="mt-1 text-sm font-semibold text-zinc-500">
                Sessao conectada como {roleLabel(user.role)}
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-950 px-4 py-3 text-white shadow-soft">
              <p className="text-xs font-bold text-zinc-400">Usuario</p>
              <p className="mt-1 text-sm font-black">{user.name}</p>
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
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-400 text-zinc-950 shadow-soft">
        <Truck size={22} />
      </span>
      {!compact ? (
        <div>
          <p className="text-sm font-black uppercase tracking-[0.18em] text-white">SAE</p>
          <p className="text-xs font-semibold text-zinc-400">Agendamento de entregas</p>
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
      className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-black transition focus:outline-none focus:ring-4 focus:ring-teal-200 ${
        active ? 'bg-teal-400 text-zinc-950 shadow-soft' : 'text-zinc-300 hover:bg-white/10 hover:text-white lg:text-zinc-300'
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
