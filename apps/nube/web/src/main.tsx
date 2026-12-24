import { createRoot } from 'react-dom/client';
import '@fontsource/press-start-2p/latin.css';
import '@fontsource/vt323/latin.css';
import '../../../web/src/estilos.css';
import './nube.css';
import { App } from './App';
import { prepararApp } from './Celular';

prepararApp();

createRoot(document.getElementById('root')!).render(<App />);
