import {
  BarChart3,
  CalendarDays,
  Cog,
  DoorOpen,
  History,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Monitor,
  ShieldCheck,
  Truck,
  UserCircle
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getApiError } from './api';
import { AcessoCentralIcon } from './components/AcessoCentralIcon.js';
import { IconButton, LoadingState, Toast } from './components/ui';
import { appConfig } from './config/appConfig.js';
import { CalendarScreen } from './screens/CalendarScreen';
import { ClientHistoryScreen } from './screens/ClientHistoryScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { ScheduleRequestScreen } from './screens/ScheduleRequestScreen';
import { SchedulesScreen } from './screens/SchedulesScreen';
import { OperationTvScreen } from './screens/OperationTvScreen';
import { PortariaScreen } from './screens/PortariaScreen';
import { UsersScreen } from './screens/UsersScreen';
import type { Role, Schedule, User } from './types';

type View = 'dashboard' | 'schedules' | 'gate' | 'calendar' | 'request' | 'history' | 'users' | 'reports' | 'tv';

type NavItem = {
  view: View;
  label: string;
  description: string;
  icon: LucideIcon;
  roles?: Role[];
};

const navItems: NavItem[] = [
  { view: 'dashboard', label: 'Início', description: 'Resumo da operação', icon: LayoutDashboard, roles: ['ADMIN'] },
  { view: 'schedules', label: 'Solicitações', description: 'Validação de pedidos', icon: ShieldCheck, roles: ['ADMIN'] },
  { view: 'gate', label: 'Portaria', description: 'Chegadas e visitantes', icon: DoorOpen, roles: ['ADMIN', 'USER'] },
  { view: 'calendar', label: 'Agenda', description: 'Janelas por dia', icon: CalendarDays, roles: ['ADMIN', 'USER'] },
  { view: 'request', label: 'Novo agendamento', description: 'Solicitar entrega', icon: Truck, roles: ['ADMIN', 'CLIENT'] },
  { view: 'history', label: 'Minhas solicitações', description: 'Acompanhamento', icon: History, roles: ['CLIENT'] },
  { view: 'tv', label: 'Painel TV', description: 'Monitor da operação', icon: Monitor, roles: ['ADMIN', 'USER'] },
  { view: 'reports', label: 'Relatórios', description: 'Dados e CSV', icon: BarChart3, roles: ['ADMIN'] },
  { view: 'users', label: 'Usuários', description: 'Acessos', icon: Cog, roles: ['ADMIN'] }
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(localStorage.getItem('delivery_token')));
  const [view, setView] = useState<View>('dashboard');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [locationKey, setLocationKey] = useState(() => `${window.location.hash}${window.location.search}`);
  const [pendingCount, setPendingCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const tvMode = locationKey.includes('#/painel-tv') || locationKey.includes('painel=tv');

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const showSuccess = useCallback((message: string) => showToast(message, 'success'), [showToast]);
  const showError = useCallback((message: string) => showToast(message, 'error'), [showToast]);

  useEffect(() => {
    function syncLocationMode() {
      setLocationKey(`${window.location.hash}${window.location.search}`);
    }

    window.addEventListener('hashchange', syncLocationMode);
    window.addEventListener('popstate', syncLocationMode);
    return () => {
      window.removeEventListener('hashchange', syncLocationMode);
      window.removeEventListener('popstate', syncLocationMode);
    };
  }, []);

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
  const primaryNavItems = useMemo(() => {
    if (!user) return [];
    return visibleNavItems.filter((item) => primaryViewsForRole(user.role).includes(item.view));
  }, [user, visibleNavItems]);
  const moreNavItems = useMemo(() => {
    if (!user) return [];
    return visibleNavItems.filter((item) => !primaryViewsForRole(user.role).includes(item.view));
  }, [user, visibleNavItems]);
  const activeInMore = moreNavItems.some((item) => item.view === view);

  useEffect(() => {
    if (!user) return;
    if (!visibleNavItems.some((item) => item.view === view)) {
      setView(defaultViewForRole(user.role));
    }
  }, [user, view, visibleNavItems]);

  const refreshPendingCount = useCallback(async () => {
    if (!user || user.role === 'CLIENT') {
      setPendingCount(0);
      return;
    }
    try {
      const response = await api.get<Schedule[]>('/schedules', { params: { status: 'PENDING' } });
      setPendingCount(response.data.length);
    } catch {
      setPendingCount(0);
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'CLIENT') {
      setPendingCount(0);
      return;
    }
    refreshPendingCount();
    const interval = window.setInterval(refreshPendingCount, 30000);
    return () => window.clearInterval(interval);
  }, [refreshPendingCount, user]);

  function handleLogin(token: string, loggedUser: User) {
    localStorage.setItem('delivery_token', token);
    setUser(loggedUser);
    setView(defaultViewForRole(loggedUser.role));
  }

  function logout() {
    localStorage.removeItem('delivery_token');
    setUser(null);
    setView('dashboard');
    setMoreOpen(false);
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen min-w-[1100px] items-center justify-center bg-[#F4F6F8] p-4 text-[#1E293B]">
        <div className="flex items-center gap-4 rounded-md border border-[#CBD5E1] bg-white px-6 py-4 shadow-sm">
          <AcessoCentralIcon className="h-10 w-10" aria-hidden="true" />
          <LoadingState label="Validando sessão do Acesso Central..." />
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

  if (tvMode && ['ADMIN', 'USER'].includes(user.role)) {
    return (
      <>
        <OperationTvScreen onError={showError} />
        {toast ? <Toast message={toast.message} type={toast.type} /> : null}
      </>
    );
  }

  return (
    <div className="app-simple min-h-screen min-w-[1100px] bg-[#F3F4F6] text-slate-900">
      {toast ? <Toast message={toast.message} type={toast.type} /> : null}

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto grid h-16 max-w-[1480px] grid-cols-[260px_1fr_auto] items-center gap-4 px-6">
          <Brand />
          <nav className="flex items-center justify-center gap-1">
            {primaryNavItems.map((item) => (
              <NavButton
                key={item.view}
                item={item}
                active={view === item.view}
                alert={item.view === 'schedules' && pendingCount > 0}
                alertCount={pendingCount}
                onClick={() => {
                  setView(item.view);
                  setMoreOpen(false);
                }}
              />
            ))}
            {moreNavItems.length ? (
              <div className="relative">
                <button
                  type="button"
                  className={`inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-100 ${
                    activeInMore || moreOpen
                      ? 'bg-sky-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                  onClick={() => setMoreOpen((value) => !value)}
                  aria-expanded={moreOpen}
                >
                  <MoreHorizontal size={16} />
                  <span>Mais</span>
                </button>
                {moreOpen ? (
                  <div className="absolute left-0 top-12 z-40 w-60 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg shadow-slate-950/10">
                    {moreNavItems.map((item) => (
                      <MoreNavButton
                        key={item.view}
                        item={item}
                        active={view === item.view}
                        onClick={() => {
                          setView(item.view);
                          setMoreOpen(false);
                        }}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </nav>
          <div className="flex min-w-[220px] items-center justify-end gap-3 border-l border-slate-200 pl-4">
            <UserCircle size={20} className="text-slate-500" />
            <div className="leading-tight">
              <p className="max-w-40 truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{roleLabel(user.role)}</p>
            </div>
            <IconButton className="h-9 w-9 rounded-md bg-white text-slate-600 ring-slate-200 hover:bg-slate-100" aria-label="Sair" onClick={logout}>
              <LogOut size={16} />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1480px] gap-5 px-6 py-5">
        <section className="rounded-md border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">{appConfig.name}</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-950">{currentTitle(view)}</h1>
            <p className="mt-1 max-w-4xl text-sm leading-6 text-slate-600">{currentDescription(view)}</p>
          </div>
        </section>

        {view === 'dashboard' ? <DashboardScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'schedules' ? (
          <SchedulesScreen role={user.role} onSuccess={showSuccess} onError={showError} onPendingChange={refreshPendingCount} />
        ) : null}
        {view === 'gate' ? <PortariaScreen role={user.role} onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'calendar' ? <CalendarScreen role={user.role} onError={showError} /> : null}
        {view === 'request' ? <ScheduleRequestScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'history' ? <ClientHistoryScreen onError={showError} /> : null}
        {view === 'tv' ? <OperationTvScreen onError={showError} embedded /> : null}
        {view === 'users' ? <UsersScreen onSuccess={showSuccess} onError={showError} /> : null}
        {view === 'reports' ? <ReportsScreen onSuccess={showSuccess} onError={showError} /> : null}
      </main>
    </div>
  );
}

function primaryViewsForRole(role: Role): View[] {
  if (role === 'ADMIN') return ['dashboard', 'schedules', 'gate', 'calendar', 'request'];
  if (role === 'USER') return ['gate', 'calendar', 'tv'];
  return ['request', 'history'];
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <AcessoCentralIcon tone="mark" className="h-10 w-10 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold text-slate-950">{appConfig.name}</p>
        <p className="text-xs text-slate-500">Portaria e agendamento</p>
      </div>
    </div>
  );
}

function NavButton({
  item,
  active,
  alert = false,
  alertCount = 0,
  onClick
}: {
  item: NavItem;
  active: boolean;
  alert?: boolean;
  alertCount?: number;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-100 ${
        active
          ? 'bg-sky-900 text-white'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
      }`}
    >
      <Icon size={16} />
      <span>{item.label}</span>
      {alert ? (
        <span className="relative ml-1 inline-flex h-3 w-3" aria-label={`${alertCount} solicitação pendente`}>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-red-600" />
        </span>
      ) : null}
    </button>
  );
}

function MoreNavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition ${
        active ? 'bg-sky-50 text-sky-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
      }`}
    >
      <Icon size={16} className="mt-0.5 shrink-0" />
      <span>
        <span className="block text-sm font-semibold">{item.label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{item.description}</span>
      </span>
    </button>
  );
}

function currentTitle(view: View) {
  const titles: Record<View, string> = {
    dashboard: 'Início da operação',
    schedules: 'Solicitações pendentes',
    gate: 'Portaria',
    calendar: 'Agenda de janelas',
    request: 'Solicitar agendamento',
    history: 'Minhas solicitações',
    users: 'Usuários',
    reports: 'Relatórios',
    tv: 'Painel TV'
  };
  return titles[view];
}

function currentDescription(view: View) {
  const descriptions: Record<View, string> = {
    dashboard: 'Resumo simples do que está agendado, em portaria e em recebimento.',
    schedules: 'Aprovar, remarcar ou recusar solicitações enviadas pelos clientes.',
    gate: 'Registrar chegada de fornecedores, visitantes, recebimento e saída.',
    calendar: 'Ver capacidade diária e distribuição dos agendamentos.',
    request: 'Informe os dados da entrega para solicitar uma janela de recebimento.',
    history: 'Acompanhe o status das solicitações feitas pelo seu usuário.',
    tv: 'Tela para monitor de operação com fornecedores por etapa.',
    users: 'Cadastro e status dos usuários do sistema.',
    reports: 'Consulta e exportação dos agendamentos.'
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

function defaultViewForRole(role: Role): View {
  if (role === 'CLIENT') return 'request';
  if (role === 'USER') return 'gate';
  return 'dashboard';
}
