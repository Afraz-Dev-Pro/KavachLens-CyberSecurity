import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installPrivacyGuard } from './engine/privacyGuard';
import './index.css';

installPrivacyGuard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
