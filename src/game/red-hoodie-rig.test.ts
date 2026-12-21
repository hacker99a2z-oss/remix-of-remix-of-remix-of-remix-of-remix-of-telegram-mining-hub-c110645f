import { describe, expect, it } from 'vitest';
import { Bone, BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial, SkinnedMesh, Vector3 } from 'three';
import { createRedHoodieRig } from './red-hoodie-rig';

describe('player finger rig', () => {
  it('curls real finger vertices relative to each palm and restores them when standing', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([
      0, 0, 0, 0, 4.4, 0,
      1.83, 2.63, .07, -1.83, 2.63, .07,
      0, 2.63, -.07,
    ], 3));
    const source = new Group();
    const material = new MeshBasicMaterial();
    source.add(new Mesh(geometry, material));
    const rig = createRedHoodieRig(source, 4.4);
    const mesh = rig.group.children.find(child => child instanceof SkinnedMesh);
    if (!(mesh instanceof SkinnedMesh)) throw new Error('Missing skinned player');
    const relativeFinger = (vertex: number, side: string) => {
      const hand = rig.group.getObjectByName(`Boy${side}Hand`);
      if (!(hand instanceof Bone)) throw new Error('Missing hand bone');
      const point = new Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), vertex);
      mesh.applyBoneTransform(vertex, point);
      return point.applyMatrix4(mesh.matrixWorld).applyMatrix4(new Matrix4().copy(hand.matrixWorld).invert());
    };
    rig.pose(0, 0, 0);
    const open = [relativeFinger(2, 'Left'), relativeFinger(3, 'Right')];
    rig.pose(0, 1, 0);
    for (const [i, side] of ['Left', 'Right'].entries()) {
      const initial = open[i];
      if (!initial) throw new Error('Missing open finger');
      const curled = relativeFinger(i + 2, side);
      expect(Math.abs(curled.x)).toBeLessThan(Math.abs(initial.x) - .05);
      expect(curled.y).toBeLessThan(initial.y - .05);
    }
    rig.pose(0, 0, 0);
    expect(relativeFinger(2, 'Left').distanceTo(open[0] ?? new Vector3())).toBeLessThan(.00001);
    expect(geometry.getAttribute('position').getX(2)).toBeCloseTo(1.83);
    rig.dispose();
    geometry.dispose();
    material.dispose();
  });
});