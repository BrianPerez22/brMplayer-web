# Prueba de la app web en iPhone

Usar un iPhone 12 Pro o un dispositivo de 390 × 844 puntos. Probar en Safari y desde el icono de la pantalla de inicio. Para desarrollo, ejecutar `npm run dev` en brMplayer-web y abrir la URL que imprime el lanzador. La caché de la app se genera con `npm run build` y se prueba con `npm start` en un origen HTTPS.

- En Inicio, comprobar que la barra de estado deja libre el buscador. Escribir una búsqueda y cerrar el teclado.
- Recorrer Inicio, Música, Bajar, Salas y Ajustes. Desplazar cada vista hasta el final. La última acción debe quedar por encima del reproductor y las cinco pestañas deben responder.
- Reproducir una pista desde Música. Tocar su carátula en el reproductor, abrir y cerrar el ecualizador, girar el teléfono y comprobar que la portada queda centrada en su espacio.
- Abrir la animación, esperar tres segundos y tocar la X una vez. Tocar Volver y comprobar que la lista conserva su posición y el audio continúa.
- Repetir con el teléfono en horizontal y verificar que ningún control coincide con la cámara o el indicador de inicio.

- Con la app abierta por HTTP en la IP de Tailscale, desconectar la red e importar una carpeta con dos MP3, uno en una subcarpeta, un MP3 vacío y un archivo de texto. Deben aparecer las dos pistas válidas, reproducirse y conservarse al reconectar y recargar.
- Importar un MP3 con portada incrustada y otro sin ella. Cambiar de pista y revisar biblioteca, minirreproductor y vista ampliada. Repetir tras recargar en modo local y con una descarga cuya portada solo exista en el servidor.
