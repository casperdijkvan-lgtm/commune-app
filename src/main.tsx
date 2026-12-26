import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { followSystemTextSize } from './lib/textsize';
import { reloadOnNewVersion } from './lib/update';
import './index.css';

followSystemTextSize();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

reloadOnNewVersion();
