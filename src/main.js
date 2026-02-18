import './style.css'
import * as THREE from 'three';
import { createRenderer } from './core/renderer.js';
import { createScene } from './core/scene.js';
import { createCamera } from './core/camera.js';

import { initPhysics, createPhysicsWorld, createBallBody, createFloorBody, applyImpulse, setGravity, setDamping } from './systems/physics.js';
import { createInputHandler } from './systems/input.js';

import { STATES, gameState } from './game/state.js';
import { updateScore, resetScore } from './game/score.js';
import { isOutOfBounds, shouldStartFalling, resetRules } from './game/rules.js';
import { initUI, updateUIScore, showGameStateUI, fixBackground, handleUIResize } from './systems/ui.js';

async function init() {
    await initPhysics();

    // Core setup
    const renderer = createRenderer();
    const camera = createCamera();

    // For MENU, we want to look straight at the ball
    camera.position.set(0, 5, 19);
    camera.lookAt(0, 5, 0);

    const { scene, ball, plane, bgTexture } = await createScene();

    // Store the ball's base scale so we can apply a tiny "punch" on kicks
    const baseBallScale = ball.scale.clone();
    let ballScalePunch = 0; // 0 = no punch, 1 = full punch

    // Simple kick particle system (small burst around the ball on each kick)
    const kickBursts = [];

    function spawnKickBurst() {
        const origin = ball.position.clone();
        const numParticles = 20; // More particles for better visibility

        for (let i = 0; i < numParticles; i++) {
            const geom = new THREE.SphereGeometry(0.18, 8, 8); // Larger particles
            const mat = new THREE.MeshBasicMaterial({
                color: 0x000000, // black particle burst
                transparent: true,
                opacity: 1.0 // Start fully opaque
            });

            const particle = new THREE.Mesh(geom, mat);
            particle.position.copy(origin);
            scene.add(particle);

            // More spread out blast for better visibility
            const velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 2.5, // Wider horizontal spread
                1.8 + Math.random() * 1.2, // More upward velocity
                0
            );

            kickBursts.push({
                mesh: particle,
                velocity,
                life: 0.35 // Slightly longer lifetime
            });
        }
    }

    // Physics setup
    const world = createPhysicsWorld();

    // Create bodies
    // Initial position for MENU (eye-level)
    ball.position.set(0, 5, 0);
    const ballBody = createBallBody(world, 1, ball.position);
    setDamping(ballBody, 0.5, 0.5);

    // Plane is 20x20 from scene.js
    createFloorBody(world, 20, 20);

    // Initial state: Gravity off for Menu
    setGravity(world, { x: 0, y: 0, z: 0 });

    function startGame() {
        if (gameState.current !== STATES.PLAYING) {
            gameState.current = STATES.PLAYING;
            resetScore();
            resetRules();
            showGameStateUI(STATES.PLAYING, 0);

            // Move camera to gameplay position
            camera.position.set(0, 10, 20);
            camera.lookAt(0, 0, 0);

            // Reset gravity and difficulty tracking (slightly stronger)
                        currentGravityY = -40.0;
            lastGravityIncreaseScore = 0;
            kickStrengthMultiplier = 1.0; // Reset kick strength to 100%
            isFallingOut = false; // Reset falling out state

            // Reset ball physics to a safe starting position so we don't
            // immediately re-trigger ground contact when starting a new round.
            ballBody.setTranslation({ x: 0, y: 5, z: 0 }, true);
            ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
            ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
            ball.position.set(0, 5, 0);

            setGravity(world, { x: 0, y: currentGravityY, z: 0 });

            // Initial kick to start the game (capped so it stays in view)
            const g = Math.max(0.0001, Math.abs(currentGravityY));
            const maxApexY = 20; // slightly higher target maximum height in world units
            const currentY = ballBody.translation().y;
            const maxVy = Math.sqrt(2 * g * Math.max(0, maxApexY - currentY));
            const desiredVy = 20; // a bit stronger start without leaving view
            const vy = Math.min(desiredVy, maxVy);
            ballBody.setLinvel({ x: 0, y: vy, z: 0 }, true);

            // Visual feedback on initial kick
            spawnKickBurst();
            ballScalePunch = 1;
        }
    }

    function gameOver() {
        gameState.current = STATES.GAMEOVER;
        showGameStateUI(STATES.GAMEOVER, gameState.score, gameState.highScore);
    }

    let currentGravityY = -26.0;
    let kickCooldown = 0;
    const KICK_COOLDOWN_TIME = 0.55; // faster input cadence
    let isFallingOut = false; // Track if ball is falling out of screen
    let visualFalling = false;
    let visualFallY = 0;
    let visualFallX = 0;
    const VISUAL_FALL_SPEED = 80.0; // units per second for visual fall

    // Difficulty tuning: gravity increases every N points
    const GRAVITY_INCREASE_INTERVAL = 5; // Increase gravity every 5 points
    const GRAVITY_INCREMENT = -4.0; // Increase gravity by 4.0 each time
    const MAX_GRAVITY = -45.0; // Cap gravity at a maximum value
    let lastGravityIncreaseScore = 0; // Track last score that triggered gravity increase

    // Ball shrink tuning: shrink the visible ball every N points
    const BALL_SHRINK_INTERVAL = 10; // shrink every 10 points
    const BALL_SHRINK_FACTOR = 0.94; // multiply scale by this factor each interval
    const MIN_BALL_SCALE = 0.5; // don't shrink below 50% of original
    let lastBallShrinkScore = 0;

    // Kick strength scaling: decreases slightly over time
    let kickStrengthMultiplier = 1.0; // Starts at 100% strength
    const KICK_STRENGTH_DECREASE_RATE = 0.015; // Decrease by 1.5% per point
    const MIN_KICK_STRENGTH = 0.70; // Minimum 70% strength

    function updateDifficulty() {
        // Check if we've crossed a threshold for gravity increase
        const scoreThreshold = Math.floor(gameState.score / GRAVITY_INCREASE_INTERVAL);
        const lastThreshold = Math.floor(lastGravityIncreaseScore / GRAVITY_INCREASE_INTERVAL);

        if (scoreThreshold > lastThreshold) {
            // Increase gravity gradually
            currentGravityY = Math.max(MAX_GRAVITY, currentGravityY + GRAVITY_INCREMENT);
            setGravity(world, { x: 0, y: currentGravityY, z: 0 });
            lastGravityIncreaseScore = gameState.score;
            console.log(`Difficulty increased! Gravity: ${currentGravityY.toFixed(1)}`);
        }

        // Shrink the visible ball slightly every BALL_SHRINK_INTERVAL points
        const shrinkThreshold = Math.floor(gameState.score / BALL_SHRINK_INTERVAL);
        const lastShrinkThreshold = Math.floor(lastBallShrinkScore / BALL_SHRINK_INTERVAL);
        if (shrinkThreshold > lastShrinkThreshold) {
            // Apply shrink on the mesh only (visual), keep physics collider unchanged
            const currentScale = ball.scale.x; // uniform scale
            const targetScale = Math.max(MIN_BALL_SCALE * baseBallScale.x, currentScale * BALL_SHRINK_FACTOR);
            ball.scale.set(targetScale, targetScale, targetScale);
            lastBallShrinkScore = gameState.score;
            console.log(`Ball shrunk to ${targetScale.toFixed(2)}`);
        }
        // Gradually decrease kick strength over time based on score
        kickStrengthMultiplier = Math.max(MIN_KICK_STRENGTH, 1.0 - (gameState.score * KICK_STRENGTH_DECREASE_RATE));
    }

    function performKick() {
        if (kickCooldown > 0) return; // Respect cooldown only

        console.log("Kick triggered!");
        kickCooldown = KICK_COOLDOWN_TIME;

        // Update score
        updateScore(1);
        updateUIScore(gameState.score);
        console.log(`Score updated: ${gameState.score}`);

        // Check and update difficulty (gravity increases)
        updateDifficulty();

        // Randomized velocities for a more dynamic "pop"
        // but capped so the ball never jumps too high.
        const g = Math.max(0.0001, Math.abs(currentGravityY));
        const maxApexY = 20; // slightly higher target maximum height in world units
        const currentY = ballBody.translation().y;
        const maxVy = Math.sqrt(2 * g * Math.max(0, maxApexY - currentY));

        const desiredVy = 22.0 + Math.random() * 10.0; // Range: 22 to 32 (stronger)
        let upVelocity = Math.min(desiredVy, maxVy);
        const sideVelocity = 12.0 + Math.random() * 12.0;   // Range: 12 to 24

        // Apply kick strength multiplier (decreases over time)
        upVelocity *= kickStrengthMultiplier;
        const adjustedSideVelocity = sideVelocity * kickStrengthMultiplier;

        // Calculate horizontal velocity, ensuring it's never exactly zero
        // This prevents the ball from going straight up/down when centered
        let xVelocity = (Math.random() - 0.5) * adjustedSideVelocity;
        // Ensure minimum horizontal movement to avoid pure vertical motion
        const minHorizontalVelocity = 1.5 * kickStrengthMultiplier;
        if (Math.abs(xVelocity) < minHorizontalVelocity) {
            xVelocity = xVelocity < 0 ? -minHorizontalVelocity : minHorizontalVelocity;
        }

        ballBody.setLinvel({
            x: xVelocity,
            y: upVelocity,
            z: 0 // Keep it on the same depth plane
        }, true);

        // Spawn small particle burst on each kick
        spawnKickBurst();
        ballScalePunch = 1;
    }


    // UI Logic (Restart Callback)
    const onRestart = () => {
        // Reset ball physics to eye level
        ballBody.setTranslation({ x: 0, y: 5, z: 0 }, true);
        ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ballBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
        ball.position.set(0, 5, 0);

        // Reset score, rules, and difficulty
        resetScore();
        resetRules();
        lastGravityIncreaseScore = 0;
        kickStrengthMultiplier = 1.0; // Reset kick strength to 100%
        isFallingOut = false; // Reset falling out state

        // Reset camera to menu view, then immediately start a new round
        camera.position.set(0, 5, 15);
        camera.lookAt(0, 5, 0);

        gameState.current = STATES.MENU;
        showGameStateUI(STATES.MENU);
        setGravity(world, { x: 0, y: 0, z: 0 });

        // Start game right after reset so Restart feels instant
        startGame();
    };

    initUI(onRestart);

    // Adjust initial UI / layout once everything is ready
    // Stadium texture is already set as scene.background in scene.js
    handleUIResize(camera, renderer, bgTexture);

    // Keepy Upp input logic
    function onKick() {
        if (gameState.current === STATES.MENU || gameState.current === STATES.GAMEOVER) {
            // Start a new round and immediately perform a kick so the
            // first tap reliably starts the score count (handles center taps).
            startGame();
            // Small timeout to ensure physics and state have settled.
            setTimeout(() => {
                // Only perform kick if we are now playing and not in a falling state
                if (gameState.current === STATES.PLAYING && !isFallingOut) {
                    performKick();
                }
            }, 30);
        } else if (gameState.current === STATES.PLAYING) {
            performKick();
        }
    }

    // Setup Input
    const cleanupInput = createInputHandler(camera, renderer.domElement, ball, onKick);

    // Basic Loop
    let lastTime = performance.now();
    function animate() {
        requestAnimationFrame(animate);

        const currentTime = performance.now();
        const deltaTime = (currentTime - lastTime) / 1000;
        lastTime = currentTime;

        // Step Physics
        world.step();

        // Update Cooldowns
        if (kickCooldown > 0) {
            kickCooldown -= deltaTime;
        }

        // Sync visual ball with physics ball
        if (gameState.current === STATES.MENU) {
            // Constant spin in Menu (Y-axis only)
            ball.rotation.y += deltaTime * 0.5;
            // ball.rotation.x is removed to prevent tumbling
            // Ensure ball is at eye-level
            ball.position.set(0, 5, 0);
            ballBody.setTranslation({ x: 0, y: 5, z: 0 }, true);
            ballBody.setRotation(ball.quaternion, true);
        } else {
            const position = ballBody.translation();
            const rotation = ballBody.rotation();
            // Force Z to 0 to be absolutely sure
            ball.position.set(position.x, position.y, 0);
            ball.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
        }

        // Tiny scale punch animation on kick
        if (ballScalePunch > 0) {
            ballScalePunch = Math.max(ballScalePunch - deltaTime * 8, 0);
            const intensity = ballScalePunch; // 0 → 1
            const scaleFactor = 1 + 0.06 * intensity; // up to +6% scale
            ball.scale.set(
                baseBallScale.x * scaleFactor,
                baseBallScale.y * scaleFactor,
                baseBallScale.z * scaleFactor
            );
        } else {
            // Ensure we return exactly to base scale
            ball.scale.copy(baseBallScale);
        }

        // Update kick particles
        for (let i = kickBursts.length - 1; i >= 0; i--) {
            const p = kickBursts[i];
            p.life -= deltaTime;

            // Move particle
            p.mesh.position.addScaledVector(p.velocity, deltaTime * 6);
            p.velocity.multiplyScalar(0.9);

            // Fade and slightly scale out
            const t = Math.max(p.life / 0.35, 0);
            p.mesh.material.opacity = t;
            const s = 1 + (1 - t) * 0.5; // Slightly more scale for visibility
            p.mesh.scale.set(s, s, s);

            if (p.life <= 0) {
                scene.remove(p.mesh);
                p.mesh.geometry.dispose();
                p.mesh.material.dispose();
                kickBursts.splice(i, 1);
            }
        }

        // Check Rules
        if (gameState.current === STATES.PLAYING) {
            if (!isFallingOut) {
                // Immediate out-of-bounds should end the game right away
                if (isOutOfBounds(ball.position)) {
                    gameOver();
                }

                // If ball touches ground, immediately end the game and
                // start the visual falling-out sequence so the ball falls
                // out of the screen while the Game Over UI is shown.
                else if (shouldStartFalling(ball.position, -4.5)) {
                    isFallingOut = true;
                    // Start a visual falling sequence while moving the physics body
                    // out of the way to avoid bouncing. We animate the mesh downward
                    // independently so input/hits still align with what the player sees.
                    const currentVel = ballBody.linvel();
                    const pos = ballBody.translation();
                    const floorTop = -4.5;
                    const belowFloorY = floorTop - 2.5; // place body below floor to avoid bounce
                    // Move physics body away so it won't collide and bounce
                    ballBody.setTranslation({ x: pos.x, y: belowFloorY, z: pos.z }, true);
                    ballBody.setLinvel({ x: currentVel.x, y: -90, z: 0 }, true);

                    // Initialize visual fall state (keep mesh where it is and animate)
                    visualFalling = true;
                    visualFallY = pos.y;
                    visualFallX = pos.x;

                    console.log("Ball started falling out of screen (visual, no-bounce)");
                    // Immediately show Game Over
                    gameOver();
                }
            }
        }

        // If the ball is in the falling-out visual sequence, continue to
        // monitor it and stop the sequence once it's off-screen. This runs
        // even after `gameOver()` has been called so the ball can visibly
        // fall while the overlay is displayed.
        if (isFallingOut) {
            if (visualFalling) {
                // advance visual fall
                visualFallY -= VISUAL_FALL_SPEED * deltaTime;
                ball.position.set(visualFallX, visualFallY, 0);
                if (visualFallY < -15) {
                    visualFalling = false;
                    isFallingOut = false;
                    // zero physics body velocity to keep it settled below
                    ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
                }
            } else {
                const position = ballBody.translation();
                if (position.y < -15) {
                    // Ball has fallen off screen, end falling sequence
                    isFallingOut = false;
                    ballBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
                }
            }
        }

        // Camera stays static looking at the center
        camera.lookAt(0, 5, 0);

        renderer.render(scene, camera);
    }
    window.addEventListener('resize', () => handleUIResize(camera, renderer, bgTexture));

    animate();
}

init();
