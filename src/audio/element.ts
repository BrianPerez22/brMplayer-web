/** Único elemento <audio> de la app (fuera de React para reproducción continua a 60 fps). */
export const au = new Audio();
au.preload = 'auto';
au.crossOrigin = 'anonymous';
