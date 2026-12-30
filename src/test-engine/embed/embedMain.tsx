import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import { EmbedTestHost } from './EmbedTestHost';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <EmbedTestHost />
    </React.StrictMode>,
  );
}
