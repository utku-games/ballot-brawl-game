/**
 * Reads a TSL node graph in tests: every node under a root, the attribute names it reads and the uniform values it holds.
 * The material port tests use it to check that a port reads the attributes, textures and uniforms its GLSL twin does,
 * without a GPU or a shader compile.
 * It only walks nodes three already built; it changes nothing.
 */
import type { Node } from 'three/webgpu';

/** Every node reachable from `root`, the root included. */
export function nodesUnder(root: Node): Node[] {
  const found: Node[] = [];
  root.traverse((node: Node) => {
    found.push(node);
  });
  return found;
}

/** The vertex attribute names the graph under `root` reads. */
export function attributesRead(root: Node): Set<string> {
  const names = new Set<string>();
  for (const node of nodesUnder(root)) {
    const name = (node as Node & { _attributeName?: unknown })._attributeName;
    if (typeof name === 'string') names.add(name);
  }
  return names;
}

/** The values held by uniform and texture nodes under `root` (numbers, colours, textures). */
export function valuesHeld(root: Node): unknown[] {
  return nodesUnder(root)
    .filter((node) => (node as Node & { isUniformNode?: boolean; isTextureNode?: boolean }).isUniformNode === true
      || (node as Node & { isTextureNode?: boolean }).isTextureNode === true)
    .map((node) => (node as Node & { value: unknown }).value);
}
