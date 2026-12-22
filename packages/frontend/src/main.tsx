import './style.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App, appTitle } from './App';

document.title = appTitle;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
