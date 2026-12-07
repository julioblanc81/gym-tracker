# Decisión de hosting · 7 de diciembre de 2026

Se seleccionó **GitHub Pages** para la primera versión. El repositorio público ya existía con permisos de administración, la app no requiere servidor, y Pages permite una URL HTTPS sin consumo de los créditos de Sites. La arquitectura usa rutas relativas y no depende de APIs específicas del proveedor.

## Comparación

| Aspecto | GitHub Pages | ChatGPT Sites disponible desde Codex |
|---|---|---|
| Acceso y costo | Disponible para repositorios públicos con GitHub Free; sujeto a límites | Herramientas disponibles en esta sesión; Plus tiene un cupo anunciado de 125 créditos de hosting por mes |
| Excedentes | GitHub puede aplicar límites o pedir reducir el uso/migrar | Gratis hasta 31/01/2027; se prevé cobrar excedentes desde 01/02/2027 |
| URL | `https://julioblanc81.github.io/gym-tracker/`, ligada a la cuenta, repo y configuración | URL de un proyecto persistente administrado desde Sites; el proyecto permanece después de terminar el chat |
| Duración | Sin vencimiento temporal de prueba indicado; depende de conservar el repo, Pages y cumplir las condiciones | No se verificó un plazo contractual garantizado; depende de la cuenta, disponibilidad del servicio y condiciones vigentes |
| GitHub y actualizaciones | Publicación directa de main; un push actualiza la web | Gestiona versiones y despliegues ligados a commits; usa su propio repositorio de publicación. Mantener GitHub requeriría sincronizar ambas copias |
| HTTPS | Disponible; la URL final debe verificarse después de configurar | Hosting administrado. No se creó otro sitio para probar una URL ni su configuración de cabeceras |
| Service Worker y PWA | Se sirven archivos estáticos del mismo origen; se implementan y prueban en esta app | El runtime admite sitios estáticos, pero no se verificó Service Worker, caché o instalación iOS sobre una URL concreta de Sites |
| Offline | App shell local cacheado; funcionamiento comprobado al apagar el servidor de desarrollo | Dependería de verificar que el origen y las políticas de la publicación permiten el Service Worker; no se asume por disponer de la herramienta |
| Privacidad y acceso | Web pública; datos personales locales. No hay control de acceso de visitantes en esta configuración | Permite audiencias privadas o públicas según cuenta/workspace. Los registros pueden seguir siendo locales con esta misma arquitectura |
| Actualización y persistencia | El código nunca borra localStorage y mantiene su clave. El navegador puede eliminar datos por otras causas | El mismo principio si el origen permanece idéntico; cambiar el origen requiere exportación/importación |
| Backend futuro | Requiere otro servicio para servidor, autenticación y sincronización | Runtime de servidor y almacenamiento disponibles; implican configuración, costos y un rediseño explícito de privacidad |
| Dependencia del proveedor | Archivos estáticos portables y Git estándar | Archivos estáticos portables; usar datos, identidad o integraciones propias de Sites aumentaría la dependencia |

No se publica simultáneamente en dos proveedores para evitar dividir el historial entre orígenes distintos. Para migrar: exportar desde el origen viejo, publicar el mismo contenido en el nuevo, instalarlo y luego importar el respaldo. No enviar entrenamientos al repositorio.

## Arquitectura definitiva

1. PWA estática con HTML/CSS/ES modules y assets locales.
2. localStorage, esquema explícito, validación, detección de pestañas en conflicto y errores visibles; migraciones futuras sin reseteo silencioso.
3. Snapshots completos por sesión desde el inicio; valores de ejercicios actuales independientes de historia y borrador activo.
4. JSON de intercambio y respaldo manual. IndexedDB se reserva para cuando el volumen o nuevos requisitos lo justifiquen.
5. Service Worker con caché versionada, actualización aceptada desde la interfaz y ninguna operación de borrado de datos personales.
6. GitHub como fuente; Pages desde main y raíz. Sin dependencias ni infraestructura adicionales.

## Plan aplicado

1. Verificar repo y permisos: se encontró solo README; Pages todavía deshabilitado.
2. Evaluar costos, runtime, portabilidad y límites iOS; seleccionar Pages.
3. Implementar modelo/persistencia y las tres pantallas, con los diez ejercicios iniciales.
4. Agregar edición, autoguardado, historial y respaldos validados.
5. Incorporar manifest, iconos, Service Worker y actualización.
6. Probar datos y caché con Node; recorrer flujos en navegador móvil; documentar límites de verificación de iOS real.
7. Publicar, verificar HTTPS y entregar instalación y prueba desde iPhone.

## Fuentes consultadas

- [GitHub Pages: límites y disponibilidad](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): repositorios públicos con Free, ancho de banda con límite orientativo de 100 GB/mes y límites de servicio.
- [Crear GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).
- [Sites: uso y costos](https://learn.chatgpt.com/docs/sites/usage-and-cost): cupo Plus y fechas anunciadas; es una previsión de cobro, no un contrato de permanencia.
- [Sites: gestión y versiones](https://learn.chatgpt.com/docs/sites/managing-a-site): persistencia del proyecto después del chat y publicación asociada a commits.
- [WebKit: política de almacenamiento](https://webkit.org/blog/14403/updates-to-storage-policy/): persistencia de mejor esfuerzo y posibilidad de eliminación por el navegador.
- [WebKit: Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/): agregar a inicio y opción de abrir como app web.
- [WebKit: Safari 17.2](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/): al instalar se copian cookies, no otros tipos de almacenamiento local. No asumir que los datos de Safari aparecen en la app instalada.
