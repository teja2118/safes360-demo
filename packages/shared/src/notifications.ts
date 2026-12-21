import type { EventParams as P, Lang, NotificationCategory, NotificationType, Severity } from './types';

interface Def { category: NotificationCategory; severity: Severity; title: Record<Lang, string>; body: Record<Lang, (p: P) => string> }
const d = (category: NotificationCategory, severity: Severity, mk: string, en: string, mkB: (p: P) => string, enB: (p: P) => string): Def =>
  ({ category, severity, title: { mk, en }, body: { mk: mkB, en: enB } });

const DEFS: Record<NotificationType, Def> = {
  ARRIVED_SCHOOL: d('location', 'success', 'Пристигнување во училиште', 'Arrived at school', () => 'Вашето дете безбедно пристигна во училиште.', () => 'Your child has safely arrived at school.'),
  LEFT_SCHOOL: d('location', 'info', 'Напуштено училиште', 'Left school', () => 'Вашето дете го напушти училиштето.', () => 'Your child has left school.'),
  ARRIVED_HOME: d('location', 'success', 'Пристигнување дома', 'Arrived home', () => 'Вашето дете пристигна дома.', () => 'Your child has arrived home.'),
  LEFT_HOME: d('location', 'info', 'Излегување од дома', 'Left home', () => 'Вашето дете излезе од дома.', () => 'Your child has left home.'),
  ENTERED_SAFE_ZONE: d('location', 'success', 'Влез во безбедна зона', 'Entered safe zone', (p) => `Вашето дете влезе во зоната „${p.zone}“.`, (p) => `Your child has entered the “${p.zone}” zone.`),
  LEFT_SAFE_ZONE: d('location', 'warning', 'Излез од безбедна зона', 'Left safe zone', (p) => `Вашето дете ја напушти зоната „${p.zone}“.`, (p) => `Your child has left the “${p.zone}” zone.`),
  ROUTE_DEVIATION: d('location', 'critical', 'Отстапување од рутата', 'Route deviation', () => 'Предупредување: Вашето дете се оддалечи од вообичаената рута.', () => 'Warning: Your child has moved away from the usual route.'),
  BACK_ON_ROUTE: d('location', 'info', 'Повторно на рутата', 'Back on route', () => 'Вашето дете се врати на вообичаената рута.', () => 'Your child is back on the usual route.'),
  UNUSUAL_SPEED: d('location', 'critical', 'Невообичаена брзина', 'Unusual speed', (p) => `Забележано е движење од околу ${p.speed} км/ч. Вашиот праг е ${p.limit} км/ч.`, (p) => `Movement of about ${p.speed} km/h was detected. Your threshold is ${p.limit} km/h.`),
  PROLONGED_STOP: d('location', 'warning', 'Подолго застанување', 'Prolonged stop', (p) => `Вашето дете не се движи повеќе од ${p.minutes} мин. надвор од безбедна зона.`, (p) => `Your child has not moved for more than ${p.minutes} min outside a safe zone.`),
  LOW_BATTERY: d('device', 'warning', 'Слаба батерија', 'Low battery', (p) => `Батеријата на чевлите е на ${p.pct}%. Наполнете ја со магнетниот полнач.`, (p) => `The shoe battery is at ${p.pct}%. Recharge it with the magnetic charger.`),
  GPS_LOST: d('device', 'warning', 'GPS сигналот е недостапен', 'GPS signal unavailable', () => 'Уредот во моментов нема GPS сигнал. Прикажана е последната позната локација.', () => 'The device currently has no GPS signal. The last known location is shown.'),
  GPS_RESTORED: d('device', 'info', 'GPS сигналот е вратен', 'GPS signal restored', () => 'Уредот повторно прима GPS сигнал.', () => 'The device is receiving a GPS signal again.'),
  CONNECTION_LOST: d('device', 'critical', 'Изгубена врска со уредот', 'Device connection lost', () => 'Уредот престана да испраќа податоци.', () => 'The device has stopped sending data.'),
  CONNECTION_RESTORED: d('device', 'success', 'Уредот е повторно поврзан', 'Device reconnected', () => 'Врската со уредот е повторно воспоставена.', () => 'The connection to the device has been restored.'),
  SENSOR_PROBLEM: d('device', 'warning', 'Проблем со сензор', 'Sensor problem', () => 'Сензорот за пулс пријави проблем. Проверете дали чевелот добро налегнува.', () => 'The pulse sensor reported a problem. Check that the shoe fits properly.'),
  PULSE_UNUSUAL: d('pulse', 'warning', 'Невообичаен пулс', 'Unusual pulse reading', (p) => `Отчитан е пулс од ${p.bpm} bpm, надвор од опсегот што го поставивте. Ова не е медицинска проценка.`, (p) => `A pulse of ${p.bpm} bpm was read, outside the range you set. This is not a medical assessment.`),
  PULSE_STOPPED: d('pulse', 'warning', 'Нема податоци за пулс', 'Pulse data stopped', () => 'Сензорот за пулс престана да испраќа податоци.', () => 'The pulse sensor has stopped sending data.'),
};

export function describeNotification(type: NotificationType, params: P | null | undefined, lang: Lang) {
  const def = DEFS[type];
  return { title: def.title[lang], body: def.body[lang](params ?? {}), category: def.category, severity: def.severity };
}
export const notificationCategory = (t: NotificationType) => DEFS[t].category;
