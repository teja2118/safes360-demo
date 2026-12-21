'use client';
import { MapWorkspace } from '@/components/MapWorkspace';
import { WithChild } from '@/components/parts';
import { api } from '@/lib/api';
import { useLive } from '@/lib/live';

export default function MapPage() {
  const { sim, zones, overview } = useLive();
  return <WithChild>{(c) => overview && (
    <MapWorkspace key={c.id} sim={sim} childName={c.name} zones={zones} location={overview.location} device={overview.child.device} mode={overview.mode}
      className="h-[calc(100dvh-7.5rem)] min-h-[600px]" onSaveRoute={(name, path, isUsual) => api(`/children/${c.id}/routes`, 'POST', { name, path, isUsual })} />)}</WithChild>;
}
