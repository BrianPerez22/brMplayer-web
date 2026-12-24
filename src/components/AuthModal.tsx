import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useStore } from '../store/useStore';
import { Icon } from './Icon';

export function AuthModal() {
  const open = useStore((s) => s.authModalOpen);
  const setOpen = useStore((s) => s.setAuthModalOpen);
  const refreshLibrary = useStore((s) => s.refreshLibrary);
  const refreshDownloader = useStore((s) => s.refreshDownloader);
  const toast = useStore((s) => s.toast);

  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const backdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const element = backdrop.current;
    if (!open || !viewport || !element) return;

    const fit = () => {
      element.style.setProperty('--auth-viewport-top', `${viewport.offsetTop}px`);
      element.style.setProperty('--auth-viewport-height', `${viewport.height}px`);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, [open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.login(user, pass);
      setPass('');
      useStore.setState({ authenticated: true, authModalOpen: false });
      toast('Sesión iniciada', 'ok');
      await refreshLibrary();
      await refreshDownloader();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Credenciales incorrectas', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      ref={backdrop}
      className="auth-backdrop fixed inset-x-0 z-50 flex justify-center bg-black/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      onClick={() => { if (!busy) setOpen(false); }}
    >
      <form
        onSubmit={(e) => void submit(e)}
        onClick={(e) => e.stopPropagation()}
        className="glass-strong m-auto w-full max-w-sm space-y-4 rounded-[2rem] p-6"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-acc-soft text-acc">
            <Icon name="lock" size={20} />
          </div>
          <div>
            <h2 id="auth-title" className="text-lg font-extrabold">Acceso al servidor</h2>
          </div>
        </div>
        <input
          value={user}
          onChange={(e) => setUser(e.target.value)}
          aria-label="Usuario"
          placeholder="Usuario"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          className="w-full rounded-full border border-white/10 bg-surface/70 px-4 py-3 text-base outline-none focus:border-acc"
        />
        <input
          type="password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          aria-label="Contraseña"
          placeholder="Contraseña"
          autoComplete="current-password"
          className="w-full rounded-full border border-white/10 bg-surface/70 px-4 py-3 text-base outline-none focus:border-acc"
        />
        <button
          type="submit"
          disabled={busy}
          className="squish w-full rounded-full bg-acc py-3 text-sm font-bold text-on-acc disabled:opacity-50"
        >
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
