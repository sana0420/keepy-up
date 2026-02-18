import * as THREE from 'three';

export function createRenderer() {
  const container = document.getElementById('game-container');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

  const width = container.clientWidth;
  const height = container.clientHeight;

  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function onResize(camera, renderer) {
  const container = document.getElementById('game-container');
  const width = container.clientWidth;
  const height = container.clientHeight;
  const aspect = width / height;

  if (camera.isOrthographicCamera) {
    // Maintain the vertical view size and adjust horizontal
    const frustumHeight = 20; // Assuming we want fixed vertical coverage

    camera.left = -frustumHeight * aspect / 2;
    camera.right = frustumHeight * aspect / 2;
    camera.top = frustumHeight / 2;
    camera.bottom = -frustumHeight / 2;
  } else {
    camera.aspect = aspect;
  }

  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
