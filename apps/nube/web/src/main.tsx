import { createRoot } from 'react-dom/client';
import '../../../web/src/tema';
import '../../../web/src/interruptores';
import '../../../web/src/estilos.css';
import './nube.css';
import { App } from './App';
import { prepararApp } from './Celular';

prepararApp();

createRoot(document.getElementById('root')!).render(<App />);
