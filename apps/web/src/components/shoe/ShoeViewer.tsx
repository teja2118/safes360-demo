'use client';
import { useEffect, useRef, useState } from 'react';
import { Rotate3d } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { ViewName } from './model';

/** Drag to rotate, or jump to a view. Falls back to rendered stills when WebGL is not available. */
export function ShoeViewer({ view, className = '' }: { view: ViewName; className?: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const go = useRef<((v: ViewName) => void) | null>(null);
  const latest = useRef(view);
  latest.current = view;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dispose = () => {};
    let alive = true;
    void (async () => {
      const [THREE, { OrbitControls }, m] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('./model')]);
      if (!alive || !box.current) return;
      const el = box.current;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      el.append(renderer.domElement);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y';
      const scene = new THREE.Scene();
      m.lightScene(scene, renderer);
      const shoe = m.createShoe();
      const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ opacity: 0.2, color: '#04122b' }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -0.04; floor.receiveShadow = true;
      scene.add(shoe.group, floor);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
      const orbit = new OrbitControls(cam, renderer.domElement);
      Object.assign(orbit, { enablePan: false, enableZoom: false, enableDamping: true, dampingFactor: 0.08 });
      let raf = 0, anim: ((now: number) => boolean) | null = null, visible = true;
      const draw = () => { floor.visible = cam.position.y > 0; renderer.render(scene, cam); };
      const loop = (now: number) => {
        raf = 0;
        if (anim && !anim(now)) anim = null;
        const moving = orbit.update();
        draw();
        if (visible && (anim || moving)) kick();
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
      orbit.addEventListener('change', kick);
      orbit.addEventListener('start', () => { anim = null; });
      const fit = () => (cam.aspect < 1.25 ? 1.25 / cam.aspect : 1);
      const jump = (v: ViewName, instant = false) => {
        const target = new THREE.Vector3(...m.VIEWS[v].target);
        const pos = new THREE.Vector3(...m.VIEWS[v].pos).sub(target).multiplyScalar(fit()).add(target);
        shoe.charger.visible = v === 'charging';
        const p0 = cam.position.clone().sub(orbit.target), t0 = orbit.target.clone(), p1 = pos.sub(target), s0 = performance.now();
        const a0 = new THREE.Spherical().setFromVector3(p0), a1 = new THREE.Spherical().setFromVector3(p1);
        if (a1.theta - a0.theta > Math.PI) a1.theta -= 2 * Math.PI;
        if (a0.theta - a1.theta > Math.PI) a1.theta += 2 * Math.PI;
        const still = instant || matchMedia('(prefers-reduced-motion: reduce)').matches;
        anim = (now) => {
          const x = still ? 1 : Math.min(1, (now - s0) / 900), k = 1 - (1 - x) ** 3;
          const mix = (f: number, g: number) => f + (g - f) * k;
          orbit.target.lerpVectors(t0, target, k);
          cam.position.setFromSpherical(new THREE.Spherical(mix(a0.radius, a1.radius), mix(a0.phi, a1.phi), mix(a0.theta, a1.theta))).add(orbit.target);
          return x < 1;
        };
        kick();
      };
      const size = new ResizeObserver(() => { renderer.setSize(el.clientWidth, el.clientHeight, false); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); kick(); });
      size.observe(el);
      cam.aspect = el.clientWidth / el.clientHeight;
      cam.position.set(...m.VIEWS[latest.current].pos);
      jump(latest.current, true);
      const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
      seen.observe(el);
      go.current = jump;
      setReady(true);
      dispose = () => { cancelAnimationFrame(raf); size.disconnect(); seen.disconnect(); orbit.dispose(); renderer.dispose(); renderer.domElement.remove(); go.current = null; };
    })().catch((e) => console.error('3D view unavailable', e));
    return () => { alive = false; dispose(); };
  }, []);
  useEffect(() => { go.current?.(view); }, [view]);

  return (
    <div ref={box} className={`relative overflow-hidden ${ready ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`} role="img" aria-label={t('SafeS 360° чевел, концепт приказ', 'SafeS 360° shoe, concept view')}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {!ready && <img src={`/shoe/${view}.webp`} alt="" className="absolute inset-0 size-full object-contain" />}
      {ready && <span className="pointer-events-none absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-full bg-white/85 px-3.5 py-2 text-sm font-medium text-muted"><Rotate3d size={17} />{t('Повлечете за ротација', 'Drag to rotate')}</span>}
    </div>
  );
}
