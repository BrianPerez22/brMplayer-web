# brMplayer-web

Interfaz única en **React + TypeScript + Tailwind CSS** para **brMplayer**, diseñada con una fusión entre **Caelestia Shell** (superficies glassmorphic flotantes, paleta tonal dinámica MD3, degradados suaves y launcher `Ctrl+K`) y el alma de **brplayer** (bolita de color + RGB, botones *squishy*, barra de progreso viva de 6 efectos, visualizador de 14 modos, EQ de 10 bandas + sonido 3D y efectos de inactividad).

## Perfiles de compilación (Web y Arch Linux)

El mismo código se compila para dos entornos gracias a `PlatformAdapter` ([src/platform/adapter.ts](src/platform/adapter.ts)):

```bash
npm install

# Desarrollo en un solo comando (arranca automáticamente ../brMplayer en local si no está encendido)
npm run dev

# Solo frontend (si ya corres el core aparte o usas BRM_SERVER remoto)
npm run dev:web

# Build web (servidor / hosting estático) -> dist/
npm run build

# Build para empaquetar en brMplayer-linux (Tauri v2) -> dist-desktop/
npm run build:desktop
```

## Variables opcionales

- `BRM_SERVER` (solo en `npm run dev`): proxy de `/api` hacia tu instancia de `brMplayer`.
- `VITE_API_BASE` (al compilar): URL base de la API (por defecto `/api/v1` en web).

## Licencia

MPL-2.0 — © 2026 Brian Perez.
