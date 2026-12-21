'use client';
import { useEffect, useState } from 'react';
import { CheckCheck, MailOpen, Trash2 } from 'lucide-react';
import type { NotificationDTO } from '@safes360/shared';
import { NotificationRow } from '@/components/parts';
import { Empty, ErrorState, Loading, Note, useAction, useFetch } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';

export default function Notifications() {
  const { t } = useI18n();
  const { version, reloadUnread, reloadOverview } = useLive();
  const [f, setF] = useState('');
  const { data, error, loading, reload } = useFetch<{ items: NotificationDTO[]; unread: number }>(`/notifications${f}`);
  const a = useAction();
  useEffect(() => { if (version) void reload(); }, [version, reload]);
  const act = (fn: () => Promise<unknown>) => void a.run(async () => { await fn(); await Promise.all([reload(), reloadUnread(), reloadOverview()]); });
  const tabs = [['', t('Сите', 'All')], ['?unread=true', t('Непрочитани', 'Unread')], ['?category=location', t('Локација', 'Location')], ['?category=device', t('Уред', 'Device')], ['?category=pulse', t('Пулс', 'Pulse')]];
  const btn = 'grid size-10 place-items-center rounded-lg text-muted hover:bg-white';
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">{tabs.map(([k, label]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${f === k ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand'}`}>{label}</button>)}</div>
        <button className="btn btn-ghost btn-sm" disabled={!data?.unread || a.busy} onClick={() => act(() => api('/notifications/read', 'POST', {}))}><CheckCheck size={16} />{t('Означи сè како прочитано', 'Mark all as read')}</button>
      </div>
      {a.error && <Note tone="error" className="mb-4">{a.error}</Note>}
      <div className="card overflow-hidden">
        {error ? <ErrorState error={error} retry={reload} /> : loading || !data ? <Loading /> : !data.items.length ? <Empty title={t('Нема известувања тука', 'No notifications here')} /> :
          <ul className="divide-y divide-line">{data.items.map((n) => <li key={n.id}><NotificationRow n={n} actions={<div className="flex shrink-0">{!n.readAt && <button className={`${btn} hover:text-brand`} title={t('Означи како прочитано', 'Mark as read')} aria-label={t('Означи како прочитано', 'Mark as read')} onClick={() => act(() => api('/notifications/read', 'POST', { ids: [n.id] }))}><MailOpen size={17} /></button>}<button className={`${btn} hover:text-bad`} title={t('Избриши', 'Delete')} aria-label={t('Избриши', 'Delete')} onClick={() => act(() => api(`/notifications/${n.id}`, 'DELETE'))}><Trash2 size={17} /></button></div>} /></li>)}</ul>}
      </div>
    </div>
  );
}
