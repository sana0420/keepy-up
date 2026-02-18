import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import footballPath from '../assets/Football.fbx?url';
import stadiumPath from '../assets/Backdrop/185572997/Stadium-2048.jpg';
import ballDiffPath from '../assets/ball_diff.jpg';
import ballNormPath from '../assets/ball_norm.png';
import ballSpecPath from '../assets/ball_spec.png';

export function createScene() {
    return new Promise((resolve, reject) => {
        const scene = new THREE.Scene();

        // Three-Point Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        // Key Light
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
        keyLight.position.set(5, 10, 5);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.left = -10;
        keyLight.shadow.camera.right = 10;
        keyLight.shadow.camera.top = 10;
        keyLight.shadow.camera.bottom = -10;
        keyLight.shadow.bias = -0.0005;
        scene.add(keyLight);

        // Fill Light
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
        fillLight.position.set(-5, 5, 2);
        scene.add(fillLight);

        // Rim Light
        const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
        rimLight.position.set(0, 5, -10);
        scene.add(rimLight);

        // Ground (Transparent catcher for shadows)
        const planeGeometry = new THREE.PlaneGeometry(100, 100);
        const planeMaterial = new THREE.ShadowMaterial({ opacity: 0.3 });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = -4.5; // Match game over floor level
        plane.receiveShadow = true;
        scene.add(plane);



        // Load Assets
        const fbxLoader = new FBXLoader();
        const textureLoader = new THREE.TextureLoader();

        const loadModel = new Promise((res, rej) => {
            fbxLoader.load(footballPath, res, undefined, rej);
        });

        const loadStadiumTexture = new Promise((res, rej) => {
            textureLoader.load(stadiumPath, res, undefined, rej);
        });

        const loadBallTexture = new Promise((res, rej) => {
            textureLoader.load(ballDiffPath, res, undefined, rej);
        });

        const loadBallNormalMap = new Promise((res, rej) => {
            textureLoader.load(ballNormPath, res, undefined, rej);
        });

        const loadBallSpecularMap = new Promise((res, rej) => {
            textureLoader.load(ballSpecPath, res, undefined, rej);
        });

        Promise.all([loadModel, loadStadiumTexture, loadBallTexture, loadBallNormalMap, loadBallSpecularMap]).then(([object, stadiumTexture, ballTexture, ballNormalMap, ballSpecularMap]) => {
            // Setup Ball
            // Normalize scale to radius 1 (Diameter 2)
            const box = new THREE.Box3().setFromObject(object);
            const size = new THREE.Vector3();
            box.getSize(size);

            if (size.length() > 0) {
                const maxDim = Math.max(size.x, size.y, size.z);
                const scaleFactor = 2 / maxDim;
                object.scale.set(scaleFactor, scaleFactor, scaleFactor);
            }

            object.position.set(0, 5, 0);

            object.traverse((child) => {
                if (child.isMesh) {
                    // Do not cast a shadow so the ball has no ground shadow
                    child.castShadow = false;
                    child.receiveShadow = false;

                    // Configure textures for crisp, high-contrast detail
                    ballTexture.colorSpace = THREE.SRGBColorSpace;
                    ballTexture.flipY = false; // FBX models often need this
                    ballTexture.anisotropy = 16;

                    // Normal/specular maps should stay in linear space
                    ballNormalMap.flipY = false;
                    ballSpecularMap.flipY = false;

                    // Stronger normal influence so panels and seams pop more
                    const material = new THREE.MeshStandardMaterial({
                        map: ballTexture,
                        normalMap: ballNormalMap,
                        metalness: 0.0,
                        roughness: 0.32, // slightly shinier to reveal highlights
                        envMapIntensity: 0.9, // a bit lower so texture contrast reads better
                        color: 0xffffff,
                    });

                    // Increase normal strength without changing the texture itself
                    material.normalScale.set(1.5, 1.5);

                    child.material = material;
                    child.material.needsUpdate = true;

                    console.log('Ball material refined for clearer texture and stronger panel detail');
                }
            });

            scene.add(object);

            // 2D Background is set via CSS in style.css
            scene.background = null;

            // Setup Environment (Equirectangular for reflections)
            stadiumTexture.mapping = THREE.EquirectangularReflectionMapping;
            stadiumTexture.colorSpace = THREE.SRGBColorSpace;
            scene.environment = stadiumTexture;

            resolve({ scene, ball: object, plane, bgTexture: null });
        }).catch((err) => {
            console.error('Error loading assets:', err);
            reject(err);
        });
    });
}
