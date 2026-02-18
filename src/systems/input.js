import * as THREE from 'three';

/**
 * Handles mouse and touch input for the "Kick" mechanic.
 * Supports direct raycasting and "near-miss" kicks within a 2.5 unit radius.
 */
export function createInputHandler(camera, element, ballMesh, callback) {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function handleInput(event) {
        event.preventDefault(); // Prevent scrolling on touch

        let clientX, clientY;
        if (event.changedTouches && event.changedTouches.length > 0) {
            clientX = event.changedTouches[0].clientX;
            clientY = event.changedTouches[0].clientY;
        } else {
            clientX = event.clientX;
            clientY = event.clientY;
        }

        const rect = element.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);

        // 1. Check direct intersection with ball
        const intersects = raycaster.intersectObject(ballMesh, true);
        if (intersects.length > 0) {
            console.log('Input: direct intersect', intersects.length);
            callback();
            return;
        }

        // 2. "Near-miss" check: Detect if the ray passes within a certain distance of the ball center
        const ballPosition = new THREE.Vector3();
        ballMesh.getWorldPosition(ballPosition);

        const ray = raycaster.ray;
        const distanceToRay = ray.distanceToPoint(ballPosition);

        // Threshold for "near" kick (Ball radius is 1.0).
        // Increase slightly to make center taps more forgiving.
        const hitSlop = 3.2;

        if (distanceToRay < hitSlop) {
            console.log("Input: near-miss kick", distanceToRay.toFixed(2));
            callback();
            return;
        }

        // Screen-space fallback: project ball to screen pixels and check pointer proximity.
        // This is more robust for centered taps across different resolutions.
        const ballNDC = ballPosition.clone().project(camera);
        const ballScreenX = rect.left + (ballNDC.x * 0.5 + 0.5) * rect.width;
        const ballScreenY = rect.top + (-ballNDC.y * 0.5 + 0.5) * rect.height;
        const dx = clientX - ballScreenX;
        const dy = clientY - ballScreenY;
        const pixelDist = Math.hypot(dx, dy);
        const pixelThreshold = 120; // pixels
        if (pixelDist < pixelThreshold) {
            console.log('Input: screen-fallback pixel hit', pixelDist.toFixed(1));
            callback();
            return;
        }

        // Diagnostic: log when a pointer event doesn't hit the ball
        console.log('Input: miss', pointer.x.toFixed(2), pointer.y.toFixed(2), 'distToRay=', distanceToRay.toFixed(2), 'pixelDist=', pixelDist.toFixed(1));
    }

    element.addEventListener('pointerdown', handleInput);

    // Return cleanup function
    return () => {
        element.removeEventListener('pointerdown', handleInput);
    };
}
