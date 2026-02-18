import RAPIER from '@dimforge/rapier3d-compat';

export async function initPhysics() {
    await RAPIER.init();
}

export function createPhysicsWorld() {
    const gravity = { x: 0.0, y: -9.81, z: 0.0 };
    return new RAPIER.World(gravity);
}

export function createBallBody(world, radius, position) {
    const rigidBodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z);
    const rigidBody = world.createRigidBody(rigidBodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.ball(radius)
        .setRestitution(0.9); // Higher bounciness
    world.createCollider(colliderDesc, rigidBody);

    // Lock movement to XY plane (Prevent Z-axis drift)
    rigidBody.setEnabledTranslations(true, true, false, true);

    return rigidBody;
}

export function createFloorBody(world, width, height) {
    // Plane geometry in Three.js is typically XZ plane if rotated, but Rapier cuboids are axis-aligned.
    // Three.js plane: defaults to XY plane, but we rotated it -Math.PI/2 to be XZ.
    // So the floor is flat on Y=0.
    // A cuboid needs half-extents. 
    // Let's use a thin cuboid for the floor to avoid tunneling issues with thin planes if we can,
    // or just a fixed body with a cuboid collider.

    const rigidBodyDesc = RAPIER.RigidBodyDesc.fixed();
    const rigidBody = world.createRigidBody(rigidBodyDesc);

    // Create a large flat box for the floor
    const halfWidth = width / 2;
    const halfDepth = height / 2;
    const halfHeight = 0.1; // Thin floor

    const colliderDesc = RAPIER.ColliderDesc.cuboid(halfWidth, halfHeight, halfDepth)
        .setTranslation(0, -5 - halfHeight, 0) // Shift down so top is at y=-5
        .setRestitution(0.9); // High bounciness for the floor

    world.createCollider(colliderDesc, rigidBody);

    return rigidBody;
}

export function setGravity(world, gravity) {
    if (world) {
        world.gravity = gravity;
    }
}

export function setDamping(body, linear, angular) {
    if (body) {
        body.setLinearDamping(linear);
        body.setAngularDamping(angular);
    }
}

export function applyImpulse(body, impulse) {
    if (body) {
        body.applyImpulse(impulse, true);
    }
}
