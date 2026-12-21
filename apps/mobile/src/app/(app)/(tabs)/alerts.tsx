import { useState } from 'react';
import { View } from 'react-native';
import type { NotificationDTO } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useLive } from '@/lib/live';
import { Btn, C, Card, Choice, Empty, ErrorState, IconBtn, Loading, Note, NotifRow, Screen, useAction, useFetch } from '@/ui';

type Filter = 'all' | 'unread' | 'location' | 'device' | 'pulse';

export default function Alerts() {
  const { t } = useI18n();
  const l = useLive();
  const a = useAction();
  const [f, setF] = useState<Filter>('all');
  const { data, error, reload } = useFetch<{ items: NotificationDTO[]; unread: number }>(`/notifications${f === 'all' ? '' : f === 'unread' ? '?unread=true' : `?category=${f}`}`, l.version);
  const change = (fn: () => Promise<unknown>) => void a.run(async () => { await fn(); await Promise.all([reload(), l.reloadUnread(), l.reloadOverview()]); });
  return (
    <Screen refresh={reload}>
      <Choice<Filter> label={t('Филтер', 'Filter')} value={f} onChange={setF} options={[['all', t('Сите', 'All')], ['unread', t('Непрочитани', 'Unread')], ['location', t('Локација', 'Location')], ['device', t('Уред', 'Device')], ['pulse', t('Пулс', 'Pulse')]]} />
      {l.unread > 0 && <Btn small kind="ghost" icon="check" busy={a.busy} label={t('Означи сè како прочитано', 'Mark all as read')} onPress={() => change(() => api('/notifications/read', 'POST', {}))} />}
      {a.error && <Note tone="error">{a.error}</Note>}
      {error ? <ErrorState error={error} retry={() => void reload()} /> : !data ? <Loading /> : !data.items.length ? (
        <Card><Empty icon="bell" title={t('Нема известувања', 'No notifications')}>{t('Пристигнувања, предупредувања и состојби на уредот ќе се појават тука.', 'Arrivals, warnings and device status will appear here.')}</Empty></Card>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 4 }}>{data.items.map((n, i) => (
          <View key={n.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <NotifRow n={n} onPress={n.readAt ? undefined : () => change(() => api('/notifications/read', 'POST', { ids: [n.id] }))} action={<IconBtn icon="trash-2" color={C.muted} label={t('Избриши', 'Delete')} onPress={() => change(() => api(`/notifications/${n.id}`, 'DELETE'))} />} />
          </View>))}
        </Card>)}
    </Screen>);
}
