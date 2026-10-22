import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './lib/auth';
import { EditionProvider } from './lib/edition';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EditionProvider>
          <App />
        </EditionProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
