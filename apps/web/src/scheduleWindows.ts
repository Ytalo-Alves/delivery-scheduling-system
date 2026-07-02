export type DayWindowConfig = {
  enabled: boolean;
  startTime: string;
  endTime: string;
  windowMinutes: number;
  docks: string[];
};

export type CalendarConfig = Record<number, DayWindowConfig>;

export const capacityStorageKey = 'delivery_window_capacity_by_weekday';
export const calendarConfigStorageKey = 'delivery_window_calendar_config_v2';

export const weekDays = [
  { index: 0, short: 'Dom', label: 'Domingo' },
  { index: 1, short: 'Seg', label: 'Segunda-feira' },
  { index: 2, short: 'Ter', label: 'Terca-feira' },
  { index: 3, short: 'Qua', label: 'Quarta-feira' },
  { index: 4, short: 'Qui', label: 'Quinta-feira' },
  { index: 5, short: 'Sex', label: 'Sexta-feira' },
  { index: 6, short: 'Sab', label: 'Sabado' }
] as const;

export const defaultDayConfig: DayWindowConfig = {
  enabled: true,
  startTime: '08:00',
  endTime: '18:00',
  windowMinutes: 60,
  docks: ['01', '02']
};

export const defaultCalendarConfig: CalendarConfig = {
  0: { ...defaultDayConfig, enabled: false, startTime: '08:00', endTime: '12:00', docks: [] },
  1: { ...defaultDayConfig },
  2: { ...defaultDayConfig },
  3: { ...defaultDayConfig },
  4: { ...defaultDayConfig },
  5: { ...defaultDayConfig, endTime: '17:00' },
  6: { ...defaultDayConfig, startTime: '08:00', endTime: '12:00', docks: ['01'] }
};

export function buildConfigFromRules(rules: Partial<Record<number, Partial<DayWindowConfig>>>): CalendarConfig {
  return weekDays.reduce<CalendarConfig>((acc, day) => {
    acc[day.index] = normalizeDayConfig({
      ...defaultCalendarConfig[day.index],
      ...rules[day.index]
    });
    return acc;
  }, {});
}

export function cloneCalendarConfig(config: CalendarConfig): CalendarConfig {
  return weekDays.reduce<CalendarConfig>((acc, day) => {
    acc[day.index] = {
      ...config[day.index],
      docks: [...config[day.index].docks]
    };
    return acc;
  }, {});
}

export function normalizeDayConfig(config: DayWindowConfig): DayWindowConfig {
  return {
    enabled: config.enabled,
    startTime: isValidTime(config.startTime) ? config.startTime : defaultDayConfig.startTime,
    endTime: isValidTime(config.endTime) ? config.endTime : defaultDayConfig.endTime,
    windowMinutes: normalizeWindowMinutes(config.windowMinutes),
    docks: parseDocks(config.docks)
  };
}

export function normalizeWindowMinutes(value: number) {
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) return defaultDayConfig.windowMinutes;
  return Math.max(15, Math.round(minutes));
}

export function buildDockNumbers(value: number) {
  const count = Math.max(0, Math.min(Math.floor(Number(value) || 0), 99));
  const width = count >= 10 ? 2 : 1;
  return Array.from({ length: count }, (_, index) => String(index + 1).padStart(width, '0'));
}

export function formatDockRange(docks: string[]) {
  if (docks.length === 0) return 'Nenhuma doca';
  if (docks.length <= 6) return docks.join(', ');
  return `${docks[0]} a ${docks[docks.length - 1]} (${docks.length} docas)`;
}

export function parseDocks(value: string | string[]) {
  const items = Array.isArray(value) ? value : value.split(',');
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

export function isValidTime(value: string) {
  return /^\d{2}:\d{2}$/.test(value);
}

export function timeToMinutes(value: string) {
  if (!isValidTime(value)) return 0;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getOperationMinutes(config: DayWindowConfig) {
  return Math.max(timeToMinutes(config.endTime) - timeToMinutes(config.startTime), 0);
}

export function getDayCapacity(config: DayWindowConfig) {
  if (!config.enabled || config.docks.length === 0) return 0;
  const operationMinutes = getOperationMinutes(config);
  if (operationMinutes <= 0 || config.windowMinutes <= 0) return 0;
  return Math.floor(operationMinutes / config.windowMinutes) * config.docks.length;
}

export function getUniqueDocks(config: CalendarConfig) {
  return Array.from(new Set(weekDays.flatMap((day) => config[day.index].docks)));
}

export function getDayTimeSlots(config: DayWindowConfig) {
  if (!config.enabled || config.windowMinutes <= 0 || config.docks.length === 0) return [];
  const start = timeToMinutes(config.startTime);
  const end = timeToMinutes(config.endTime);
  const slots: string[] = [];
  for (let current = start; current + config.windowMinutes <= end; current += config.windowMinutes) {
    slots.push(minutesToTime(current));
  }
  return slots;
}

export function loadCalendarConfig(): CalendarConfig {
  try {
    const stored = localStorage.getItem(calendarConfigStorageKey);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<CalendarConfig>;
      return weekDays.reduce<CalendarConfig>((acc, day) => {
        acc[day.index] = normalizeDayConfig({
          ...defaultCalendarConfig[day.index],
          ...parsed[day.index]
        });
        return acc;
      }, {});
    }

    const legacy = localStorage.getItem(capacityStorageKey);
    if (!legacy) return cloneCalendarConfig(defaultCalendarConfig);
    const parsedLegacy = JSON.parse(legacy) as Partial<Record<number, number>>;
    return weekDays.reduce<CalendarConfig>((acc, day) => {
      const legacyCapacity = parsedLegacy[day.index];
      const base = defaultCalendarConfig[day.index];
      acc[day.index] = normalizeDayConfig({
        ...base,
        enabled: typeof legacyCapacity === 'number' ? legacyCapacity > 0 : base.enabled,
        docks: typeof legacyCapacity === 'number' && legacyCapacity > 0 ? base.docks : []
      });
      return acc;
    }, {});
  } catch {
    return cloneCalendarConfig(defaultCalendarConfig);
  }
}
