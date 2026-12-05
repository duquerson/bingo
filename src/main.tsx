import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Anton für Überschriften kommt mit der App, nicht von einem fremden Server (Issue #38, V2); nur die lateinischen
// Zeichen, Umlaute eingeschlossen. Die Schriftdatei steht unter „swap“: Bis sie da ist, gilt die Systemschrift (G1).
import '@fontsource/anton/latin-400.css';
import { App } from './App';
import { registerServiceWorker } from './registerServiceWorker';
import './index.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Element #root fehlt in index.html');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();
