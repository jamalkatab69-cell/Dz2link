import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import './styles.css';
import { Game } from './core/game';

const game = new Game();
game.start();

// للتجريب من وحدة التحكم أثناء التطوير: __game
(window as unknown as { __game: Game }).__game = game;
