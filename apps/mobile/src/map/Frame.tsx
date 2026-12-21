import { useImperativeHandle, useRef, type Ref } from 'react';
import { WebView } from 'react-native-webview';

export interface FrameHandle { send: (m: object) => void }
export interface FrameProps { ref?: Ref<FrameHandle>; html: string; onMessage: (json: string) => void; title: string }

export function Frame({ ref, html, onMessage, title }: FrameProps) {
  const view = useRef<WebView<object>>(null);
  useImperativeHandle(ref, () => ({
    send: (m) => view.current?.injectJavaScript(`window.receive&&window.receive(${JSON.stringify(m).replace(/\u2028|\u2029/g, '')});true;`),
  }), []);
  return (
    <WebView<object>
      ref={view} source={{ html, baseUrl: 'https://localhost/' }} originWhitelist={['*']} onMessage={(e) => onMessage(e.nativeEvent.data)} accessibilityLabel={title}
      style={{ flex: 1, backgroundColor: '#e6eef7' }} scrollEnabled={false} bounces={false} overScrollMode="never" setSupportMultipleWindows={false}
      // Only the map page itself may load in this view. Attribution links must not replace it.
      onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith('https://localhost') || r.url.startsWith('data:')}
    />
  );
}
