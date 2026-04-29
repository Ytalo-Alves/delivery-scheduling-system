import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Cog,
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
  { view: 'dashboard', label: 'Dashboard', description: 'Painel operacional', icon: LayoutDashboard },
  { view: 'schedules', label: 'Agendamentos', description: 'Fila e decisões', icon: ClipboardList },
  { view: 'calendar', label: 'Calendário', description: 'Janelas por dia', icon: CalendarDays },
  { view: 'request', label: 'Novo agendamento', description: 'Solicitar entrega', icon: Truck, roles: ['CLIENT'] },
  { view: 'reports', label: 'Relatórios', description: 'Indicadores', icon: BarChart3, roles: ['ADMIN', 'USER'] },
  { view: 'users', label: 'Configurações', description: 'Usuários e acessos', icon: Cog, roles: ['ADMIN'] }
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
    <div className="min-h-screen bg-slate-50 text-slate-950">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-4 px-4 py-3 sm:px-6">
          <Brand />
          <IconButton className="ml-auto lg:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen((value) => !value)}>
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </IconButton>
        </div>

        {mobileOpen ? (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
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

      <div className="mx-auto grid max-w-[1680px] lg:grid-cols-[280px_1fr]">
        <aside className="sticky top-0 hidden h-screen border-r border-slate-200 bg-white p-4 lg:flex lg:flex-col">
          <Brand />
          <nav className="mt-8 grid gap-1">
            {visibleNavItems.map((item) => (
              <NavButton key={item.view} item={item} active={view === item.view} onClick={() => setView(item.view)} />
            ))}
          </nav>

          <div className="mt-auto grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950">{user.name}</p>
                <p className="text-xs text-slate-500">{roleLabel(user.role)}</p>
              </div>
            </div>
            <Button type="button" variant="secondary" className="justify-start" icon={<LogOut size={17} />} onClick={logout}>
              Sair
            </Button>
          </div>
        </aside>

        <main className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-medium text-blue-600">Sistema de Agendamento de Entregas</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950 sm:text-4xl">{currentTitle(view)}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{currentDescription(view)}</p>
            </div>
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-sm lg:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                {user.name.slice(0, 2).toUpperCase()}
              </span>
              <p className="max-w-44 truncate text-sm font-medium text-slate-700">{user.name}</p>
            </div>
          </div>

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
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
        <Truck size={22} />
      </span>
      <div>
        <p className="text-sm font-semibold text-slate-950">DockFlow</p>
        <p className="text-xs text-slate-500">Operação logística</p>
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
      className={`grid min-h-14 grid-cols-[18px_1fr] items-center gap-3 rounded-2xl px-3 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-100 ${
        active ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-100' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
      }`}
    >
      <Icon size={18} className={active ? 'text-blue-700' : 'text-slate-400'} />
      <span>
        <span className="block text-sm font-semibold">{item.label}</span>
        <span className={active ? 'block text-xs text-blue-500' : 'block text-xs text-slate-500'}>
          {item.description}
        </span>
      </span>
    </button>
  );
}

function currentTitle(view: View) {
  const titles: Record<View, string> = {
    dashboard: 'Operação',
    schedules: 'Agendamentos',
    calendar: 'Calendário',
    request: 'Novo agendamento',
    users: 'Configurações',
    reports: 'Relatórios'
  };
  return titles[view];
}

function currentDescription(view: View) {
  const descriptions: Record<View, string> = {
    dashboard: 'Indicadores, pendências e próximos horários para acompanhar a operação em tempo real.',
    schedules: 'Busque, filtre e decida entregas mantendo fornecedor, janela e status no mesmo contexto.',
    calendar: 'Janelas de recebimento distribuídas por dia, horário, status e fornecedor.',
    request: 'Registre uma nova entrega em um fluxo guiado com revisão antes do envio.',
    users: 'Gerencie perfis, status de usuário e acessos administrativos.',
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
