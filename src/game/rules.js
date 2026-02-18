/**
 * Returns true if the ball is outside playable bounds and should be
 * considered an immediate game-over (e.g. flew too far horizontally or above).
 */
export function isOutOfBounds(ballPosition) {
    const boundX = 9;
    const boundTopY = 40;

    if (Math.abs(ballPosition.x) > boundX || ballPosition.y > boundTopY) {
        console.log("Out of bounds game over!");
        return true;
    }

    return false;
}

/**
 * Returns true when the ball has contacted the ground enough to start
 * the falling-out visual sequence (but not an immediate overlay). The
 * gameplay loop will let the ball fall off-screen and only then show Game Over.
 */
export function shouldStartFalling(ballPosition, groundY) {
    // Ground contact threshold: ball center near floor top. Use conservative
    // offset so the ball still appears to visually cross the plane before
    // we begin the fall-out sequence.
    const groundContactThreshold = groundY + 0.5;

    if (ballPosition.y <= groundContactThreshold) {
        console.log("Ground contact detected (start falling-out)");
        return true;
    }

    return false;
}

export function resetRules() {
    // No persistent timers to reset anymore, but keep this
    // function for API compatibility and future rule tweaks.
}
