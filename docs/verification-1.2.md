# Verificación de Gym Tracker 1.2.0

Fecha: 8 de diciembre de 2026. Base revisada: 1.1.0, esquema 1. La nueva versión guarda esquema 2. Todos los registros usados son sintéticos y se generaron para las pruebas.

## Migración, persistencia y respaldos

El fixture `tests/fixtures/schema1.json` se generó ejecutando `defaults.js` y `model.js` de la versión anterior. Contiene rutinas personalizadas, un ejercicio personalizado, una sesión finalizada, una sesión pendiente y últimas cargas. Se comprueba igualdad completa de rutinas, historia, borrador, preferencias y últimas cargas antes/después de migrar; no se reconstruye el pasado con definiciones actuales.

Las pruebas también verifican migración idempotente, importación de respaldos v1, guardado con la misma clave, versiones incompatibles y fallo de cuota sin cambiar un solo byte del registro anterior. Los respaldos v2 conservan duración exacta, lecturas opcionales, imágenes y sustituciones por serie. Las imágenes propias se almacenan por ID inmutable, sin duplicarlas por sesión ni permitir sobrescribir las que usa el historial.

## Bicicleta

Se prueban horas/minutos/segundos, duración nula frente a cero, límites y entradas inválidas, minutos antiguos fraccionarios, coherencia entre segundos y minutos, y lecturas opcionales nulas frente a cero. No se estiman lecturas ausentes. También se verifica el reinicio con minutos previstos antiguos fraccionarios.

En Chrome se ingresaron **00:25:17**, **0 kcal** y **8,75 km**. Tras recargar con el servidor apagado, los datos se recuperaron y se guardaron. El historial mostró **00:25:17**, **0 kcal** y **8.75 km**.

## Sustituciones e historial

Las pruebas cubren sustitución completa y por serie, vuelta al original, alternativas con distinta unidad, parámetros independientes, cargas propias y rechazo de IDs inválidos o duplicados. Cambiar las pendientes conserva las completadas exactamente. Corregir una completada requiere una confirmación explícita. El historial y el borrador no dependen de asociaciones o fichas que se editen/elimen después.

Recorrido en Chrome:

1. Actualizar una instalación local antigua a 1.2.0 sin borrar sus datos.
2. En una rutina existente, agregar la alternativa sugerida de press con mancuernas y configurar su carga/objetivo de forma independiente.
3. Completar una serie de máquina con carga sintética de 20 kg; sustituir únicamente la segunda serie por mancuernas, registrando 4,5 kg y 10 repeticiones. La carga configurada de la variante era 3 kg: nunca se copió la de 20 kg.
4. Apagar el servidor y recargar. Continuar la sesión recuperada y guardarla como parcial.
5. Consultar el historial: se distinguen ejercicio planificado, serie de máquina y serie de mancuernas, con sus valores y fichas.
6. Crear una alternativa personalizada, editar su unidad/objetivo/imagen, reordenarla y quitarla; guardar la rutina sin alterar la sesión histórica.
7. Iniciar otra sesión y sustituir el ejercicio completo: ambas series recuperan 4,5 kg de la variante, conservando la carga propia de máquina por separado.

## Imágenes, diseño móvil y modo sin conexión

Se incluyen **20 SVG originales**, unos **60 KB en total**, sin fotografías, fuentes o dependencias externas. Se comprueba que todos los IDs resuelven a archivos locales pequeños y que están incluidos en el precache junto a los módulos nuevos. El test de Service Worker sirve una ilustración de alternativa y el módulo de bicicleta con la red caída. Se rechazan imágenes remotas, referencias inexistentes, SVG importados y archivos que superan el límite.

Se revisaron miniaturas y ampliación en Chrome con ancho de 390 px. El diálogo de imagen conserva el editor o ficha que estaba abierto. A 320 px no se detectó desbordamiento horizontal. El recorrido sin servidor incluyó imágenes y sustituciones. No se observaron errores ni advertencias de consola en el recorrido funcional.

## Resultado automatizado

**47 pruebas aprobadas**, además de control de sintaxis y empaquetado estático:

```sh
node --test tests/model.test.js tests/features.test.js tests/pwa.test.js
node --check js/app.js
node scripts/build.mjs
```

## Límites de la verificación

- Falta probar en un iPhone real instalación, bloqueo/reapertura, teclado, modo avión y operaciones con Archivos. La emulación de ancho de Chrome no reemplaza Safari.
- La selección automática del archivo de imagen quedó bloqueada por el permiso de la extensión de Chrome «Allow access to file URLs». No se modificó ese permiso. La selección entre ilustraciones incluidas sí se probó. El procesamiento de una foto real mediante el selector queda pendiente de prueba manual.
- Se probó con Node el almacenamiento/exportación/importación de imágenes raster y con Chrome la interfaz. La descarga Blob y el selector de importación mantienen las limitaciones de automatización documentadas en `verification.md`; verificar el ciclo completo desde Archivos en iPhone.
- Las ilustraciones son esquemas de apoyo a la ficha, no una evaluación de técnica individual. Las alternativas son opciones editables y no equivalencias exactas entre equipamientos.

## Referencias de ejecución para las nuevas fichas

Las imágenes son propias; no se copiaron imágenes de estas fuentes. Se contrastaron descripciones generales con la biblioteca de ACE:

- [Remo con un brazo](https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/).
- [Extensión de tríceps](https://www.acefitness.org/resources/everyone/exercise-library/74/triceps-extension/).

Las cargas y repeticiones de los recorridos anteriores son datos sintéticos de prueba del software, no recomendaciones de entrenamiento.
