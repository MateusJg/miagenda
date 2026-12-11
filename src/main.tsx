import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class StartupBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('MiAgenda: error de interfaz', error, info);
  }
  render() {
    if (this.state.failed) return <main role="alert" style={{padding: 24}}>
      <h1>MiAgenda no pudo iniciar</h1>
      <p>Consulta la consola del navegador (F12). Tus datos no se han eliminado.</p>
      <button onClick={() => location.reload()}>Reintentar</button>
    </main>;
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(<StartupBoundary><App /></StartupBoundary>);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true, onRegisterError: (error) => console.warn('MiAgenda: PWA', error) });
  }).catch(error => console.warn('MiAgenda: PWA', error));
}
