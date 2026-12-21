import * as THREE from 'three';
import { VIEWS, createShoe, lightScene, type ViewName } from '../../apps/web/src/components/shoe/model';

(window as any).shot = (name: ViewName | 'pair', w: number, h: number) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h); renderer.setPixelRatio(1);
  const scene = new THREE.Scene(); lightScene(scene, renderer);
  const a = createShoe(); scene.add(a.group);
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 50);
  let v: { pos: number[]; target: number[] };
  if (name === 'pair') {
    a.group.rotation.y = 0.18; a.group.position.set(0.15, 0, 0.75);
    const b = createShoe(); b.group.scale.z = -1; b.group.rotation.y = -0.28; b.group.position.set(-0.25, 0, -0.75); scene.add(b.group);
    v = { pos: [2.9, 2.3, 6.0], target: [0, 0.6, 0] };
  } else { v = VIEWS[name]; a.charger.visible = name === 'charging'; }
  if (name !== 'sole' && name !== 'top') {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.22, color: '#04122b' }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.04; floor.receiveShadow = true; scene.add(floor);
  }
  cam.position.set(...(v.pos as [number, number, number])); cam.lookAt(...(v.target as [number, number, number]));
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png'); renderer.dispose(); renderer.forceContextLoss();
  return url;
};
