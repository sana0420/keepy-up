export const STATES = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    GAMEOVER: 'GAMEOVER'
};

export const gameState = {
    current: STATES.MENU,
    score: 0,
    highScore: parseInt(localStorage.getItem('keepy_up_highscore') || '0'),
};
