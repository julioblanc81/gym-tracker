# Propuesta de mejoras · revisión de la versión 1.0.1

Fecha: 7 de diciembre de 2026.

## Resumen de la revisión

La primera versión está muy bien resuelta y cumple la especificación. Lo más valioso:

- **Historial independiente de verdad.** Cada sesión copia la ficha completa del ejercicio y los objetivos al empezar. Editar o borrar rutinas no altera el pasado, y hay pruebas que lo garantizan.
- **Datos cuidados.** Esquema versionado, validación estricta al importar, detección de conflictos entre pestañas y ningún reseteo silencioso si algo falla.
- **PWA sólida.** Caché versionada, aviso de actualización que no borra datos y funcionamiento sin conexión comprobado.
- **Pruebas.** 24 pruebas de Node que pasan sin dependencias.

No encontré errores de funcionamiento. Las mejoras van sobre todo a **proteger los datos en el iPhone**, que es el riesgo real de una app sin servidor.

## Qué incluye este PR (versión 1.1.0)

| Mejora | Por qué |
|---|---|
| **Pedido de almacenamiento persistente** (`navigator.storage.persist()`) y su estado en «Respaldos y ayuda» | WebKit puede borrar los datos de un sitio que no se usa durante unos días. Si la app está en la pantalla de inicio, normalmente concede la protección. Ahora se pide al abrir y se muestra si quedó protegida. |
| **Recordatorio de respaldo en la pantalla principal** | El campo `lastBackupAt` ya existía pero solo se mostraba en el modal. Ahora aparece una tarjeta si hay sesiones sin exportar y pasaron 14 días (o nunca se exportó), con un botón «Exportar ahora». Desaparece al exportar. |
| **Versión visible en la pantalla principal** | Para saber de un vistazo si el iPhone ya tiene la última versión. |
| **Instrucciones para Chrome en iPhone** | Chrome en iOS también permite «Agregar a pantalla de inicio». Se aclara que Safari, Chrome y la app instalada guardan datos por separado. |
| **GitHub Actions: pruebas en cada push y PR** | Corre las pruebas, verifica que `APP_VERSION`, `package.json` y la caché de `sw.js` tengan la misma versión, y prueba el empaquetado. Evita publicar una versión rota en `main`, que se despliega sola. |
| Prueba nueva del recordatorio y prueba de caché que ya no depende de un número de versión fijo | La prueba anterior fallaba con cualquier cambio de versión. |

Resultado: **25 pruebas pasan**. Verifiqué la pantalla principal en Chrome con un ancho de iPhone (390 px), sin errores en la consola.

## Lo que propongo no hacer todavía

**Pasar a IndexedDB.** Lo había sugerido antes, pero después de revisar el código no lo recomiendo ahora:

- La política de borrado de WebKit afecta por igual a `localStorage` e IndexedDB. Lo que protege los datos es instalar la app, el almacenamiento persistente y los respaldos, que ya están en este PR.
- Una sesión ocupa unos 3 KB. Con 2 o 3 sesiones por semana, el límite de ~5 MB de `localStorage` da para muchos años de historial.
- El almacenamiento actual es síncrono y está bien probado. Migrarlo agrega riesgo sin beneficio inmediato.

Conviene hacerlo cuando se sumen fotos, gráficos con mucho historial o sincronización. El código ya prevé el punto de migración (`migrateState`).

**Desplegar con GitHub Actions.** Publicar desde la rama `main` funciona bien y no necesita compilación. Con las pruebas en CI alcanza; se puede proteger `main` para que solo acepte cambios con pruebas aprobadas.

## Próximos pasos sugeridos, por prioridad

1. **Probar en el iPhone real** lo que quedó pendiente en `docs/verification.md`: instalación, modo avión, exportar a Archivos e importar. Y comprobar que diga «Almacenamiento protegido» en la app instalada.
2. **Temporizador de descanso** entre series y vueltas, con vibración o sonido opcional. Es lo más útil durante el entrenamiento.
3. **Corregir o eliminar una sesión del historial**, con confirmación. Hoy un error de carga queda para siempre.
4. **Progreso por ejercicio:** un gráfico simple de carga y repeticiones en el tiempo, a partir de las sesiones guardadas.
5. **Filtros en el historial** por rutina y por mes.
6. **Respaldo más fácil:** usar la hoja de compartir del iPhone (`navigator.share` con el archivo) para guardar directo en iCloud Drive o Google Drive.
7. Más adelante, si se quiere usar en más de un dispositivo: sincronización con un backend liviano. Implica cuentas y otra decisión de privacidad.
