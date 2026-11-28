import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './auth/AuthProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IdiomaProvider } from './i18n/IdiomaProvider';
import { instalarManejadoresGlobales } from './observabilidad/reportar';
import './index.css';

instalarManejadoresGlobales();

const raiz = document.getElementById('root');
if (raiz) {
  ReactDOM.createRoot(raiz).render(
    <React.StrictMode>
      <IdiomaProvider>
        <ErrorBoundary>
          <AuthProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </AuthProvider>
        </ErrorBoundary>
      </IdiomaProvider>
    </React.StrictMode>,
  );
}
