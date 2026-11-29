// main.js — bootstrap for Silat Senja: Duel di Pasar Malam.
// Sizes the canvas, creates the game, starts the loop, and exposes a
// small debug handle so automated play-tests can drive the match.

import { createGame, W, H } from './game.js';

const canvas = document.getElementById('arena');
canvas.width = W;
canvas.height = H;

const { start, _debug } = createGame(canvas);
window.__silatSenja = _debug;
start();

// The page never loads anything over the network: every module is a file
// under game/, every sound is synthesised in audio.js.
