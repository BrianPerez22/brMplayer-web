<div align="center">

<img src="public/orb.svg" alt="brMplayer" width="76" height="76" />

# brMplayer-web

**Interfaz web unificada y adaptativa para [brMplayer](https://github.com/BrianPerez22/brMplayer)** — construida en **Next.js 15 + React + TypeScript + Tailwind CSS**.

Superficies *glassmorphism* con transparencia ajustable, degradados suaves, **perla líquida reactiva al beat** con físicas reales, visualizador de 14 modos con pantalla completa inmersiva y reproducción instantánea de MP3 locales sin complicaciones.

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![License MPL-2.0](https://img.shields.io/badge/License-MPL--2.0-fb7185?style=flat-square)

</div>

---

## Capturas

| Escritorio (1440×900) | Vertical / Móvil (390×844) |
| :---: | :---: |
| ![brMplayer-web en escritorio](docs/screenshots/desktop.png) | ![brMplayer-web en móvil vertical](docs/screenshots/mobile.png) |

---

## Características principales

### Reproducción y biblioteca
- **Reproducción inmediata sin servidor:** abre cualquier pista **MP3, FLAC, M4A, WAV, OGG u Opus** o una carpeta completa directo en el navegador, o **arrástralos y suéltalos** sobre la ventana.
- **Biblioteca conectada a `brMplayer`:** búsqueda tolerante a mayúsculas y tildes, orden por recientes/título/artista/más escuchadas, **Favoritas**, **Playlists** y **Cola**.
- **Descarga de pistas** individuales o en lote desde el core.
- **Media Session API:** controles desde pantalla de bloqueo, auriculares y teclado multimedia.

### Lo visual y la experiencia interactiva
- **Perla líquida con físicas (`src/components/Orb.tsx` + `src/audio/rhythm.ts`):**
  - Reacciona en tiempo real al **beat** de la música mediante detección de flujo espectral.
  - Se puede **tocar** (cambia la paleta de color), **arrastrar y lanzar** con física de resorte y efecto líquido (*metaball* SVG), o **mantener pulsada** para recorrer colores.
  - Favicon sincronizado dinámicamente con el color activo.
- **Color dinámico:** extrae automáticamente una paleta armónica de la carátula en reproducción, o permite usar paleta manual / tema del sistema.
- **Visualizador de 14 modos** con dos niveles:
  1. **Pantalla completa del reproductor** (carátula/visualizador + controles).
  2. **Modo inmersivo a pantalla completa real** (lienzo sin bordes ni márgenes, doble clic o botón expandir, con HUD y cursor que se auto-ocultan).
- **Barra de progreso viva** en `<canvas>` con 6 estilos animados que cambian de forma discreta.
- **Transparencia (efecto cristal)** configurable con slider en *Ajustes*.
- **Modo sin animaciones:** un solo botón (`⚡` en la barra lateral/cabecera o en *Ajustes*) desactiva todas las transiciones, efectos de fondo, barra viva y visualizador.
- **Diseño vertical / móvil nativo:** dock de navegación inferior fijo, barra reproductora flotante compacta y ecualizador responsive (`5×2` en vertical, `10×1` en escritorio).

### Sonido y extras
- **Ecualizador de 10 bandas** con 9 presets (*Plano, Graves+, Agudos+, Vocal, Rock, Pop, Electrónica, Clásica, Jazz*).
- **Sonido espacial 3D:** *Envolvente*, *Sala* y *8D giratorio* con controles de reverberación y velocidad.
- **Descargas integradas:** analiza enlaces de YouTube, YouTube Music, SoundCloud y Bandcamp, muestra vista previa, progreso en vivo por SSE, resuelve duplicados (*Conservar ambas / Omitir*) y guarda en el servidor o en el dispositivo.
- **Salas («Escuchar juntos»):** sincronización en tiempo real por WebSocket nativo en `brMplayer`.
- **Launcher rápido (`Ctrl+K`):** búsqueda instantánea y accesos directos a cualquier sección o acción.

---

## Instalación y uso

### Requisitos previos
- **Node.js ≥ 20** y `npm`.
- Para biblioteca persistente, descargas y salas: tener clonado y compilado **[brMplayer](https://github.com/BrianPerez22/brMplayer)** (en `../brMplayer` o en `PATH`).

### Opción 1 — Un solo comando (recomendado en desarrollo)

Si `brMplayer` está en la carpeta hermana `../brMplayer`, este comando **detecta y arranca el core local automáticamente** si no está encendido, abre Next.js y cierra el core al pulsar `Ctrl+C`:

```bash
git clone https://github.com/BrianPerez22/brMplayer-web.git
cd brMplayer-web
npm install
npm run dev
```

Abre **http://localhost:3000**.

Para administrar canciones del servidor, configura `BRM_USER` y una contraseña propia
en `BRM_PASSWORD` antes de iniciar el core. Si accedes desde otra dirección tras un
proxy, incluye el origen exacto de la interfaz en `BRM_ALLOWED_ORIGINS` (esquema, host y puerto).
En BrMusic abre **Ajustes → Cuenta del servidor** e inicia sesión. En **Música**,
el menú de una canción permite cambiar su título o enviarla a la papelera. Puedes recuperarla desde **Ajustes → Papelera del servidor**.


*(Para usar una carpeta de música distinta a `~/Music`:)*

```bash
BRM_OUTPUT_DIR=/ruta/a/tu/musica npm run dev
```

### Opción 2 — Solo interfaz web (conectada a un servidor remoto)

```bash
BRM_SERVER=https://musica.tu-dominio.com npm run dev:web
```

### Opción 3 — Producción (Next.js)

```bash
npm run build
npm run start
```

### Opción 4 — Build estático para `brMplayer-linux` (Tauri v2 / Arch Linux)

Genera el export estático en `out-desktop/` listo para empaquetarse con el shell nativo local:

```bash
npm run build:desktop
```

---

## Cómo funciona la arquitectura

```text
  Navegador / App Arch Linux
             │
             ▼
  brMplayer-web (Next.js 15 + React + Tailwind)
    ├── Audio Engine (Web Audio: EQ 10 bandas + 3D + Analyser)
    ├── Rhythm Engine (detección de beat por flujo espectral)
    ├── Visualizador (14 modos + modo inmersivo)
    ├── MP3 / Carpetas locales directas (Blob URLs)
    └── PlatformAdapter (abstrae modo 'web' vs 'desktop-local')
             │
             │  HTTP / Range (206) / SSE / WebSocket
             ▼
  brMplayer (Core headless en Rust)
    ├── Biblioteca + Tags/Carátulas (lofty + notify)
    ├── Base de datos SQLite (playlists, favoritos, stats, cola)
    ├── Motor de descargas (yt-dlp + ffmpeg + seguridad URL/DNS)
    └── Salas WebSocket + autodetección Local vs Servidor
```

La interfaz **no almacena lógica de servidor ni toca el sistema de archivos directamente**. Consulta `GET /api/v1/capabilities` al iniciar y se adapta sola a las capacidades del core (`local` o `server`).

---

## Modo Local vs. Modo Servidor

El core **brMplayer** detecta automáticamente en qué entorno corre (`--mode auto`), pero también puedes forzarlo con `--mode local` o `--mode server` (o la variable `BRM_MODE`).

| Característica | Modo **Local** (escritorio / Arch Linux) | Modo **Servidor** (VPS / Docker / Internet) |
| --- | --- | --- |
| **Autenticación** | Sin login (solo accesible desde tu equipo) | Obligatoria con sesión firmada (`HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS) |
| **Credenciales por defecto** | No aplica | **Bloquea el arranque** si se expone fuera de `127.0.0.1` sin cambiar `BRM_USER`/`BRM_PASSWORD` |
| **Escucha de red** | Socket Unix `$XDG_RUNTIME_DIR/brmplayer.sock` (`0600`) + `127.0.0.1:3010` | TCP configurable (`BRM_HOST` / `BRM_PORT`) |
| **Carpetas locales** | Editables desde *Ajustes* (añadir/quitar y vigilar cambios) | Bloqueadas (`localFoldersEditable: false`) por seguridad |
| **Descargas `/device/*`** | Desactivadas (todo va directo a tu biblioteca) | Disponibles sin cuenta si `BRM_DEVICE_DOWNLOADS=true` (con clave aleatoria y TTL) |
| **Protección CSRF y Rate-limit** | Relajadas para uso local fluido | Activas (`Origin`/`Host`/`Sec-Fetch-Site` + límites por IP) |
| **Datos (`BRM_DATA_DIR`)** | `~/.local/share/brmplayer` | `~/.brmplayer` (o `/data` en Docker) |

### ¿Cómo se activa el modo servidor?

**Opción A — Automático (no hay que poner `BRM_MODE`):** el core pasa solo a modo `server` si detecta cualquiera de estas condiciones:
1. Está dentro de un contenedor Docker/Podman (`/.dockerenv`, `container`).
2. Se definieron `BRM_USER` o `BRM_PASSWORD`.
3. Se definió `BRM_ALLOWED_ORIGINS`.
4. `BRM_HOST` no es loopback (por ejemplo `0.0.0.0`).
5. Corre en una sesión SSH sin entorno gráfico (`DISPLAY`/`WAYLAND_DISPLAY`).

**Opción B — Explícito (CLI o variable de entorno):**

```bash
BRM_MODE=server \
BRM_HOST=127.0.0.1 \
BRM_PORT=3010 \
BRM_USER=admin \
BRM_PASSWORD=una-clave-larga-y-segura \
BRM_OUTPUT_DIR=/mnt/ssd/MP3 \
BRM_DATA_DIR=/var/lib/brmplayer \
BRM_ALLOWED_ORIGINS=https://musica.tu-dominio.com \
BRM_TRUST_PROXY=true \
brmplayer --mode server
```

O con **Docker Compose** desde el repositorio `brMplayer`:

```bash
cd brMplayer
cp env.example .env   # define BRM_USER, BRM_PASSWORD, BRM_MUSIC_DIR y BRM_ALLOWED_ORIGINS
docker compose up -d --build
```

La guía completa para Nginx, Cloudflare Tunnel, `systemd` y firewall está en [`brMplayer/docs/INSTALACION.md`](https://github.com/BrianPerez22/brMplayer/blob/main/docs/INSTALACION.md).

---

## Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| Mantener `Espacio` | Recorrer colores |
| `Ctrl+K` / `⌘+K` | Launcher rápido |
| `F` | Abrir / cerrar pantalla completa |
| `←` / `→` | Cambiar animación del visualizador |
| `Esc` | Salir del modo inmersivo / cerrar modales |

---

## Variables de entorno (`brMplayer-web`)

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `BRM_SERVER` | `http://127.0.0.1:3010` | Destino del proxy `/api/*` en `next dev` / `next start` |
| `NEXT_PUBLIC_API_BASE` | `/api/v1` | URL base directa de la API en producción |
| `NEXT_PUBLIC_BRM_PROFILE` | `web` | `web` o `desktop-local` |
| `BRM_STATIC` | vacío | Con `1` activa export estático (`out-desktop/`) |

---

## Licencia

Distribuido bajo la **Mozilla Public License 2.0 (MPL-2.0)** — © 2026 Brian Perez.
Consulta [LICENSE](LICENSE) para más detalles.
