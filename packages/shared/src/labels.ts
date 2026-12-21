import type { Lang } from './types';

const l = (mk: string, en: string): Record<Lang, string> => ({ mk, en });
export const LABELS = {
  zone: { HOME: l('Дом', 'Home'), SCHOOL: l('Училиште', 'School'), GRANDPARENTS: l('Баба и дедо', "Grandparents' house"), OTHER: l('Друга локација', 'Other location') },
  status: { CONNECTED: l('Поврзан', 'Connected'), DISCONNECTED: l('Неповрзан', 'Disconnected'), NEVER_CONNECTED: l('Сè уште не е поврзан', 'Not connected yet') },
  signal: { GOOD: l('Добар', 'Good'), WEAK: l('Слаб', 'Weak'), LOST: l('Нема сигнал', 'No signal'), UNKNOWN: l('Непознат', 'Unknown') },
  sensor: { OK: l('Работи', 'Working'), ERROR: l('Проблем', 'Problem'), UNKNOWN: l('Непознато', 'Unknown') },
  movement: { WALKING: l('Оди', 'Walking'), STATIONARY: l('Мирува', 'Stationary'), FAST: l('Брзо движење', 'Moving fast'), UNKNOWN: l('Непознато', 'Unknown') },
  source: { SIMULATED: l('Симулирани податоци', 'Simulated data'), DEVICE: l('Податоци од уред', 'Device data') },
} as const;

export const formatDistance = (m: number, lang: Lang = 'en') => {
  const [a, b] = lang === 'mk' ? ['м', 'км'] : ['m', 'km'];
  return m < 1000 ? `${Math.round(m)} ${a}` : `${(m / 1000).toFixed(2)} ${b}`;
};
export const formatSpeed = (kmh: number, lang: Lang = 'en') => `${kmh.toFixed(1)} ${lang === 'mk' ? 'км/ч' : 'km/h'}`;
export function formatDuration(sec: number, lang: Lang) {
  const min = Math.round(sec / 60);
  const [h, m] = lang === 'mk' ? ['ч', 'мин'] : ['h', 'min'];
  return min < 60 ? `${min} ${m}` : `${Math.floor(min / 60)} ${h} ${min % 60} ${m}`;
}
// Month names live here because not every browser or phone ships Macedonian locale data.
const MONTHS: Record<Lang, string[]> = {
  mk: ['јан', 'фев', 'мар', 'апр', 'мај', 'јун', 'јул', 'авг', 'сеп', 'окт', 'ное', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export function formatDateTime(iso: string, lang: Lang, withTime = true) {
  const dt = new Date(iso);
  const date = `${dt.getDate()} ${MONTHS[lang][dt.getMonth()]} ${dt.getFullYear()}`;
  return withTime ? `${date}, ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}` : date;
}
export function formatDay(date: string, lang: Lang) {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[lang][m - 1]}`;
}
export function timeAgo(iso: string, lang: Lang, now = Date.now()) {
  const mk = lang === 'mk';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return mk ? 'пред помалку од минута' : 'less than a minute ago';
  const m = Math.round(s / 60);
  if (m < 60) return mk ? `пред ${m} мин` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return mk ? `пред ${h} ч` : `${h} h ago`;
  return formatDateTime(iso, lang);
}
export const SHOE_SIZES = [26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];
