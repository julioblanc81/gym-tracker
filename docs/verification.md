# Verificación de la primera versión

Fecha: 7 de diciembre de 2026. Se usaron exclusivamente datos sintéticos de prueba; no se publicaron registros de entrenamiento personales.

## Almacenamiento, rutinas, historial y respaldos

**20 pruebas de Node aprobadas** en `tests/model.test.js`:

- Rutinas iniciales y las diez fichas completas.
- Fechas locales y validación de fechas imposibles.
- Copia de sesión independiente de definiciones, cambios de rutinas y eliminación de rutinas.
- Persistencia del borrador con series, cargas, notas y esfuerzo.
- Finalización con snapshot separado; sugerencias solo de series completadas, carga cero y cambio de unidad sin reinterpretar datos.
- Progreso individual y vueltas con validación atómica.
- Rechazo de sesiones vacías y valores faltantes al completar.
- Rutinas personalizadas, respaldos completos y edición transaccional.
- Rechazo de JSON malformado, formatos ajenos, versión incompatible, referencias inexistentes, IDs duplicados, contaminación de prototipos y archivos demasiado grandes.
- Retención de datos corruptos, fallos de cuota, conflictos entre pestañas y recarga sin resetear.
- Coma decimal, cero, negativos y valores no finitos.

## PWA y actualizaciones

**4 pruebas de Node aprobadas** en `tests/pwa.test.js`:

- Todos los recursos precacheados existen, incluidos los cinco módulos y los iconos.
- Navegación y módulos se sirven desde caché sin red bajo un subdirectorio como `/gym-tracker/`.
- Actualizar caché elimina solo versiones propias del app shell; no toca otras cachés ni datos personales.
- No se interceptan otros orígenes o rutas de otros proyectos.

También se verificó en Chrome una actualización real del Service Worker de la versión de desarrollo 1.0.0 a 1.0.1: se preservaron una rutina editada, el historial y una sesión pendiente con la nota «Conservar este borrador al actualizar». La nota se verificó en la interfaz después de tocar Actualizar y Continuar sesión.

## Navegador y diseño móvil

Recorrido manual automatizado en Chrome con viewport solicitado de 390 × 844:

1. Cargar inicio y las dos rutinas; inspeccionar diseño y navegación inferior.
2. Iniciar Día 1; registrar 25 minutos, carga con coma decimal (12,5 kg), 14 repeticiones, una serie completa y notas.
3. Detener el servidor local y recargar: la app abre desde su caché y ofrece continuar la sesión pendiente al 18%.
4. Continuar sin servidor: se recuperan 25 minutos, 12.5 kg, 14 repeticiones y notas.
5. Completar ambas vueltas y esfuerzo 5; guardar. El historial muestra una sesión, 25 minutos y 10 series.
6. Renombrar rutina, cambiar a tres vueltas, crear un ejercicio por tiempo y reordenarlo. Guardar.
7. Abrir el historial: conserva «Día 1», los cinco ejercicios originales, dos series cada uno, carga 12.5 kg, 14 repeticiones, esfuerzo y notas.
8. Iniciar otra sesión: toma la rutina actualizada y recupera las últimas cargas como sugerencias.
9. Actualizar el app shell; comprobar que la sesión pendiente y el historial siguen disponibles.
10. Abrir exportación: el enlace explícito «Guardar archivo JSON» prepara una copia con rutinas, historia y borrador.

Los datos de esta prueba pertenecen al origen local; no se incorporan a la web publicada.

## Límites y comprobaciones pendientes en iPhone

- No se dispuso de un iPhone real: falta comprobar instalación en Safari, teclado numérico, persistencia al bloquear/cerrar, modo avión e importación/exportación mediante Archivos. La emulación de ancho en Chrome no sustituye esa prueba.
- La herramienta del navegador informa que no admite descargar enlaces Blob. Se verificaron generación y lectura del JSON en las pruebas de Node, y el enlace y sus instrucciones en la interfaz; falta comprobar la descarga completa en Safari.
- La prueba automática de importación por selector se bloqueó porque la extensión de Chrome no tiene «Allow access to file URLs». No se cambió ese permiso. El flujo de selección de archivos y la confirmación de reemplazo requieren comprobación manual; el parser y el almacenamiento restaurado se probaron con Node.
- El test de caché usa un entorno controlado y no reproduce todas las políticas de eliminación de almacenamiento de Safari. Los respaldos siguen siendo necesarios.
- El funcionamiento sin servidor local se comprobó realmente, además de las pruebas del Service Worker. Una primera visita sin Internet no está soportada.

## Ejecutar las comprobaciones

```sh
node --test tests/model.test.js tests/pwa.test.js
node scripts/build.mjs
```

El empaquetado copia solo los archivos de la app, sin respaldos, pruebas ni archivos privados. La configuración de Pages publica desde la raíz de main; los directorios de desarrollo públicos no contienen datos reales.
