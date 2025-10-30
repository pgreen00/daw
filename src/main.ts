import './style.css'
import { SynthesizerUI } from './ui';

const app = document.querySelector<HTMLDivElement>('#app');
  if (app) {
    new SynthesizerUI(app);
  }