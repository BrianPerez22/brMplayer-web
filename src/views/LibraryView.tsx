import { useMemo, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import { CoverArt } from '../components/CoverArt';
import { Orb } from '../components/Orb';
import { Icon } from '../components/Icon';
import { TrackList } from '../components/TrackList';

function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function LibraryView() {
  const view = useStore((s) => s.view);
  const tracks = useStore((s) => s.tracks);
  const favorites = useStore((s) => s.favorites);
  const playlists = useStore((s) => s.playlists);
  const activePlaylistId = useStore((s) => s.activePlaylistId);
  const setView = useStore((s) => s.setView);
  const queue = useStore((s) => s.queue);
  const currentId = useStore((s) => s.currentId);
  const motion = useStore((s) => s.motionEnabled);
  const playing = useStore((s) => s.playing);
  const search = useStore((s) => s.search);
  const stats = useStore((s) => s.stats);
  const playTrack = useStore((s) => s.playTrack);
  const togglePlay = useStore((s) => s.togglePlay);
  const setFsOpen = useStore((s) => s.setFsOpen);
  const createPlaylist = useStore((s) => s.createPlaylist);
  const deletePlaylist = useStore((s) => s.deletePlaylist);
  const importLocalFiles = useStore((s) => s.importLocalFiles);
  const toast = useStore((s) => s.toast);

  const offline = useStore(s => !!s.offlineError);
  const saved = useStore(s => s.localTracks.length);
  const ready = useStore(s => s.cacheReady);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);

  const [newPl, setNewPl] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'artist' | 'recent' | 'plays'>('recent');

  const current = tracks.find((t) => t.id === currentId) || tracks[0] || null;

  const filtered = useMemo(() => {
    const q = fold(search.trim());
    const base = !q
      ? tracks
      : tracks.filter(
          (t) =>
            fold(t.title).includes(q) ||
            fold(t.artist).includes(q) ||
            fold(t.album).includes(q),
        );
    const copy = [...base];
    copy.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'artist') return a.artist.localeCompare(b.artist);
      if (sortBy === 'plays') return (stats[b.id]?.plays || 0) - (stats[a.id]?.plays || 0);
      return b.mtimeMs - a.mtimeMs;
    });
    return copy;
  }, [tracks, search, sortBy, stats]);

  const favTracks = useMemo(
    () => favorites.map((id) => tracks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t),
    [favorites, tracks],
  );

  const queueTracks = useMemo(
    () => queue.map((id) => tracks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t),
    [queue, tracks],
  );

  const randomShelf = useMemo(() => {
    return [...tracks].sort(() => 0.5 - Math.random()).slice(0, 6);
  }, [tracks.length]);

  const activePl = playlists.find((p) => p.id === activePlaylistId) || null;
  const playRandom = () => {
    if (!tracks.length) return;
    const pick = tracks[(Math.random() * tracks.length) | 0];
    playTrack(pick.id, tracks.map((t) => t.id));
    toast(`Random: ${pick.title}`, 'info');
  };

  const hiddenPickers = (
    <>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.opus,.aac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void importLocalFiles(e.target.files, true);
          e.target.value = '';
        }}
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        accept="audio/*"
        // @ts-expect-error webkitdirectory es estándar en navegadores modernos
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void importLocalFiles(e.target.files, true);
          e.target.value = '';
        }}
      />
    </>
  );

  const subTabs = (
    <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
      {([
        ['library', 'Todas'],
        ['favorites', 'Favoritas'],
        ['playlists', 'Playlists'],
        ['queue', 'Cola'],
      ] as const).map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => setView(id)}
          className={`squish shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
            view === id ? 'bg-acc text-on-acc' : 'glass text-mut'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (view === 'favorites') {
    return (
      <div className="view-enter space-y-5">
        {subTabs}
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Favoritas</h1>
            <p className="text-sm text-mut">{favTracks.length} canciones guardadas</p>
          </div>
          {favTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(favTracks[0].id, favTracks.map((t) => t.id))}
              className="squish inline-flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-sm font-bold text-on-acc shadow-lg"
            >
              <Icon name="play" size={16} /> Reproducir
            </button>
          )}
        </div>
        <TrackList tracks={favTracks} emptyText="Marca canciones con el corazón para verlas aquí." />
      </div>
    );
  }

  if (view === 'queue') {
    return (
      <div className="view-enter space-y-5">
        {subTabs}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Cola de reproducción</h1>
          <p className="text-sm text-mut">{queueTracks.length} en espera</p>
        </div>
        <TrackList tracks={queueTracks} isQueue emptyText="Tu cola está vacía. Añade canciones desde la biblioteca." />
      </div>
    );
  }

  if (view === 'playlists') {
    if (activePl) {
      const plTracks = activePl.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => !!t);
      return (
        <div className="view-enter space-y-5">
          <button
            type="button"
            onClick={() => setView('playlists', null)}
            className="squish inline-flex items-center gap-1.5 rounded-full bg-container-high px-3.5 py-1.5 text-xs font-bold text-mut hover:text-fg"
          >
            <Icon name="back" size={15} /> Volver a playlists
          </button>
          <div className="hero-gradient flex flex-wrap items-center justify-between gap-4 rounded-[2rem] p-6">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{activePl.name}</h1>
              <p className="mt-1 text-sm text-mut">{plTracks.length} canciones</p>
            </div>
            <div className="flex items-center gap-2">
              {plTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => playTrack(plTracks[0].id, plTracks.map((t) => t.id))}
                  className="squish inline-flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-sm font-bold text-on-acc"
                >
                  <Icon name="play" size={16} /> Reproducir
                </button>
              )}
              <button
                type="button"
                onClick={() => void deletePlaylist(activePl.id)}
                className="squish rounded-full bg-err/15 p-2.5 text-err"
                aria-label="Eliminar playlist"
              >
                <Icon name="trash" size={18} />
              </button>
            </div>
          </div>
          <TrackList tracks={plTracks} emptyText="Esta playlist aún no tiene canciones." />
        </div>
      );
    }

    return (
      <div className="view-enter space-y-5">
        {subTabs}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Playlists</h1>
          <p className="text-sm text-mut">Organiza tu música en colecciones sincronizadas con brMplayer.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = newPl.trim();
            if (!v) return;
            void createPlaylist(v);
            setNewPl('');
          }}
          className="glass flex gap-2 rounded-full p-2 pl-5"
        >
          <input
            value={newPl}
            onChange={(e) => setNewPl(e.target.value)}
            placeholder="Nombre de nueva playlist…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mut"
          />
          <button
            type="submit"
            className="squish inline-flex items-center gap-1.5 rounded-full bg-acc px-4 py-2 text-xs font-bold text-on-acc"
          >
            <Icon name="plus" size={15} /> Crear
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setView('playlists', p.id)}
              className="glass squish flex items-center gap-4 rounded-3xl p-4 text-left hover:border-acc/40"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-acc-soft text-acc">
                <Icon name="list" size={24} />
              </div>
              <div className="min-w-0">
                <div className="truncate font-bold">{p.name}</div>
                <div className="text-xs text-mut">{p.trackIds.length} canciones</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="view-enter space-y-5 sm:space-y-6">
      {hiddenPickers}
      <section className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl px-4 py-3">
        <div>
          <h2 className="text-sm font-bold">Modo sin conexión</h2>
          <p aria-live="polite" className="text-xs text-mut">
            {ready ? 'App guardada' : 'Preparando la app…'} · {saved} {saved === 1 ? 'pista local' : 'pistas locales'}
          </p>
        </div>
        <button type="button" role="switch" aria-label="Modo sin conexión" aria-checked={offline}
          className={`rounded-full px-4 py-2 text-xs font-bold ${offline ? 'bg-acc text-on-acc' : 'bg-container-high text-fg'}`}
          onClick={() => {
            localStorage.setItem('brm.offline', offline ? '0' : '1');
            if (offline) void useStore.getState().bootstrap();
            else useStore.getState().goOffline();
          }}>{offline ? 'Volver al servidor' : 'Activar'}</button>
        <div className="flex w-full flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileRef.current?.click()}
            className="rounded-full bg-acc-soft px-4 py-2 text-sm font-bold text-acc">+ Importar audio</button>
          <p className="flex-1 text-xs text-mut">Se guarda solo en este dispositivo. {offline ? 'Elige archivos descargados en tu iPhone.' : 'Usa ↓ junto a una canción para guardarla.'}</p>
        </div>
      </section>
      {view === 'library' && subTabs}

      {view === 'home' && (
        <section className="hero-gradient music-hero relative overflow-hidden rounded-[2rem] p-5 sm:rounded-[2.2rem] sm:p-8">
          <div className="hero-layout">
            <div className="hero-info min-w-0">
              {current && (
                <button type="button" className="hero-cover squish" onClick={() => setFsOpen(true)} aria-label="Abrir la portada en pantalla completa">
                  <CoverArt track={current} size="full" />
                  <Icon name="expand" size={16} />
                </button>
              )}
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-container/70 px-3 py-1 text-xs font-bold text-acc backdrop-blur">
                  <span className={`eq-bars ${playing ? 'on' : ''}`}>
                    <i /><i /><i /><i />
                  </span>
                  {playing ? 'Ahora suena' : current ? 'Listo para reproducir' : 'Tu reproductor local'}
                </div>
                <h1 className="mt-3.5 text-[1.18rem] font-extrabold leading-[1.2] tracking-tight sm:mt-4 sm:text-4xl lg:text-5xl">
                  {current ? current.title : 'Tu música, sin complicaciones'}
                </h1>
                <p className={`mt-1.5 text-sm text-mut sm:text-base ${current ? 'truncate' : ''}`}>
                  {current
                    ? `${current.artist || 'Artista desconocido'}${current.album ? ` · ${current.album}` : ''}`
                    : 'Arrastra archivos MP3 aquí o elige una pista o carpeta local.'}
                </p>
              </div>
            </div>
            <div className="hero-actions flex flex-wrap items-center gap-2">
              {current ? (
                <button
                  type="button"
                  onClick={() => (current.id === currentId ? togglePlay() : playTrack(current.id))}
                  className="squish inline-flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-sm font-bold text-on-acc shadow-lg"
                >
                  <Icon name={playing && current.id === currentId ? 'pause' : 'play'} size={16} />
                  {playing && current.id === currentId ? 'Pausar' : 'Reproducir'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="squish inline-flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-sm font-bold text-on-acc shadow-lg"
                >
                  <Icon name="fileAudio" size={16} /> Añadir MP3
                </button>
              )}
              {current && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="squish inline-flex items-center gap-2 rounded-full bg-container/75 px-4 py-2.5 text-sm font-bold text-fg backdrop-blur hover:bg-container"
                >
                  <Icon name="plus" size={16} /> Pista
                </button>
              )}
              <button
                type="button"
                onClick={() => folderRef.current?.click()}
                className="squish inline-flex items-center gap-2 rounded-full bg-container/65 px-4 py-2.5 text-sm font-bold text-fg/90 backdrop-blur hover:bg-container"
              >
                <Icon name="folder" size={16} /> Carpeta
              </button>
              {tracks.length > 0 && (
                <button
                  type="button"
                  onClick={playRandom}
                  className="squish inline-flex items-center gap-2 rounded-full bg-container/55 px-4 py-2.5 text-sm font-bold text-fg/90 backdrop-blur"
                >
                  <Icon name="dice" size={16} /> Aleatorio
                </button>
              )}
              <button
                type="button"
                onClick={() => setFsOpen(true)}
                aria-label="Pantalla completa" title="Pantalla completa"
                className="expand-view squish inline-flex items-center gap-2 rounded-full bg-container/65 px-4 py-2.5 text-sm font-bold text-acc backdrop-blur hover:bg-container"
              >
                <Icon name="expand" size={16} /> <span>Pantalla completa</span>
              </button>
            </div>
            <div className="hero-toy">
              <Orb stage />
              <span>
                {motion ? (
                  <>
                    <span className="hidden sm:inline">Toca para cambiar el color · Arrastra para lanzar</span>
                    <span className="sm:hidden">Toca o arrastra</span>
                  </>
                ) : 'Toca para cambiar el color'}
              </span>
            </div>
          </div>
        </section>
      )}

      {view === 'home' && randomShelf.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-extrabold tracking-tight sm:text-lg">Explorar rápido</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {randomShelf.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => playTrack(t.id, tracks.map((x) => x.id))}
                className="glass shelf-tile squish group rounded-3xl p-2 text-left hover:border-acc/40 sm:p-2.5"
              >
                <CoverArt track={t} size="full" className="aspect-square rounded-2xl" />
                <span className="tile-play"><Icon name="play" size={16} /></span>
                <div className="mt-2 truncate px-0.5 text-xs font-bold group-hover:text-acc sm:text-sm">{t.title}</div>
                <div className="truncate px-0.5 text-[11px] text-mut">{t.artist || 'Desconocido'}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
              {view === 'home' ? 'Biblioteca' : 'Todas las canciones'}
            </h2>
            <p className="text-xs text-mut">{filtered.length} pistas disponibles</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {view === 'library' && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="squish inline-flex items-center gap-1.5 rounded-full bg-acc-soft px-3.5 py-1.5 text-xs font-bold text-acc"
                >
                  <Icon name="fileAudio" size={14} /> + Pista
                </button>
                <button
                  type="button"
                  onClick={() => folderRef.current?.click()}
                  className="squish inline-flex items-center gap-1.5 rounded-full bg-container-high px-3.5 py-1.5 text-xs font-bold text-fg/85"
                >
                  <Icon name="folder" size={14} /> + Carpeta
                </button>
              </>
            )}
            <div className="flex gap-1 rounded-full bg-container-high/80 p-1">
              {([
                ['recent', 'Recientes'],
                ['title', 'Título'],
                ['artist', 'Artista'],
                ['plays', 'Top'],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSortBy(k)}
                  className={`squish rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:text-xs ${
                    sortBy === k ? 'bg-acc text-on-acc' : 'text-mut hover:text-fg'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
        <TrackList
          tracks={view === 'home' ? filtered.slice(0, 24) : filtered}
          emptyText={
            search
              ? 'No hubo resultados para esa búsqueda.'
              : 'Arrastra un MP3 aquí, pulsa «+ Pista» o añade una carpeta.'
          }
        />
      </section>
    </div>
  );
}
