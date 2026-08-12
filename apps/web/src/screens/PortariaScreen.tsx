import { AlertTriangle, BadgeCheck, Building2, CheckCircle2, DoorOpen, LogOut, PackageOpen, Search, UserPlus, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, Select, StatusBadge, Textarea } from '../components/ui';
import { getUniqueDocks, loadCalendarConfig } from '../scheduleWindows';
import type { CalendarConfig } from '../scheduleWindows';
import type { Role, Schedule } from '../types';
import { formatDate, formatDateTime } from '../utils';

type GateAction =
  | { type: 'check-in'; schedule: Schedule }
  | { type: 'start-receiving'; schedule: Schedule }
  | { type: 'complete'; schedule: Schedule }
  | { type: 'no-show'; schedule: Schedule }
  | null;

type GateView = 'suppliers' | 'visitors';

type Visitor = {
  id: string;
  name: string;
  document: string;
  company: string;
  personToVisit: string;
  reason: string;
  badge: string;
  vehiclePlate: string;
  notes: string;
  enteredAt: string;
  exitedAt: string | null;
};

const visitorsStorageKey = 'delivery_gate_visitors';

export function PortariaScreen({
  role,
  onSuccess,
  onError
}: {
  role: Role;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>(() => loadVisitors());
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [activeView, setActiveView] = useState<GateView>('suppliers');
  const [visitorOpen, setVisitorOpen] = useState(false);
  const [action, setAction] = useState<GateAction>(null);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get<Schedule[]>('/schedules');
      setSchedules(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function saveVisitors(nextVisitors: Visitor[]) {
    setVisitors(nextVisitors);
    localStorage.setItem(visitorsStorageKey, JSON.stringify(nextVisitors));
  }

  const gateSchedules = useMemo(() => {
    const value = query.trim().toLowerCase();
    const allowedStatuses = role === 'USER' ? ['CHECKED_IN'] : ['APPROVED', 'CHECKED_IN', 'RECEIVING', 'COMPLETED'];
    return schedules
      .filter((item) => allowedStatuses.includes(item.status))
      .filter((item) => {
        if (!value) return true;
        return [item.supplier_name, item.order_number, item.vehicle_plate ?? '', item.driver_name ?? ''].join(' ').toLowerCase().includes(value);
      })
      .sort((a, b) => {
        const statusOrder = statusPriority(a.status) - statusPriority(b.status);
        if (statusOrder !== 0) return statusOrder;
        const dateSort = a.requested_date.localeCompare(b.requested_date);
        return dateSort !== 0 ? dateSort : a.requested_time.localeCompare(b.requested_time);
      });
  }, [query, role, schedules]);

  const visitorsInside = visitors.filter((visitor) => !visitor.exitedAt);
  const approved = gateSchedules.filter((schedule) => schedule.status === 'APPROVED').length;
  const checkedIn = gateSchedules.filter((schedule) => schedule.status === 'CHECKED_IN').length;
  const receiving = gateSchedules.filter((schedule) => schedule.status === 'RECEIVING').length;

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 md:grid-cols-4">
        <GateMetric label="Liberados para chegada" value={approved} icon={<BadgeCheck size={18} />} />
        <GateMetric label="Na portaria" value={checkedIn} icon={<DoorOpen size={18} />} />
        <GateMetric label="Em recebimento" value={receiving} icon={<PackageOpen size={18} />} />
        <GateMetric label="Visitantes no local" value={visitorsInside.length} icon={<Users size={18} />} />
      </section>

      <Panel className="overflow-hidden">
        <header className="grid gap-4 border-b border-slate-200 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-sky-100 text-sky-800">
              <DoorOpen size={20} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-950">Controle da portaria</h2>
              <p className="mt-1 text-sm text-slate-600">Separe o atendimento de fornecedores agendados das entradas avulsas de visitantes.</p>
            </div>
          </div>
          <GateViewTabs
            activeView={activeView}
            supplierCount={gateSchedules.length}
            visitorCount={visitorsInside.length}
            role={role}
            onChange={setActiveView}
          />
        </header>

        {activeView === 'suppliers' ? (
          <>
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div className="grid gap-3 lg:grid-cols-[1fr_minmax(280px,520px)] lg:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">Fornecedores agendados</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {role === 'USER'
                      ? 'Use esta fila para liberar fornecedores já identificados para a doca.'
                      : 'Use esta fila para chegada, recebimento, liberação e no-show.'}
                  </p>
                </div>
                <div className="relative">
                  <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <Input
                    className="w-full pl-9"
                    placeholder="Buscar fornecedor, pedido, placa ou motorista"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
              </div>
            </div>
            {loading ? (
              <LoadingState label="Carregando portaria..." />
            ) : gateSchedules.length ? (
              <GateScheduleTable role={role} schedules={gateSchedules} onAction={setAction} />
            ) : (
              <EmptyState title="Nenhuma agenda para portaria" description="Agendamentos confirmados aparecerão aqui para registrar chegada." />
            )}
          </>
        ) : role === 'ADMIN' ? (
          <div>
            <div className="grid gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <h3 className="text-sm font-semibold text-slate-950">Visitantes avulsos</h3>
                <p className="mt-1 text-sm text-slate-500">Use esta área para entradas sem pedido ou agendamento de entrega.</p>
              </div>
              <Button type="button" icon={<UserPlus size={16} />} onClick={() => setVisitorOpen(true)}>
                Registrar visitante
              </Button>
            </div>
            {visitors.length ? (
              <VisitorTable
                visitors={visitors}
                onExit={(visitor) => {
                  const nextVisitors = visitors.map((item) =>
                    item.id === visitor.id ? { ...item, exitedAt: new Date().toISOString() } : item
                  );
                  saveVisitors(nextVisitors);
                  onSuccess('Saída de visitante registrada.');
                }}
              />
            ) : (
              <EmptyState title="Nenhum visitante registrado" description="Use o botão Registrar visitante para controlar entradas avulsas." />
            )}
          </div>
        ) : null}
      </Panel>

      {visitorOpen ? (
        <VisitorModal
          onClose={() => setVisitorOpen(false)}
          onSave={(visitor) => {
            saveVisitors([visitor, ...visitors]);
            setVisitorOpen(false);
            onSuccess('Entrada de visitante registrada.');
          }}
        />
      ) : null}

      {action ? (
        <GateActionModal
          action={action}
          onClose={() => setAction(null)}
          onSuccess={async (message) => {
            onSuccess(message);
            setAction(null);
            await load();
          }}
          onError={onError}
        />
      ) : null}
    </div>
  );
}

function GateViewTabs({
  activeView,
  supplierCount,
  visitorCount,
  role,
  onChange
}: {
  activeView: GateView;
  supplierCount: number;
  visitorCount: number;
  role: Role;
  onChange: (view: GateView) => void;
}) {
  const tabs: Array<{ id: GateView; label: string; count: number; icon: React.ReactNode }> =
    role === 'USER'
      ? [{ id: 'suppliers', label: 'Iniciar recebimento', count: supplierCount, icon: <PackageOpen size={16} /> }]
      : [
          { id: 'suppliers', label: 'Fornecedores agendados', count: supplierCount, icon: <BadgeCheck size={16} /> },
          { id: 'visitors', label: 'Visitantes avulsos', count: visitorCount, icon: <UserPlus size={16} /> }
        ];

  return (
    <div className="inline-grid rounded-md bg-slate-100 p-1 ring-1 ring-slate-200 sm:grid-cols-2" role="tablist" aria-label="Tipos de registro da portaria">
      {tabs.map((tab) => {
        const active = activeView === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-semibold transition ${
              active
                ? 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-950'
            }`}
            onClick={() => onChange(tab.id)}
          >
            {tab.icon}
            <span className="whitespace-nowrap">{tab.label}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${active ? 'bg-sky-100 text-sky-800' : 'bg-white text-slate-600'}`}>
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function GateScheduleTable({ role, schedules, onAction }: { role: Role; schedules: Schedule[]; onAction: (action: Exclude<GateAction, null>) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] text-left text-sm">
        <thead>
          <tr>
            <th className="px-5 py-3">Fornecedor / pedido</th>
            <th className="px-5 py-3">Janela</th>
            <th className="px-5 py-3">Doca</th>
            <th className="px-5 py-3">Placa</th>
            <th className="px-5 py-3">Motorista</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3 text-right">Ação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {schedules.map((schedule) => (
            <tr key={schedule.id}>
              <td className="px-5 py-4">
                <p className="font-semibold text-slate-950">{schedule.supplier_name}</p>
                <p className="mt-1 text-xs text-slate-500">Pedido {schedule.order_number}</p>
              </td>
              <td className="px-5 py-4 text-slate-700">{formatDate(schedule.requested_date)} às {schedule.requested_time}</td>
              <td className="px-5 py-4 text-slate-700">{schedule.dock ?? 'A definir'}</td>
              <td className="px-5 py-4 text-slate-700">{schedule.vehicle_plate ?? '-'}</td>
              <td className="px-5 py-4 text-slate-700">{schedule.driver_name ?? '-'}</td>
              <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-2">
                  {role === 'ADMIN' && isNoShowAvailable(schedule) ? (
                    <Button type="button" variant="danger" icon={<AlertTriangle size={16} />} onClick={() => onAction({ type: 'no-show', schedule })}>
                      No-show
                    </Button>
                  ) : null}
                  {role === 'ADMIN' && schedule.status === 'APPROVED' && !isNoShowAvailable(schedule) ? (
                    <Button type="button" icon={<DoorOpen size={16} />} onClick={() => onAction({ type: 'check-in', schedule })}>
                      Registrar chegada
                    </Button>
                  ) : null}
                  {schedule.status === 'CHECKED_IN' ? (
                    <Button type="button" icon={<PackageOpen size={16} />} onClick={() => onAction({ type: 'start-receiving', schedule })}>
                      Iniciar recebimento
                    </Button>
                  ) : null}
                  {role === 'ADMIN' && schedule.status === 'RECEIVING' ? (
                    <Button type="button" icon={<CheckCircle2 size={16} />} onClick={() => onAction({ type: 'complete', schedule })}>
                      Liberar
                    </Button>
                  ) : null}
                  {schedule.status === 'COMPLETED' ? (
                    <span className="text-sm font-medium text-slate-500">Concluído</span>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VisitorTable({ visitors, onExit }: { visitors: Visitor[]; onExit: (visitor: Visitor) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead>
          <tr>
            <th className="px-5 py-3">Visitante</th>
            <th className="px-5 py-3">Empresa</th>
            <th className="px-5 py-3">Destino</th>
            <th className="px-5 py-3">Entrada</th>
            <th className="px-5 py-3">Saída</th>
            <th className="px-5 py-3">Crachá</th>
            <th className="px-5 py-3 text-right">Ação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {visitors.map((visitor) => (
            <tr key={visitor.id}>
              <td className="px-5 py-4">
                <p className="font-semibold text-slate-950">{visitor.name}</p>
                <p className="mt-1 text-xs text-slate-500">{visitor.document}</p>
              </td>
              <td className="px-5 py-4 text-slate-700">{visitor.company || '-'}</td>
              <td className="px-5 py-4 text-slate-700">
                {visitor.personToVisit || '-'}
                <span className="block text-xs text-slate-500">{visitor.reason}</span>
              </td>
              <td className="px-5 py-4 text-slate-700">{formatDateTime(visitor.enteredAt)}</td>
              <td className="px-5 py-4 text-slate-700">{visitor.exitedAt ? formatDateTime(visitor.exitedAt) : 'No local'}</td>
              <td className="px-5 py-4 text-slate-700">{visitor.badge || '-'}</td>
              <td className="px-5 py-4 text-right">
                {!visitor.exitedAt ? (
                  <Button type="button" variant="secondary" icon={<LogOut size={16} />} onClick={() => onExit(visitor)}>
                    Registrar saída
                  </Button>
                ) : (
                  <span className="text-sm text-slate-500">Finalizado</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VisitorModal({ onClose, onSave }: { onClose: () => void; onSave: (visitor: Visitor) => void }) {
  const [name, setName] = useState('');
  const [document, setDocument] = useState('');
  const [company, setCompany] = useState('');
  const [personToVisit, setPersonToVisit] = useState('');
  const [reason, setReason] = useState('');
  const [badge, setBadge] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [notes, setNotes] = useState('');
  const canSave = name.trim().length >= 2 && document.trim().length >= 3 && reason.trim().length >= 3;

  function save() {
    if (!canSave) return;
    onSave({
      id: crypto.randomUUID(),
      name: name.trim(),
      document: document.trim(),
      company: company.trim(),
      personToVisit: personToVisit.trim(),
      reason: reason.trim(),
      badge: badge.trim(),
      vehiclePlate: vehiclePlate.trim().toUpperCase(),
      notes: notes.trim(),
      enteredAt: new Date().toISOString(),
      exitedAt: null
    });
  }

  return (
    <Modal title="Registrar visitante" onClose={onClose} size="lg">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do visitante">
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Documento">
          <Input value={document} onChange={(event) => setDocument(event.target.value)} />
        </Field>
        <Field label="Empresa">
          <Input value={company} onChange={(event) => setCompany(event.target.value)} />
        </Field>
        <Field label="Pessoa / setor visitado">
          <Input value={personToVisit} onChange={(event) => setPersonToVisit(event.target.value)} />
        </Field>
        <Field label="Motivo da visita">
          <Select value={reason} onChange={(event) => setReason(event.target.value)}>
            <option value="">Selecione</option>
            <option value="Reunião">Reunião</option>
            <option value="Prestador de serviço">Prestador de serviço</option>
            <option value="Entrevista">Entrevista</option>
            <option value="Auditoria">Auditoria</option>
            <option value="Outro">Outro</option>
          </Select>
        </Field>
        <Field label="Crachá">
          <Input value={badge} onChange={(event) => setBadge(event.target.value)} placeholder="Ex.: V-024" />
        </Field>
        <Field label="Placa do veículo">
          <Input value={vehiclePlate} onChange={(event) => setVehiclePlate(event.target.value.toUpperCase())} />
        </Field>
        <Field label="Observações">
          <Input value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>Voltar</Button>
        <Button type="button" disabled={!canSave} icon={<Building2 size={16} />} onClick={save}>
          Registrar entrada
        </Button>
      </div>
    </Modal>
  );
}

function GateActionModal({
  action,
  onClose,
  onSuccess,
  onError
}: {
  action: Exclude<GateAction, null>;
  onClose: () => void;
  onSuccess: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [vehiclePlate, setVehiclePlate] = useState(action.schedule.vehicle_plate ?? '');
  const [driverName, setDriverName] = useState(action.schedule.driver_name ?? '');
  const [driverDocument, setDriverDocument] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [dock, setDock] = useState(action.schedule.dock ? formatDockValue(action.schedule.dock) : '');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [calendarConfig, setCalendarConfig] = useState<CalendarConfig>(() => loadCalendarConfig());
  const dockOptions = useMemo(() => getConfiguredDocksForSchedule(action.schedule, calendarConfig), [action.schedule, calendarConfig]);

  useEffect(() => {
    const refreshCalendarConfig = () => setCalendarConfig(loadCalendarConfig());
    window.addEventListener('storage', refreshCalendarConfig);
    window.addEventListener('focus', refreshCalendarConfig);
    return () => {
      window.removeEventListener('storage', refreshCalendarConfig);
      window.removeEventListener('focus', refreshCalendarConfig);
    };
  }, []);

  useEffect(() => {
    if (dock && !dockOptions.includes(dock)) {
      setDock('');
    }
  }, [dock, dockOptions]);

  const title = {
    'check-in': 'Registrar chegada de fornecedor',
    'start-receiving': 'Iniciar recebimento',
    complete: 'Liberar veículo',
    'no-show': 'Registrar no-show'
  }[action.type];

  const disabled =
    loading ||
    (action.type === 'check-in' && (vehiclePlate.trim().length < 3 || driverName.trim().length < 2 || driverDocument.trim().length < 3 || dockOptions.length === 0 || dock.trim().length < 1)) ||
    (action.type === 'start-receiving' && (dockOptions.length === 0 || dock.trim().length < 1));

  async function submit() {
    setLoading(true);
    try {
      if (action.type === 'check-in') {
        await api.patch(`/schedules/${action.schedule.id}/check-in`, {
          vehicle_plate: vehiclePlate.trim().toUpperCase(),
          driver_name: driverName.trim(),
          driver_document: driverDocument.trim(),
          driver_phone: driverPhone.trim() || undefined,
          dock: dock.trim() || undefined,
          notes: notes.trim() || undefined
        });
        await onSuccess('Chegada do fornecedor registrada.');
      }
      if (action.type === 'start-receiving') {
        await api.patch(`/schedules/${action.schedule.id}/start-receiving`, {
          dock: dock.trim(),
          notes: notes.trim() || undefined
        });
        await onSuccess('Recebimento iniciado.');
      }
      if (action.type === 'complete') {
        await api.patch(`/schedules/${action.schedule.id}/complete`, {
          notes: notes.trim() || undefined
        });
        await onSuccess('Veículo liberado.');
      }
      if (action.type === 'no-show') {
        await api.patch(`/schedules/${action.schedule.id}/no-show`, {
          notes: notes.trim() || undefined
        });
        await onSuccess('No-show registrado.');
      }
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} size="lg">
      <div className="grid gap-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
          <p className="font-semibold text-slate-950">{action.schedule.supplier_name}</p>
          <p className="mt-1 text-sm text-slate-600">
            Pedido {action.schedule.order_number} · {formatDate(action.schedule.requested_date)} {action.schedule.requested_time}
          </p>
        </div>

        {action.type === 'no-show' ? (
          <div className="rounded-md border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
            Confirme o no-show somente se o fornecedor não compareceu e não houve movimentação pela portaria. A ocorrência será registrada como notificação/multa por não comparecimento.
          </div>
        ) : null}

        {action.type === 'check-in' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Placa">
              <Input value={vehiclePlate} onChange={(event) => setVehiclePlate(event.target.value.toUpperCase())} />
            </Field>
            <Field label="Motorista">
              <Input value={driverName} onChange={(event) => setDriverName(event.target.value)} />
            </Field>
            <Field label="Documento do motorista">
              <Input value={driverDocument} onChange={(event) => setDriverDocument(event.target.value)} />
            </Field>
            <Field label="Telefone">
              <Input value={driverPhone} onChange={(event) => setDriverPhone(event.target.value)} />
            </Field>
            <Field label="Doca">
              <DockSelect value={dock} options={dockOptions} onChange={setDock} />
            </Field>
          </div>
        ) : null}

        {action.type === 'start-receiving' ? (
          <Field label="Doca de recebimento">
            <DockSelect value={dock} options={dockOptions} onChange={setDock} />
          </Field>
        ) : null}

        <Field label="Observação">
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>Voltar</Button>
        <Button type="button" disabled={disabled} loading={loading} onClick={submit}>
          Confirmar
        </Button>
      </div>
    </Modal>
  );
}

function GateMetric({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <Panel className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-950">{value}</p>
        </div>
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-sky-100 text-sky-800 ring-1 ring-sky-200">
          {icon}
        </span>
      </div>
    </Panel>
  );
}

function DockSelect({ value, options, onChange }: { value: string; options: string[]; onChange: (value: string) => void }) {
  if (options.length === 0) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
        Nenhuma doca configurada para este dia. Ajuste as janelas da agenda antes de registrar.
      </div>
    );
  }

  return (
    <Select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Selecione a doca</option>
      {options.map((dock) => (
        <option key={dock} value={dock}>
          {formatDockLabel(dock)}
        </option>
      ))}
    </Select>
  );
}

function getConfiguredDocksForSchedule(schedule: Schedule, config: CalendarConfig) {
  const date = parseDateKey(schedule.requested_date);
  const dayConfig = config[date.getDay()];
  const dayDocks = dayConfig?.enabled ? dayConfig.docks : [];
  const source = dayDocks.length > 0 ? dayDocks : getUniqueDocks(config);
  return source.map(formatDockValue);
}

function formatDockValue(value: string) {
  return value.startsWith('Doca ') ? value : `Doca ${value}`;
}

function formatDockLabel(value: string) {
  return formatDockValue(value);
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isNoShowAvailable(schedule: Schedule) {
  return (
    schedule.status === 'APPROVED' &&
    schedule.requested_date < toDateKey(new Date()) &&
    !schedule.checked_in_at &&
    !schedule.receiving_started_at &&
    !schedule.completed_at
  );
}

function statusPriority(status: Schedule['status']) {
  const priority: Record<Schedule['status'], number> = {
    APPROVED: 1,
    CHECKED_IN: 2,
    RECEIVING: 3,
    COMPLETED: 4,
    PENDING: 5,
    RESCHEDULED: 6,
    REJECTED: 7,
    CANCELED: 8,
    NO_SHOW: 9
  };
  return priority[status];
}

function loadVisitors() {
  try {
    const stored = localStorage.getItem(visitorsStorageKey);
    return stored ? (JSON.parse(stored) as Visitor[]) : [];
  } catch {
    return [];
  }
}
