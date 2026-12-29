import { expect, it } from "vitest";
import { Bone, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, SkinnedMesh } from "three";
import { mendTies } from "./mendTies";

const body = (ties: number[]) => {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1.1, 0, 0]), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array([1, 0, 0, 0, 2, 3, 0, 0, 0, 0, 0, 0]), 4));
  g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(ties), 4));
  const root = new Group();
  root.add(new SkinnedMesh(g, new MeshBasicMaterial()), new Bone());
  return { root, g };
};

it("ties a loose point to the bones of its nearest neighbour", () => {
  const { root, g } = body([1, 0, 0, 0, 0.75, 0.25, 0, 0, NaN, NaN, NaN, NaN]);
  mendTies(root);
  expect([...g.getAttribute("skinWeight").array].slice(8)).toEqual([0.75, 0.25, 0, 0]);
  expect([...g.getAttribute("skinIndex").array].slice(8)).toEqual([2, 3, 0, 0]);
});

it("leaves a whole one as it is", () => {
  const { root, g } = body([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), before = [...g.getAttribute("skinIndex").array];
  mendTies(root);
  expect([...g.getAttribute("skinIndex").array]).toEqual(before);
  expect((g.getAttribute("skinWeight") as BufferAttribute).version).toBe(0);
});
