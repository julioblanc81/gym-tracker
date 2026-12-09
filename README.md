# Gym Tracker

Aplicación personal de entrenamiento, en español, pensada para usar desde un iPhone. HTML, CSS y JavaScript sin frameworks, sin dependencias de ejecución, sin backend ni cuentas de usuario.

Versión de esta rama: **1.2.0**. La publicación en Pages se actualiza al integrar los cambios en `main`.

**Aplicación:** https://julioblanc81.github.io/gym-tracker/

## Qué incluye

- Dos rutinas iniciales, diez fichas de ejercicios y actividad aeróbica configurable.
- Registro por serie de carga, repeticiones o segundos; series y vueltas completadas; progreso, fecha, esfuerzo y observaciones.
- Guardado local después de cada cambio válido. Al volver a abrir, permite continuar la sesión pendiente.
- Historial con una copia completa de cada sesión. Editar o eliminar una rutina no altera registros anteriores ni la sesión en curso.
- Últimas cargas y repeticiones como sugerencias editables, sin incrementos automáticos. Solo se recuperan series completadas.
- Editor de rutinas, orden, vueltas, series individuales, objetivos y fichas de ejercicios personalizados.
- Exportación e importación completa en JSON con validación y confirmación antes de reemplazar.
- PWA instalable, iconos y caché del contenido necesario para trabajar sin conexión después de la primera carga.
- Ilustraciones propias de inicio/final, miniaturas ampliables e imágenes personalizadas desde el editor. Todos los recursos necesarios están disponibles sin conexión.
- Bicicleta con horas/minutos/segundos y lecturas manuales opcionales de calorías y distancia. Sin estimaciones automáticas ni valores inventados.
- Alternativas configurables, seleccionables para todo el ejercicio o una serie, con cargas independientes y fichas guardadas en el historial.

## Novedades de 1.2.0

### Imágenes

Tocar la miniatura amplía la imagen sin perder el formulario que está abierto. En **Rutinas → Editar rutina**, expandir un ejercicio o alternativa para elegir una ilustración o subir una imagen PNG, JPG o WebP propia o con permiso. La carga se procesa localmente: no se sube a un servidor. Se reduce a un máximo de 720 píxeles de lado y aproximadamente 135 KB; no se admiten archivos originales mayores de 8 MB ni SVG subidos por el usuario. Guardar la rutina para conservar los cambios.

Las 20 ilustraciones SVG incluidas son originales, esquemáticas y tienen licencia [CC0](illustrations/LICENSE.txt). Incluyen los diez ejercicios principales, nueve alternativas y una imagen personalizable. Los movimientos de un lado se alternan según la ficha. `node scripts/illustrations.mjs` regenera los archivos; no requiere dependencias. Las imágenes propias se guardan una sola vez en `images`, con IDs inmutables compartidos por rutinas y snapshots históricos. Cambiar la imagen crea una referencia nueva: nunca sobrescribe la imagen de sesiones anteriores.

### Bicicleta

La sesión permite ingresar horas, minutos y segundos enteros. La duración es obligatoria para **marcar la actividad como completada**; todavía se puede guardar una sesión parcial sin bicicleta completada. Calorías (`kcal`) y distancia (`km`, con coma o punto decimal) son lecturas opcionales de la bicicleta, sin cálculos ni objetivos automáticos. Un campo vacío se conserva como no registrado; cero se muestra como cero.

El historial muestra la duración `HH:MM:SS`, las lecturas y el estado de la actividad. Las sesiones antiguas mantienen sus minutos originales, incluso fraccionarios, y se muestran con el formato nuevo; los campos que no existían aparecen como «Sin registrar».

### Alternativas por ejercicio o serie

En **Rutinas → Editar rutina**, expandir un ejercicio y usar **Asociar seleccionado**, **Crear alternativa** o **Agregar sugeridas**. Cada alternativa permite cambiar nombre, ficha, imagen, orden, series, repeticiones/segundos y carga prevista. Quitar una alternativa elimina la asociación en esa rutina; su ficha sigue disponible en la biblioteca para otras rutinas y el historial conserva sus copias.

Durante una sesión, **Ver alternativas** permite elegir todo el ejercicio o una serie; **Cambiar** abre directamente la serie correspondiente. Se muestran equipamiento, músculos y ejecución. La sustitución modifica únicamente la sesión en curso y recupera solo los últimos valores de la variante elegida. Si no hay registros de esa variante, usa su carga prevista o deja el peso vacío; nunca copia la carga de una máquina a mancuernas.

Si ninguna serie está completada, cambiar todo el ejercicio aplica el número de series de la variante. Si ya hay series completas, la opción se llama **Todas las series pendientes** y conserva todas las series realizadas y el número de posiciones del circuito. Corregir una serie ya completada requiere confirmación y la deja sin completar, con los valores de la nueva variante. Se puede volver al ejercicio original.

El historial identifica el ejercicio planificado y el realizado en cada serie, con carga, unidad y ficha capturada. Modificar o quitar alternativas después no cambia sesiones guardadas ni una sesión ya iniciada. Reiniciar restaura el plan original capturado, sin sustituciones ni lecturas de bicicleta de la sesión descartada.

### Migración de datos

El esquema pasa de 1 a 2 y mantiene la clave local `gym-tracker:data`. Al abrir o importar un respaldo v1 se valida antes de migrar. Rutinas personalizadas, sesiones históricas, sesión pendiente, últimos valores y preferencias se conservan exactamente; se agregan imágenes a la biblioteca actual y fichas de alternativas sin sobrescribir IDs existentes. Las rutinas existentes no reciben asociaciones nuevas automáticamente: agregarlas desde el editor. Una instalación nueva sí trae alternativas iniciales editables.

Los respaldos v2 incluyen las imágenes propias y todos los campos nuevos. Las versiones antiguas de la app no pueden importar el esquema 2. Exportar una copia antes de actualizar; volver a una app anterior requiere usar un respaldo del esquema que esa app entienda, sin borrar los datos actuales.

## Instalar en iPhone

1. Abrir la dirección de la aplicación en **Safari o Chrome** con conexión a Internet.
2. Tocar **Compartir → Agregar a pantalla de inicio**. Si aparece «Abrir como app web», dejarlo activado.
3. Abrir Gym Tracker desde el nuevo icono, todavía con Internet.
4. En el botón superior **Respaldos y ayuda**, verificar «Disponible sin conexión en este dispositivo» y «Almacenamiento protegido».
5. Para probar: iniciar una sesión, registrar una serie, cerrar la app, activar modo avión y volver a abrirla. Debe ofrecer **Continuar sesión** con los valores registrados.

Safari, Chrome y la app agregada a inicio usan almacenes separados. Conviene instalar antes de empezar a registrar entrenamientos. Si hay datos en Safari, exportarlos desde Safari e importarlos desde la app instalada. La compatibilidad del diseño móvil se prueba en Chrome; la instalación y el ciclo de bloqueo/reapertura deben comprobarse en el iPhone real.

## Datos y respaldos

Los datos se guardan en `localStorage`, bajo `gym-tracker:data`, con `schemaVersion: 2`. Los registros no se envían a GitHub ni a OpenAI. El proveedor de hosting sí recibe las solicitudes normales de los archivos de la web y puede registrar datos técnicos de acceso.

El navegador puede borrar su almacenamiento por limpieza del usuario, falta de espacio o políticas del sistema. **El almacenamiento local no es un respaldo permanente.** Exportar periódicamente desde **Respaldos y ayuda → Exportar respaldo JSON** y guardar el archivo en Archivos, iCloud Drive o Google Drive. Verificar que el archivo se haya guardado: solicitar la descarga no confirma que haya terminado.

Al abrir, la app pide al navegador almacenamiento persistente (`navigator.storage.persist()`), que WebKit suele conceder a las apps instaladas en la pantalla de inicio. Si hay sesiones sin exportar y pasaron 14 días desde el último respaldo, la pantalla principal muestra un recordatorio con un botón para exportar.

El respaldo contiene rutinas, ejercicios, historial, preferencias, últimos valores y sesión pendiente. La importación reemplaza el estado completo después de mostrar el número de rutinas y sesiones y pedir confirmación. Admite hasta 10 MB. No subas respaldos personales al repositorio público.

Un cambio de dominio u origen no traslada automáticamente los datos. Exportar desde la dirección anterior e importar en la nueva. Mantener la dirección publicada para las actualizaciones normales. Otras aplicaciones en el mismo origen web no deben considerarse aisladas por la ruta del proyecto: `localStorage` se comparte por origen.

Los datos corruptos o de una versión de esquema desconocida nunca se restablecen silenciosamente: se ofrece descargar lo conservado o importar un respaldo compatible. Si falla un guardado se muestra un aviso persistente con opción de exportar. No continuar editando desde dos pestañas: se detectan cambios externos y se impide sobreescribir un estado más nuevo.

## Arquitectura y estructura

```
index.html                 Interfaz accesible y metadatos iOS
css/styles.css             Diseño mobile-first
js/defaults.js             Rutinas y fichas iniciales; versiones
js/model.js                Reglas de negocio, snapshots y validación
js/storage.js              Persistencia y detección de conflictos
js/backup.js               Formato de intercambio
js/cardio.js               Duraciones y compatibilidad con minutos anteriores
js/catalog.js              Alternativas e identificadores de ilustraciones
js/media.js                Referencias y procesamiento local de imágenes
js/app.js                  Vistas, eventos, edición y PWA
manifest.webmanifest       Configuración de instalación
sw.js                      Caché versionada del app shell
icons/                     SVG y PNG locales
illustrations/             Esquemas propios de ejercicios y licencia CC0
scripts/                   Servidor local, empaquetado e iconos
tests/                     Pruebas de datos y funcionamiento de la PWA
docs/hosting.md            Comparación y decisión de alojamiento
docs/verification.md       Evidencia y límites de las pruebas
docs/propuesta-mejoras.md  Revisión de la v1 y próximos pasos
.github/workflows/test.yml Pruebas automáticas en cada push y PR
```

Las entidades del modelo son `settings`, `exercises`, `routines`, `sessions`, `activeSession`, `lastValues` e `images`. Las rutinas referencian ejercicios por ID; las sesiones copian la ficha y los objetivos completos del ejercicio y sus alternativas al iniciarse. Cada serie sustituida conserva un snapshot en `performed`. Las sesiones finalizadas no se reconstruyen desde rutinas actuales. Las imágenes propias son assets inmutables; no eliminarlas mientras un snapshot las pueda usar. No reemplazar ni quitar IDs de ilustraciones publicadas: agregar otro ID si cambia una ilustración. Una futura migración a IndexedDB o sincronización remota deberá transformar el esquema en `migrateState`, mantener IDs y respetar los snapshots. No hay servidor ni autenticación propios.

## Desarrollo y pruebas

Requiere Node.js 22 o posterior. No hace falta instalar paquetes.

```sh
node scripts/serve.mjs
# Abrir http://localhost:4173

node --test tests/model.test.js tests/features.test.js tests/pwa.test.js
node scripts/build.mjs
```

También se incluyen los alias `npm start`, `npm test` y `npm run build`, si npm está instalado. El sitio construido queda en `dist/`. `node scripts/icons.mjs` regenera los PNG del icono, sin dependencias.

El Service Worker conserva una versión consistente del sitio. Mientras se desarrolla, los cambios no aparecen hasta actualizar el Service Worker; para cambios de recursos, incrementar su versión de caché. No usar archivos `file://`: se necesita HTTP local o HTTPS.

## Publicación en GitHub Pages

Se utiliza **Deploy from a branch → main → /(root)**. `.nojekyll` evita un procesamiento innecesario. No hace falta un workflow, un token publicado ni un proceso de build remoto. GitHub publica los archivos estáticos después de cada push a main. El workflow **Pruebas** corre las pruebas, verifica que las tres versiones coincidan y prueba el empaquetado en cada push y PR.

Para configurar por CLI, con una cuenta que tenga administración del repositorio:

```sh
gh api --method POST repos/julioblanc81/gym-tracker/pages -f 'source[branch]=main' -f 'source[path]=/'
gh api repos/julioblanc81/gym-tracker/pages
```

Si Pages ya está configurado, usar PATCH en vez de POST para cambiar su configuración. La API informa la URL y el estado. Comprobar que la URL HTTPS abre antes de anunciar el despliegue.

La web y su código son públicos; los entrenamientos guardados permanecen en el dispositivo. El repositorio no contiene historiales reales, credenciales ni respaldos personales.

## Actualizar sin perder datos

1. Exportar un respaldo antes de un cambio importante.
2. Ejecutar las pruebas y `node scripts/build.mjs`.
3. Incrementar `APP_VERSION`, la versión de `package.json` y el identificador `CACHE` de `sw.js` cuando cambien archivos de la app. Si se agregan módulos o archivos necesarios, agregarlos a `ASSETS`.
4. Hacer commit y push a main, sin cambiar dominio/ruta ni `STORAGE_KEY`.
5. Abrir la app con Internet; cuando avise que hay una versión nueva, guardar o cancelar cambios del editor y tocar **Actualizar**. Las series de una sesión en curso ya están guardadas automáticamente. El Service Worker reemplaza solo su caché; nunca borra localStorage.

Para volver a una versión anterior, restaurar sus archivos mediante un nuevo commit y usar un identificador de caché nuevo. No desplegar una versión que no pueda leer el esquema existente. La versión 1.2.0 importa esquemas 1 y 2, y guarda esquema 2. Las migraciones futuras deben implementarse y probarse antes de cambiarlo.

## Límites de la primera versión

- Sin sincronización entre dispositivos, login, videos de ejercicios ni integración con Apple Health.
- El peso admite decimales (coma o punto) y es opcional; el mismo campo se usa para carga adicional en ejercicios por tiempo. Bird dog indica «por lado», configurable en la rutina.
- Esfuerzo opcional de 1 a 10. Las rutinas iniciales son parámetros editables proporcionados en la especificación, no prescripciones ni aumentos automáticos.
- Límites de validación: 100 rutinas, 100 ejercicios por rutina, 20 alternativas por ejercicio, 20 series por variante, 1000 definiciones e imágenes, 20.000 sesiones y 10 MB por archivo importado. El límite real de localStorage puede ser menor; un fallo se informa sin vaciar datos. Las imágenes propias consumen parte de ese espacio; conviene usar las ilustraciones incluidas cuando sirvan.
- El editor de rutinas guarda al tocar **Guardar rutina**; el autoguardado corresponde a la sesión de entrenamiento. Cerrar sin guardar descarta el borrador del editor.
