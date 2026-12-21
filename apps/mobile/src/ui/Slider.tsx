import { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { C } from './index';

/** Reports the value while dragging and commits it on release. Screen readers can step it. */
export function Slider({ value, max, min = 0, step = 1, label, text, onChange, onCommit }: { value: number; max: number; min?: number; step?: number; label: string; text: string; onChange: (v: number) => void; onCommit?: (v: number) => void }) {
  const [w, setW] = useState(1);
  const last = useRef(value);
  const origin = useRef(0);
  const clamp = (v: number) => Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step));
  const at = (pageX: number) => { last.current = clamp(min + ((pageX - origin.current - 12) / Math.max(1, w - 24)) * (max - min)); onChange(last.current); };
  const bump = (d: number) => { const v = clamp(value + d * Math.max(step, (max - min) / 20)); onChange(v); onCommit?.(v); };
  const pct = max > min ? (value - min) / (max - min) : 0;
  const start = (e: GestureResponderEvent) => { origin.current = e.nativeEvent.pageX - e.nativeEvent.locationX; at(e.nativeEvent.pageX); };
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => bump(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e) => setW(e.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={start} onResponderMove={(e) => at(e.nativeEvent.pageX)} onResponderRelease={() => onCommit?.(last.current)} style={{ height: 44, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: '#d3deec', marginHorizontal: 12 }}><View style={{ height: 6, borderRadius: 3, backgroundColor: C.brand, width: `${pct * 100}%` }} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: pct * (w - 24), width: 24, height: 24, borderRadius: 12, backgroundColor: C.brand, borderWidth: 3, borderColor: C.white, boxShadow: '0 1px 5px rgba(7,26,54,0.35)' }} />
    </View>);
}
