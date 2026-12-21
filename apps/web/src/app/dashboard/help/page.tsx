'use client';
import { useState } from 'react';
import { formatDateTime } from '@safes360/shared';
import { Faq } from '@/components/Faq';
import { Panel } from '@/components/parts';
import { Badge, Field, Note, TextArea, useAction, useFetch } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const STATUS = { OPEN: ['Отворено', 'Open', 'warn'], IN_PROGRESS: ['Се решава', 'In progress', 'brand'], RESOLVED: ['Решено', 'Resolved', 'ok'] } as const;
export default function Help() {
  const { t, lang } = useI18n();
  const { data, reload } = useFetch<{ id: string; subject: string; status: keyof typeof STATUS; createdAt: string }[]>('/tickets');
  const [f, setF] = useState({ subject: '', message: '' });
  const [ok, setOk] = useState(false);
  const a = useAction();
  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Panel title={t('Чести прашања', 'Common questions')}><Faq /></Panel>
      <div className="grid content-start gap-5">
        <Panel title={t('Пријави проблем', 'Report a problem')}>
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setOk(false); void a.run(async () => { await api('/tickets', 'POST', f); setF({ subject: '', message: '' }); setOk(true); await reload(); }); }}>
            <Field label={t('Наслов', 'Subject')} required minLength={3} maxLength={120} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
            <TextArea label={t('Опис', 'Description')} required minLength={10} maxLength={3000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
            {a.error && <Note tone="error">{a.error}</Note>}
            {ok && <Note tone="ok">{t('Пријавата е примена. Статусот е прикажан подолу.', 'Your report was received. Its status appears below.')}</Note>}
            <button className="btn btn-primary" disabled={a.busy}>{t('Испрати пријава', 'Send report')}</button>
          </form>
        </Panel>
        {!!data?.length && <Panel title={t('Мои пријави', 'My reports')}><ul className="divide-y divide-line">{data.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-semibold">{x.subject}</p><p className="text-xs text-muted">{formatDateTime(x.createdAt, lang)}</p></div><Badge tone={STATUS[x.status][2]}>{STATUS[x.status][lang === 'mk' ? 0 : 1]}</Badge></li>)}</ul></Panel>}
      </div>
    </div>
  );
}
