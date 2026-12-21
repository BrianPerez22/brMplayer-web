# brMplayer-web

Interfaz única en **Next.js (App Router) + React + TypeScript + Tailwind CSS** para **brMplayer**, diseñada con una fusión entre **Caelestia Shell** (superficies glassmorphic translúcidas, paleta tonal dinámica, degradados suaves y launcher `Ctrl+K`) y las animaciones características de **brplayer** (estilos dinámicos + RGB, barra de progreso viva de 6 efectos, visualizador de 14 modos, EQ de 10 bandas + sonido 3D, efectos de inactividad y modo completo sin animaciones).

## Uso rápido (un solo comando)

```bash
npm install

# Arranca Next.js (http://localhost:3000) y levanta automáticamente ../brMplayer en modo local
npm run dev

# Solo frontend (si el core corre aparte o usas BRM_SERVER remoto)
npm run dev:web

# Build producción web -> .next/
npm run build

# Build estático para empaquetar en brMplayer-linux (Tauri v2) -> out-desktop/
npm run build:desktop
```

## Variables opcionales

- `BRM_SERVER` (solo en `next dev` / proxy): URL del servidor `brMplayer` (por defecto `http://127.0.0.1:3010`).
- `NEXT_PUBLIC_API_BASE`: URL base de la API en producción (por defecto `/api/v1` en web).

## Licencia

MPL-2.0 — © 2026 Brian Perez.
