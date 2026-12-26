import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/700.css';
import './ui/styles.css';
import { App } from './ui/App';
import { language } from './ui/lang';

document.documentElement.lang = language;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
