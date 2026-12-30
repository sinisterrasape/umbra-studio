// La interfaz de Umbra sin modificar (apps/web) y encima la oficina.
import { createRoot } from 'react-dom/client';
import '../../web/src/tema';
import '../../web/src/interruptores';
import { App } from '../../web/src/App';
import '../../web/src/estilos.css';
import './oficina.css';

createRoot(document.getElementById('root')).render(<App />);
