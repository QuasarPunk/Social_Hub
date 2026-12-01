# Hoja de ruta de Social Hub

## Editorial Bridge — Arquitectura oficial

Social Hub es un orquestador de IA y redes sociales. Se ocupa de la recepción multimodal, la identificación del proyecto, la gestión del conocimiento institucional, la comunicación con proveedores de IA, la aprobación humana y la distribución multicanal. La IA interpreta las instrucciones y se ocupa de la creatividad editorial.

El operador aprobó el puente directo con perfiles Markdown sintetizados para Social Hub 0.1. El flujo es captura, identificación del proyecto, perfil Markdown, Gemini y borrador en Telegram. Por defecto se genera una publicación base reutilizable en múltiples destinos. En Review Hub el usuario podrá editar, regenerar, aprobar o descartar antes de distribuir. El desarrollo continúa directamente en `main` con cambios incrementales y verificados. [Editorial Bridge](editorial-drafts.md#editorial-bridge)

Los perfiles actuales son materiales de referencia del prototipo. El futuro constructor inteligente permitirá aportar información manual, documentos de distintos formatos y, de forma opcional, ejemplos de publicaciones. Una IA podrá sintetizarlos en un Markdown editable, reutilizable y versionado, sujeto a aprobación del usuario. Los ejemplos orientan el estilo y la estructura sin convertirse en plantillas ni en hechos que deban repetirse. Rigen Free First, Product First, Agent Agnostic y mínima complejidad técnica.

## Principios de desarrollo

- **Free First.** Priorizá alternativas gratuitas y software libre. Considerá servicios gratuitos remotos y opciones locales según su utilidad, privacidad y calidad.
- **Product First.** Priorizá resultados útiles y observables. Invertí en optimizaciones técnicas cuando resuelvan una necesidad concreta.
- **Agent Agnostic.** Conservá en el repositorio el contexto, las decisiones y las verificaciones que necesitan Codex, OpenCode y otros agentes para continuar.
- **Automation First.** Automatizá las tareas repetibles y usá fixtures y servicios simulados antes de las pruebas reales.
- **Main estable.** Verificá los cambios en una rama de desarrollo antes de integrarlos.
- **Documentación viva.** Actualizá los procedimientos, las decisiones y el traspaso con cada misión.
- **Validación humana real.** Confirmá el resultado con un operador antes de cerrar cada etapa.

## Social Hub 0.1 — Núcleo funcional

| Etapa | Alcance | Estado |
| --- | --- | --- |
| 1. Infraestructura | Docker, Compose, n8n y persistencia | Completada |
| 2. Telegram | Conexión del bot con la infraestructura | Completada |
| 3. Recepción | Captura y almacenamiento de texto, imágenes y audio | Completada |
| 4. Clasificación | Identificación del proyecto y perfil editorial | Completada |
| 5. IA | Generación de borradores con Editorial Bridge | Validada en producción |
| 6. Review Hub | Aprobar, regenerar o descartar desde Telegram con contexto conversacional | Validada por el operador |
| 7. Validación | Flujo integral probado y documentado | Pendiente |

SH-03 usa el Editorial Bridge. La captura multimodal y la mejora editorial conservan sus referencias técnicas históricas 4.1 y 5.1. [Motor editorial](editorial-drafts.md)

El texto natural inicia la generación. Las capturas multimodales cierran automáticamente o mediante botón. La autorización de Gemini es persistente y revocable, y los comandos son opcionales. La edición manual directa queda prevista para escritorio. Social Publisher espera la última prueba editorial con los perfiles de Lamat y QuasarPunk enriquecidos con referencias de estilo.

El proveedor debe entender instrucciones naturales, usar la identidad, misión, valores y voz de cada perfil y producir publicaciones creativas, fieles y aprovechables con mínima intervención. La calidad percibida por el operador es un criterio obligatorio de aceptación.

### Estrategia de IA

- Gemini API Free con `gemini-3.5-flash-lite` es el proveedor editorial de Social Hub 0.1. El contrato editorial y la lógica de negocio permanecen independientes del proveedor.
- Gestioná cuotas, errores y tiempos de espera, y registrá la procedencia de cada borrador. Cualquier cambio hacia un proveedor pago debe ser explícito. Activar facturación o consumir servicios pagos requiere autorización explícita.
- Documentá las condiciones de privacidad y el tratamiento del contenido de cada proveedor antes de enviarle materiales. Durante la evaluación de Gemini se usan fixtures.
- OpenAI API y otros modelos premium quedan como opciones para futuras versiones. [Evaluación de Gemini](editorial-drafts.md#evaluación-independiente-de-gemini-api)
- Como mejora futura, diseñar consentimiento persistente y revocable para procesamiento externo, con alcance explícito y sin repetir la autorización en cada captura cubierta.

## Social Hub 0.2 — Aplicación de escritorio

Objetivo posterior: aplicación instalable para Windows con ejecutable y panel de administración.

- Configuración del usuario.
- Alta, edición y eliminación de perfiles, con descripción, identidad, audiencia y contexto de cada proyecto.
- Redes sociales asociadas a cada perfil, preferencias y restricciones editoriales.
- Administración de proveedores de IA y credenciales.
- Historial de capturas y borradores.
- Estado de los servicios y acceso directo al bot de Telegram.

React, TypeScript y Tauri son candidatos. La arquitectura definitiva y el empaquetado, la instalación y la administración del backend, Docker y n8n se evaluarán más adelante.

## Social Hub 1.0 — Producto distribuible

- Modalidad Free con cuotas y funciones limitadas.
- Modalidad Premium con mayores capacidades y modelos avanzados.
- Modalidad BYOK para usar claves API aportadas por el usuario.
- Gestión de consumo y cuotas.
- Publicación programada y automatización avanzada.
- Aislamiento de usuarios, perfiles y credenciales.
- Revisión de licencias y condiciones comerciales de dependencias y proveedores.

Los límites, precios y funcionalidades comerciales quedan por definir. La interfaz de escritorio y el sistema comercial quedan fuera de la implementación de 0.1.
