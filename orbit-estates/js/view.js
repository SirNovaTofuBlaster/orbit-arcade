// How the game in progress is drawn. The 3D version (../../orbit-estates-3d) swaps these
// functions before main.js starts, so both versions share the same rules, rooms and screens.
import * as UI from './ui.js';

export const view = {
  game: (app) => UI.game(app.state, app.me, app.role === 'host', app.code, app.ui),
  other: (q) => ({ href: `../orbit-estates-3d/${q.size ? `?${q}` : ''}`, text: 'Play it in 3D' }),
  after: () => {},   // runs after every redraw
  refresh: () => {}, // set by main.js: redraws the page
};
