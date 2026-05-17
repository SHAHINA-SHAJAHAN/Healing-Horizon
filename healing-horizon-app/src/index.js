import React from 'react';
import ReactDOM from 'react-dom/client';
import * as process from 'process';
import './index.css';
import App from './App';

// Webpack 5 polyfills for simple-peer
window.process = process;
window.global = window;

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
