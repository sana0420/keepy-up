import { STATES } from '../game/state.js';
import { onResize } from '../core/renderer.js';

let elements = {};

export function initUI(onRestart) {
    elements = {
        menu: document.getElementById('ui-menu'),
        blur: document.getElementById('ui-blur'),
        hud: document.getElementById('ui-hud'),
        gameOver: document.getElementById('ui-gameover'),
        score: document.querySelector('#ui-hud .score-display'),
        finalScore: document.getElementById('current-score'),
        highScore: document.getElementById('high-score')
    };

    // Restart by clicking anywhere on the Game Over overlay
    if (elements.gameOver) {
        elements.gameOver.addEventListener('pointerdown', (e) => {
            // Only trigger when visible (not when hidden)
            if (elements.gameOver.classList.contains('hidden')) return;
            e.stopPropagation();
            onRestart();
        });
    }

    return elements;
}

export function updateUIScore(score) {
    if (elements.score) elements.score.textContent = score;
}

export function showGameStateUI(state, score, highScore) {
    // Hide all first
    if (elements.menu) elements.menu.classList.add('hidden');
    if (elements.blur) elements.blur.classList.add('hidden');
    if (elements.hud) elements.hud.classList.add('hidden');
    if (elements.gameOver) elements.gameOver.classList.add('hidden');

    switch (state) {
        case STATES.MENU:
            if (elements.menu) elements.menu.classList.remove('hidden');
            if (elements.blur) elements.blur.classList.remove('hidden');
            break;
        case STATES.PLAYING:
            if (elements.hud) elements.hud.classList.remove('hidden');
            if (elements.score) elements.score.textContent = score;
            break;
        case STATES.GAMEOVER:
            if (elements.gameOver) elements.gameOver.classList.remove('hidden');
            if (elements.finalScore) elements.finalScore.textContent = score;
            if (elements.highScore) elements.highScore.textContent = highScore;
            break;
    }

}

/**
 * Ensures the background texture covers the screen correctly without stretching.
 */
export function fixBackground(renderer, bgTexture) {
    if (!bgTexture || !bgTexture.image) return;

    const canvas = renderer.domElement;
    const screenAspect = canvas.width / canvas.height;
    const imageAspect = bgTexture.image.width / bgTexture.image.height;

    const ratio = screenAspect / imageAspect;

    bgTexture.center.set(0.5, 0.5);

    if (ratio > 1) {
        bgTexture.repeat.set(1, imageAspect / screenAspect);
        bgTexture.offset.set(0, (1 - bgTexture.repeat.y) / 2);
    } else {
        bgTexture.repeat.set(screenAspect / imageAspect, 1);
        bgTexture.offset.set((1 - bgTexture.repeat.x) / 2, 0);
    }
}

/**
 * Global resize handler that updates camera, renderer, and background.
 */
export function handleUIResize(camera, renderer, bgTexture) {
    onResize(camera, renderer);
    fixBackground(renderer, bgTexture);
}
