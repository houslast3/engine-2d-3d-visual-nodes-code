// file: engine/ui/components/ViewCube.js
// Cubo 3D interativo de perspectiva (ViewCube estilo Blender/Unity)
// Permite clicar nas faces para rotacionar a câmera 3D para Frente, Trás, Esq, Dir, Topo, Base ou Iso.

export function createViewCube(onSnapView = () => {}) {
  const wrap = document.createElement('div');
  wrap.className = 'viewcube-wrap';
  wrap.title = 'Clique em uma face para mudar a perspectiva 3D';

  const scene = document.createElement('div');
  scene.className = 'viewcube-scene';
  const cube = document.createElement('div');
  cube.className = 'viewcube';

  const faces = [
    ['front',  'FRENTE', 0, 0],
    ['back',   'TRÁS',   0, Math.PI],
    ['right',  'DIR',    0, Math.PI / 2],
    ['left',   'ESQ',    0, -Math.PI / 2],
    ['top',    'TOPO',   1.38, 0],
    ['bottom', 'BASE',  -1.25, 0]
  ];
  faces.forEach(([cls, label, pitch, yaw]) => {
    const f = document.createElement('button');
    f.type = 'button';
    f.className = `vc-face vc-${cls}`;
    f.textContent = label;
    f.addEventListener('click', (e) => {
      e.stopPropagation();
      onSnapView(pitch, yaw, label);
      cube.style.transform = `rotateX(${-pitch * 57.3}deg) rotateY(${-yaw * 57.3}deg)`;
    });
    cube.appendChild(f);
  });

  const isoBtn = document.createElement('button');
  isoBtn.type = 'button';
  isoBtn.className = 'vc-iso-btn';
  isoBtn.textContent = 'ISO';
  isoBtn.title = 'Vista Isométrica 3D';
  isoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onSnapView(0.45, 0.72, 'ISO');
    cube.style.transform = 'rotateX(-24deg) rotateY(-38deg)';
  });

  scene.appendChild(cube);
  wrap.append(scene, isoBtn);

  return {
    el: wrap,
    sync(pitch = 0.4, yaw = 0.5) {
      cube.style.transform = `rotateX(${-pitch * 57.3}deg) rotateY(${-yaw * 57.3}deg)`;
    }
  };
}

export default createViewCube;
