import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Los estilos globales van primero para que los de cada componente puedan sobrescribirlos
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/motion.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
