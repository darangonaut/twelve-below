/** Three.js bez WebGL 2 spadne a s ním celá stránka, preto sa to zisťuje skôr, než sa hra spustí. */
export function canDraw() {
  const gl = document.createElement('canvas').getContext('webgl2');
  // Prehliadač drží len obmedzený počet kontextov.
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}
