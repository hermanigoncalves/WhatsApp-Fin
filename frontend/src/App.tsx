import { BrowserRouter, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import RotasPublicas from './RotasPublicas';
import { inicializarAnalyticsSeConsentido } from './lib/analytics';
import { useSeoMeta } from './lib/seo';

const AuthApp = lazy(() => import('./AuthApp'));
const DefinirSenha = lazy(() => import('./pages/DefinirSenha'));

const ROTAS_PRIVADAS = [
  '/login',
  '/dashboard',
  '/transactions',
  '/fixed',
  '/agenda',
  '/budget',
  '/dicas-economia',
  '/settings',
  '/admin',
];

const Spinner = () => (
  <div className="flex items-center justify-center h-screen bg-slate-900">
    <div className="w-10 h-10 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
  </div>
);

function ehRotaPrivada(pathname: string): boolean {
  return ROTAS_PRIVADAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`));
}

function temCallbackOAuthOuConvite(): boolean {
  if (typeof window === 'undefined') return false;
  const texto = `${window.location.search}${window.location.hash}`;
  if (
    texto.includes('access_token=') ||
    texto.includes('refresh_token=') ||
    texto.includes('code=') ||
    texto.includes('type=recovery') ||
    texto.includes('type=invite')
  ) {
    return true;
  }
  try {
    return sessionStorage.getItem('finalzap_oauth_redirect') === '1';
  } catch {
    return false;
  }
}

function DefinirSenhaProtegida() {
  useSeoMeta({
    title: 'Definir Senha | FINALZAP',
    description: 'Definição de senha para assinantes FINALZAP.',
    canonicalPath: '/definir-senha',
    robots: 'noindex, nofollow',
  });
  return (
    <Suspense fallback={<Spinner />}>
      <DefinirSenha />
    </Suspense>
  );
}

function RotaRaiz() {
  const { pathname, hash } = useLocation();
  const [ehCallbackOAuth] = useState(temCallbackOAuthOuConvite);

  useEffect(() => {
    inicializarAnalyticsSeConsentido();
  }, []);

  useEffect(() => {
    if (hash) {
      const alvo = document.getElementById(hash.slice(1));
      if (alvo) {
        alvo.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  if (pathname === '/definir-senha') {
    return <DefinirSenhaProtegida />;
  }

  if (ehRotaPrivada(pathname) || (pathname === '/' && ehCallbackOAuth)) {
    return (
      <Suspense fallback={<Spinner />}>
        <AuthApp />
      </Suspense>
    );
  }

  return <RotasPublicas />;
}

function App() {
  return (
    <BrowserRouter>
      <RotaRaiz />
    </BrowserRouter>
  );
}

export default App;
