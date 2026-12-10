import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import saferouteLogo from './assets/saferoute-logo.png';
import './styles.css';
import './refinements.css';

const favicon = document.querySelector('link[rel="icon"]') || document.createElement('link');
favicon.rel = 'icon';
favicon.type = 'image/png';
favicon.href = saferouteLogo;
document.head.appendChild(favicon);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
