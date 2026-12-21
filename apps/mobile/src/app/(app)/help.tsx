import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { FAQ } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Btn, C, Card, Field, Icon, Muted, Note, Screen, T, useAction } from '@/ui';

export default function Help() {
  const { t } = useI18n();
  const a = useAction();
  const [open, setOpen] = useState<number | null>(null);
  const [f, setF] = useState({ subject: '', message: '' });
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  const bad = { subject: f.subject.trim().length < 3 ? t('Внесете најмалку 3 знаци.', 'Enter at least 3 characters.') : null, message: f.message.trim().length < 10 ? t('Опишете го проблемот со најмалку 10 знаци.', 'Describe the problem in at least 10 characters.') : null };
  const send = () => { setTried(true); setSent(false); if (!bad.subject && !bad.message) void a.run(async () => { await api('/tickets', 'POST', { subject: f.subject.trim(), message: f.message.trim() }); setF({ subject: '', message: '' }); setTried(false); setSent(true); }); };
  return (
    <Screen>
      <Card title={t('Чести прашања', 'Common questions')} style={{ gap: 0 }}>{FAQ.map(([q, answer], i) => (
        <View key={q[0]} style={{ borderTopWidth: 1, borderTopColor: C.line, marginTop: i ? 0 : 10 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingVertical: 8 }}><T size={15} weight={600} style={{ flex: 1 }}>{t(...q)}</T><Icon name={open === i ? 'minus' : 'plus'} color={C.brand} /></Pressable>
          {open === i && <Muted size={15} style={{ paddingBottom: 14 }}>{t(...answer)}</Muted>}
        </View>))}
      </Card>
      <Card title={t('Пријави проблем', 'Report a problem')}>
        <Field label={t('Наслов', 'Subject')} value={f.subject} maxLength={120} onChangeText={(subject) => setF({ ...f, subject })} error={tried ? bad.subject : null} />
        <Field label={t('Опис', 'Description')} value={f.message} multiline maxLength={3000} onChangeText={(message) => setF({ ...f, message })} error={tried ? bad.message : null} />
        {a.error && <Note tone="error">{a.error}</Note>}{sent && <Note tone="ok">{t('Пријавата е испратена.', 'Your report has been sent.')}</Note>}
        <Btn busy={a.busy} label={t('Испрати пријава', 'Send report')} onPress={send} />
      </Card>
    </Screen>);
}
