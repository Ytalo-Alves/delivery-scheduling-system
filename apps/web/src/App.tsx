import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  Truck,
  UserPlus,
  X
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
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
  description: string;
  icon: LucideIcon;
  roles?: Role[];
};

const navItems: NavItem[] = [
  { view: 'dashboard', label: 'Dashboard', description: 'Resumo operacional', icon: LayoutDashboard },
  { view: 'schedules', label: 'Agendamentos', description: 'Fila, detalhes e aprovacoes', icon: ClipboardList },
  { view: 'calendar', label: 'Calendario', description: 'Janelas por data', icon: CalendarDays },
  { view: 'request', label: 'Solicitar', description: 'Nova entrega', icon: Truck, roles: ['CLIENT'] },
  { view: 'users', label: 'Usuarios', description: 'Acessos e perfis', icon: UserPlus, roles: ['ADMIN'] },
  { view: 'reports', label: 'Relatorios', description: 'Analises e CSV', icon: BarChart3, roles: ['ADMIN', 'USER'] }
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

  const operationNavItems = useMemo(
    () => visibleNavItems.filter((item) => ['dashboard', 'schedules', 'calendar', 'request'].includes(item.view)),
    [visibleNavItems]
  );

  const managementNavItems = useMemo(
    () => visibleNavItems.filter((item) => ['users', 'reports'].includes(item.view)),
    [visibleNavItems]
  );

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
    <div className="min-h-screen bg-[#f7f8fb] text-slate-900">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[280px] border-r border-slate-200/80 bg-white/95 px-4 py-5 lg:flex lg:flex-col">
        <div className="px-2">
          <Brand />
        </div>

        <nav className="mt-8 grid gap-6">
          <NavGroup title="Operacao">
            {operationNavItems.map((item) => (
              <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
            ))}
          </NavGroup>
          {managementNavItems.length ? (
            <NavGroup title="Gestao">
              {managementNavItems.map((item) => (
                <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
              ))}
            </NavGroup>
          ) : null}
        </nav>

        <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-950">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{roleLabel(user.role)}</p>
            </div>
          </div>
          <Button type="button" variant="ghost" className="mt-3 w-full justify-start text-slate-500" icon={<LogOut size={16} />} onClick={logout}>
            Sair
          </Button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between">
          <Brand compact />
          <IconButton aria-label="Abrir menu" onClick={() => setMobileOpen((value) => !value)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </IconButton>
        </div>
        {mobileOpen ? (
          <nav className="mt-3 grid gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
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

      <main className="lg:ml-[280px]">
        <div className="sticky top-0 z-10 hidden border-b border-slate-200/80 bg-[#f7f8fb]/90 px-8 py-4 backdrop-blur lg:block">
          <div className="mx-auto flex max-w-[1520px] items-center justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
                <PanelLeftClose size={14} />
                SAE / {roleLabel(user.role)}
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-[-0.01em] text-slate-950">{currentTitle(view)}</h1>
            </div>
            <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">{user.name}</p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1520px] px-4 py-5 sm:px-6 lg:px-8">
          {view === 'dashboard' ? <DashboardScreen onSuccess={showSuccess} onError={showError} /> : null}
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
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-white">
        <Truck size={22} />
      </span>
      {!compact ? (
        <div>
          <p className="text-sm font-semibold tracking-[-0.01em] text-slate-950">Agendamento</p>
          <p className="text-xs text-slate-500">Sistema de entregas</p>
        </div>
      ) : null}
    </div>
  );
}

function NavGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">{title}</p>
      <div className="mt-2 grid gap-1">{children}</div>
    </div>
  );
}

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative grid min-h-12 grid-cols-[20px_1fr] items-center gap-3 rounded-xl px-3 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-100 ${
        active ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
      }`}
    >
      <Icon size={18} className={active ? 'text-white' : 'text-slate-400 group-hover:text-slate-700'} />
      <span>
        <span className="block text-sm font-semibold">{item.label}</span>
        <span className={active ? 'block text-xs text-slate-300' : 'block text-xs text-slate-400'}>{item.description}</span>
      </span>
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
