import { gameState } from './state.js';

export function updateScore(points) {
    gameState.score += points;
    if (gameState.score > gameState.highScore) {
        gameState.highScore = gameState.score;
        localStorage.setItem('keepy_up_highscore', gameState.highScore.toString());
    }
    return gameState.score;
}

export function resetScore() {
    gameState.score = 0;
}
