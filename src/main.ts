import Phaser from 'phaser';
import './style.css';
import { Adventure } from './scene';
import { setupCamera } from './vision';
import { controls } from './events';

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#a5e5ee',
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1200 }, debug: false } },
  input: { gamepad: true },
  scene: Adventure,
  scale: { mode: Phaser.Scale.RESIZE },
});

document.querySelector('#restart')!.addEventListener('click', () => controls.dispatchEvent(new Event('restart')));
const panel = document.querySelector<HTMLElement>('#camera-panel')!;
const panelToggle = document.querySelector<HTMLButtonElement>('#panel-toggle')!;
function showCameraPanel(visible: boolean) {
  panel.hidden = !visible;
  panelToggle.setAttribute('aria-expanded', String(visible));
  if (!visible) panelToggle.focus({ preventScroll: true });
}
panelToggle.addEventListener('click', () => showCameraPanel(panel.hidden));
document.querySelector('#panel-close')!.addEventListener('click', () => showCameraPanel(false));
document.querySelector('#fullscreen')!.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    document.querySelector('#last-action')!.textContent = 'Plein écran indisponible : utilisez le bouton vert de la fenêtre.';
  }
});
setupCamera();
