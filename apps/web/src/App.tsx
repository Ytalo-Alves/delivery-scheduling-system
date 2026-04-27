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
  description: string;
  icon: LucideIcon;
  roles?: Role[];
};

const navItems: NavItem[] = [
  { view: 'dashboard', label: 'Operacao', description: 'Painel geral', icon: LayoutDashboard },
  { view: 'schedules', label: 'Fila', description: 'Decidir agendas', icon: ClipboardList },
  { view: 'calendar', label: 'Agenda', description: 'Janelas por dia', icon: CalendarDays },
  { view: 'request', label: 'Solicitar', description: 'Nova entrega', icon: Truck, roles: ['CLIENT'] },
  { view: 'reports', label: 'Relatorios', description: 'Indicadores', icon: BarChart3, roles: ['ADMIN', 'USER'] },
  { view: 'users', label: 'Acessos', description: 'Usuarios', icon: UserPlus, roles: ['ADMIN'] }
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
      <main className="flex min-h-screen items-center justify-center bg-[#eef1f6] p-4">
        <div className="rounded-3xl bg-white px-6 py-4 shadow-sm ring-1 ring-slate-200">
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
    <div className="min-h-screen bg-[#090d1a] text-slate-100">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f172a]/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Brand />

          <nav className="hidden flex-1 items-center gap-1 lg:flex">
            {visibleNavItems.map((item) => (
              <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-3 lg:flex">
            <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
              <p className="text-xs font-medium text-slate-300">{roleLabel(user.role)}</p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2 py-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500 text-xs font-semibold text-white">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
              <p className="max-w-36 truncate text-sm font-medium text-slate-200">{user.name}</p>
            </div>
            <IconButton type="button" aria-label="Sair" onClick={logout}>
              <LogOut size={18} />
            </IconButton>
          </div>

          <IconButton className="ml-auto lg:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen((value) => !value)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </IconButton>
        </div>

        {mobileOpen ? (
          <div className="border-t border-white/10 bg-[#0f172a] px-4 py-3 lg:hidden">
            <nav className="grid gap-2">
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
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
        {view !== 'dashboard' ? (
        <div className="mb-6 grid gap-4 rounded-[28px] border border-white/10 bg-[#111827] p-6 shadow-2xl shadow-black/20 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-sm font-medium text-indigo-300">Sistema de Agendamento de Entregas</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">{currentTitle(view)}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{currentDescription(view)}</p>
          </div>
          <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Sessao</p>
            <p className="mt-1 text-sm font-semibold text-slate-200">{user.name}</p>
          </div>
        </div>
        ) : null}

        {view === 'dashboard' ? <DashboardScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'schedules' ? (
          <SchedulesScreen role={user.role} onSuccess={showSuccess} onError={showError} />
        ) : null}
        {view === 'calendar' ? <CalendarScreen onError={showError} /> : null}
        {view === 'request' ? <ScheduleRequestScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'users' ? <UsersScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'reports' ? <ReportsScreen onSuccess={showSuccess} onError={showError} /> : null}
      </main>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500 text-white">
        <Truck size={22} />
      </span>
      <div className="hidden sm:block">
        <p className="text-sm font-semibold tracking-[-0.01em] text-white">DockFlow</p>
        <p className="text-xs text-slate-400">Agenda de entregas</p>
      </div>
    </div>
  );
}

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid min-h-14 grid-cols-[18px_1fr] items-center gap-3 rounded-2xl px-3 text-left transition focus:outline-none focus:ring-4 focus:ring-slate-200 ${
        active ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
      }`}
    >
      <Icon size={18} className={active ? 'text-white' : 'text-slate-500'} />
      <span>
        <span className="block text-sm font-semibold">{item.label}</span>
        <span className={active ? 'block text-xs text-indigo-100' : 'block text-xs text-slate-500'}>
          {item.description}
        </span>
      </span>
    </button>
  );
}

function currentTitle(view: View) {
  const titles: Record<View, string> = {
    dashboard: 'Operação',
    schedules: 'Fila de agendamentos',
    calendar: 'Agenda',
    request: 'Nova solicitação',
    users: 'Acessos',
    reports: 'Relatorios'
  };
  return titles[view];
}

function currentDescription(view: View) {
  const descriptions: Record<View, string> = {
    dashboard: 'Pendências, entregas de hoje e próximas janelas em uma visão simples.',
    schedules: 'Analise pedidos e tome decisões sem perder contexto.',
    calendar: 'Janelas de recebimento distribuídas por dia e horário.',
    request: 'Registre uma nova entrega com pedido, carga, janela e documento fiscal.',
    users: 'Gerencie perfis, status de usuario e acessos administrativos.',
    reports: 'Gere indicadores e exporte dados operacionais de agendamento.'
  };
  return descriptions[view];
}

function roleLabel(role: Role) {
  const labels: Record<Role, string> = {
    ADMIN: 'Administrador',
    USER: 'Operador',
    CLIENT: 'Cliente'
  };
  return labels[role];
}
