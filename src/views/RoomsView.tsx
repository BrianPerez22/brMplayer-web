import { useEffect, useRef, useState } from 'react';
import { wsRoomsUrl } from '../lib/api';
import { useStore } from '../store/useStore';
import type { RoomMember } from '../types';
import { Icon } from '../components/Icon';

export function RoomsView() {
  const toast = useStore((s) => s.toast);
  const currentId = useStore((s) => s.currentId);
  const playing = useStore((s) => s.playing);
  const currentTime = useStore((s) => s.currentTime);
  const playTrack = useStore((s) => s.playTrack);
  const caps = useStore((s) => s.capabilities);

  const wsRef = useRef<WebSocket | null>(null);
  const [name, setName] = useState(localStorage.getItem('brm.roomName') || '');
  const [codeInput, setCodeInput] = useState('');
  const [role, setRole] = useState<'none' | 'host' | 'guest'>('none');
  const [code, setCode] = useState('');
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [connected, setConnected] = useState(false);

  const disconnect = () => {
    wsRef.current?.close();
    wsRef.current = null;
    setConnected(false);
    setRole('none');
    setCode('');
    setMembers([]);
  };

  useEffect(() => () => disconnect(), []);

  useEffect(() => {
    if (role !== 'host' || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'state',
        state: {
          trackId: currentId,
          positionSec: currentTime,
          playing,
          startAtMs: Date.now() + 250,
          queue: useStore.getState().queue,
          look: null,
          updatedAtMs: Date.now(),
        },
      }),
    );
  }, [role, currentId, playing]);

  const connectAndSend = (payload: object) => {
    localStorage.setItem('brm.roomName', name);
    disconnect();
    const ws = new WebSocket(wsRoomsUrl());
    wsRef.current = ws;
    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify(payload));
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'room_joined') {
          setCode(msg.code);
          setRole(msg.role);
          setMembers(msg.members || []);
          toast(msg.role === 'host' ? `Sala ${msg.code} creada` : `Entraste a ${msg.code}`, 'ok');
        } else if (msg.type === 'members') {
          setMembers(msg.members || []);
        } else if (msg.type === 'state' && msg.state?.trackId) {
          if (msg.state.trackId !== useStore.getState().currentId) {
            playTrack(msg.state.trackId);
          }
        } else if (msg.type === 'closed') {
          toast(msg.reason || 'La sala se cerró', 'info');
          disconnect();
        } else if (msg.type === 'error') {
          toast(msg.message || 'Error en la sala', 'err');
        }
      } catch {
        // ignorar
      }
    };
    ws.onerror = () => toast('No se pudo conectar al servidor de salas', 'err');
    ws.onclose = () => setConnected(false);
  };

  if (caps && !caps.roomsEnabled) {
    return (
      <div className="glass rounded-[2rem] p-10 text-center text-mut">
        Las salas sincronizadas están desactivadas en este servidor.
      </div>
    );
  }

  return (
    <div className="view-enter space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Escuchar juntos</h1>
        <p className="text-sm text-mut">
          Salas en tiempo real por WebSocket nativo directamente en brMplayer.
        </p>
      </div>

      {role === 'none' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="hero-gradient space-y-4 rounded-[2rem] p-6">
            <h2 className="text-xl font-extrabold">Crear sala</h2>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tu nombre…"
              className="w-full rounded-full border border-white/10 bg-surface/70 px-4 py-3 text-sm outline-none focus:border-acc"
            />
            <button
              type="button"
              onClick={() => connectAndSend({ type: 'create', name: name || 'Anfitrión' })}
              className="squish w-full rounded-full bg-acc py-3 text-sm font-bold text-on-acc"
            >
              Crear nueva sala
            </button>
          </div>
          <div className="glass space-y-4 rounded-[2rem] p-6">
            <h2 className="text-xl font-extrabold">Unirme con código</h2>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Ej: ABCD1234"
              maxLength={9}
              className="w-full rounded-full border border-white/10 bg-surface/70 px-4 py-3 font-mono text-sm uppercase tracking-widest outline-none focus:border-acc"
            />
            <button
              type="button"
              disabled={codeInput.replace(/[^A-Z0-9]/g, '').length !== 8}
              onClick={() => connectAndSend({ type: 'join', code: codeInput, name: name || 'Invitado' })}
              className="squish w-full rounded-full bg-container-high py-3 text-sm font-bold hover:bg-acc hover:text-on-acc disabled:opacity-45"
            >
              Entrar a la sala
            </button>
          </div>
        </div>
      ) : (
        <div className="hero-gradient space-y-5 rounded-[2rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-ok/15 px-3 py-1 text-xs font-bold text-ok">
                <span className="h-2 w-2 rounded-full bg-ok" />
                {connected ? 'Sincronizada' : 'Reconectando…'} · {role === 'host' ? 'Anfitrión' : 'Invitado'}
              </span>
              <h2 className="mt-3 font-mono text-3xl font-extrabold tracking-widest">{code}</h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(code);
                  toast('Código copiado', 'ok');
                }}
                className="squish rounded-full bg-container-high px-4 py-2 text-xs font-bold"
              >
                Copiar código
              </button>
              <button
                type="button"
                onClick={disconnect}
                className="squish rounded-full bg-err/15 px-4 py-2 text-xs font-bold text-err"
              >
                Salir
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-mut">Oyentes ({members.length})</h3>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <div key={m.id} className="inline-flex items-center gap-2 rounded-full bg-container/80 px-3.5 py-1.5 text-sm font-semibold">
                  <Icon name="users" size={14} className="text-acc" />
                  {m.name} {m.host && <span className="text-[10px] font-bold uppercase text-acc">Host</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
