# Hoja de ruta de Social Hub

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
| 5. IA | Generación de publicaciones y borradores | En desarrollo |
| 6. Aprobación | Aprobar, corregir o descartar desde Telegram | Pendiente de autorización |
| 7. Validación | Flujo integral probado y documentado | Pendiente |

SH-03 tiene una implementación previa validada en desarrollo. La Etapa 5 sigue abierta mientras se evalúa la calidad editorial y se espera la aprobación humana. La captura multimodal y la mejora editorial conservan sus referencias técnicas históricas 4.1 y 5.1. [Motor editorial](editorial-drafts.md)

### Estrategia de IA

- Gemini API Free con `gemini-3.5-flash-lite` es el proveedor editorial principal de Social Hub 0.1 y fue validado en Telegram de desarrollo. El cierre de la Etapa 5 espera la validación humana en el bot de producción.
- Ollama queda como alternativa local. El contrato editorial y la lógica de negocio deben permanecer independientes del proveedor.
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
