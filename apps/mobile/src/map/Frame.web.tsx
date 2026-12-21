import { useEffect, useImperativeHandle, useRef } from 'react';
import type { FrameProps } from './Frame';

/** Browser preview: the same map page in an iframe. */
export function Frame({ ref, html, onMessage, title }: FrameProps) {
  const el = useRef<HTMLIFrameElement>(null);
  const cb = useRef(onMessage);
  useEffect(() => { cb.current = onMessage; }, [onMessage]);
  useImperativeHandle(ref, () => ({ send: (m) => el.current?.contentWindow?.postMessage(JSON.stringify(m), window.origin) }), []);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === el.current?.contentWindow && typeof e.data === 'string') cb.current(e.data); };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);
  return <iframe ref={el} srcDoc={html} title={title} style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
}
