import { createRoot } from 'react-dom/client';
import './tema';
import './interruptores';
import { Acceso } from './Acceso';
import './estilos.css';

createRoot(document.getElementById('root')!).render(<Acceso />);
