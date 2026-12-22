// file: engine/ai/SceneAutoBuilder.js
// Monta automaticamente nós 3D/2D, materiais e física na cena a partir do JSON da IA.

import { Node } from '../scene/Node.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { Material } from '../render/MaterialLib.js';
import { Rigidbody } from '../physics/Rigidbody.js';
import { Collider } from '../physics/Collider.js';

export class SceneAutoBuilder {
  build(scene, data) {
    if (!scene || !data) return { created: 0 };
    const sceneSpec = data.scene || data;
    const nodes = sceneSpec.nodes || [];
    let created = 0;

    if (sceneSpec.name) scene.name = sceneSpec.name;

    for (const spec of nodes) {
      const n = new Node(spec.type || 'Mesh', spec.name || spec.id || `AI_Node_${created + 1}`);
      const t = spec.transform || {};
      const pos = t.pos || spec.pos || [0, 1, 0];
      const rot = t.rot || spec.rot || [0, 0, 0];
      const scale = t.scale || spec.scale || [1, 1, 1];
      n.setPosition(pos[0] ?? 0, pos[1] ?? 1, pos[2] ?? 0);
      n.setRotation(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0);
      n.setScale(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1);
      if (spec.tag) n.setTag(spec.tag);

      const geomKind = spec.geometry || spec.components?.find((c) => c.type === 'Mesh')?.geometry || 'box';
      if (typeof PrimitiveFactory[geomKind] === 'function') {
        n.mesh = PrimitiveFactory[geomKind]();
      } else {
        n.mesh = PrimitiveFactory.box(1, 1, 1);
      }

      const matSpec = spec.material || {};
      n.material = Material.standard({
        color: matSpec.color || '#4f8cff',
        emissive: matSpec.emissive || '#000000',
        roughness: matSpec.roughness ?? 0.4,
        metallic: matSpec.metallic ?? 0.25,
        gridPattern: Boolean(matSpec.gridPattern)
      });

      for (const comp of spec.components || []) {
        if (comp.type === 'Rigidbody') {
          const rb = Rigidbody.create(comp.mass ?? 1);
          rb.setDynamic(comp.dynamic ?? true);
          n.addComponent(rb);
        } else if (comp.type === 'Collider') {
          const col = comp.shape === 'sphere' ? Collider.sphere(comp.radius ?? 0.5) : Collider.box(comp.size || [1, 1, 1]);
          n.addComponent(col);
        }
      }

      if (Array.isArray(spec.scripts)) {
        n.scripts = spec.scripts.map((s) => ({ name: s.name || 'script', code: s.code || '' }));
      }
      scene.add(n);
      created++;
    }
    return { created };
  }
}

export default SceneAutoBuilder;
