# Hoja de ruta de Social Hub

**Social Hub — Tu community manager y gestor de redes sociales, directamente en Telegram.**

Creá tus proyectos, enviá tus ideas, aprobá tus publicaciones y distribuí tu contenido. Todo desde una conversación.

## Telegram First, con interfaces ampliables

En 0.1, las operaciones esenciales estarán disponibles desde Telegram: crear, consultar, cambiar y eliminar proyectos, aportar conversaciones, documentos, fotografías, enlaces y notas de voz, generar perfiles editoriales Markdown mediante IA, configurar destinos, generar y revisar publicaciones, distribuirlas y consultar su historial. El usuario trabaja con sus proyectos y contenidos desde la conversación. Los menús ayudan a navegar y la consigna natural inicia el trabajo editorial.

## Principios de producto y desarrollo

- **Zero Install.** El usuario puede usar Social Hub sin instalar una aplicación propia.
- **Telegram First.** Las operaciones esenciales están disponibles en Telegram.
- **AI First.** Los proveedores de IA interpretan información, construyen perfiles y generan contenido.
- **Interface Agnostic.** La lógica del producto se mantiene independiente de la interfaz.
- **Human Approval.** Distribuir requiere aprobación y confirmación explícita del usuario.
- **Free First.** Priorizá alternativas gratuitas y software libre, con activación de facturación solo bajo autorización explícita.
- **Progressive Complexity.** Las funciones avanzadas están disponibles cuando hacen falta y la experiencia cotidiana se mantiene simple.
- **Product First.** Priorizá resultados útiles y observables.
- **Automation First.** Usá fixtures y servicios simulados antes de validar con usuarios.
- **Agent Agnostic y documentación viva.** Conservá decisiones, comandos y resultados en el repositorio para que distintos agentes puedan continuar.
- **Main estable y validación humana.** Trabajá con commits incrementales verificados en `main`. El operador confirma el resultado antes de cerrar cada etapa.

## Organización funcional

| Componente | Responsabilidad |
| --- | --- |
| Capture & Classification | Recepción multimodal e identificación del proyecto. |
| Profile Manager | Creación y administración de perfiles, documentos y referencias editoriales. |
| Editorial Bridge | Generación con proveedores de IA y conservación de la publicación base. |
| Review Hub | Revisión, regeneración, versiones y aprobación. |
| Social Publisher | Selección de destinos, distribución y resultados por destino. |
| Connection Manager | Conexiones y autorizaciones de cada plataforma. |
| Persistence | Perfiles, documentos, publicaciones, versiones y resultados de distribución. |

Esta organización orienta el desarrollo incremental. Los perfiles de referencia del prototipo podrán enriquecerse con ejemplos opcionales. La futura síntesis combina información manual, documentos y ejemplos en un perfil editable que el usuario aprueba.

## Social Hub 0.1 — Experiencia esencial en Telegram

| Hito | Estado |
| --- | --- |
| Infraestructura | Completada |
| Captura multimodal | Completada |
| Clasificación de proyectos | Completada |
| Editorial Bridge | Completado y aprobado |
| Review Hub | Completado y aprobado |
| Automatización conversacional | Completada y aprobada |
| Referencias editoriales por proyecto | Completadas y aprobadas |
| Social Publisher con Telegram | Completado y aprobado en producción |
| PM-01 · Creación conversacional de proyectos | Completado y aprobado en producción |
| PM-02 · Administración inteligente de proyectos | Completado y aprobado en producción en `6d94641` |
| PM-03 · Inteligencia documental y fuentes de referencia | Completado |
| PM-03.1 · Eliminación definitiva, enlaces conversacionales e identidad digital | Validado por el operador en producción en `fbedfb8` |
| PM-03.2 · Proyectos vigentes, exportación Markdown y edición manual del borrador | Completado y aprobado en `308bd02` |

La IA propone y el usuario conserva el control de la publicación. Puede descargar la memoria editorial y reemplazar un borrador por su propio texto sin consumir IA. La distribución sigue requiriendo aprobación y confirmación.

Orden de desarrollo de 0.1

1. Profile Manager, completado.
2. CM-01, Connection Manager para Telegram, completado y aprobado en producción en `93549cb`. Pasaron 91 pruebas automatizadas.
3. CM-02, conexiones autorizadas con Facebook e Instagram, próxima misión pendiente de instrucciones.
4. SP-02, distribución multicanal.
5. PM-04, importación de identidad editorial y publicaciones anteriores desde cuentas conectadas.
6. Conectores adicionales según viabilidad.
7. Validación integral de Social Hub 0.1.

La importación desde cuentas conectadas depende de los permisos y de las modalidades gratuitas de cada plataforma. La investigación web autónoma queda como posible mejora de 0.2.

El 6 de diciembre de 2026 el operador confirmó la primera publicación de Social Hub ante una audiencia real, en el canal de Telegram de Ecoaldea Lamat. Fue el primer uso editorial efectivo fuera de los entornos de prueba. [Validación de Social Publisher](social-publisher.md#validación)

Social Publisher admite como dirección de producto dos modalidades. La **automática** distribuye con APIs oficiales y autorizadas. La **asistida** prepara el texto y los archivos para que el usuario publique manualmente. El orden inicial es Telegram, Facebook, Instagram, WhatsApp y Comunidad de YouTube. La viabilidad, los permisos y las condiciones se verifican al desarrollar cada conector. [Social Publisher](social-publisher.md)

Gemini API Free con `gemini-3.5-flash-lite` sigue como proveedor editorial de 0.1. La generación conserva la procedencia del contenido y el consentimiento del usuario. La distribución usa la versión aprobada y el conector elegido.

## Social Hub 0.2 — Telegram Mini Apps

Arquitectura híbrida con bot conversacional y Mini Apps para gestión gráfica avanzada de perfiles, documentos, referencias y conexiones. Incluye calendario y programación, historial y estadísticas, preferencias y proveedores de IA. Una interfaz web o de escritorio podrá incorporarse sobre la misma lógica modular como canal adicional.

## Social Hub 1.0 — Plataforma comercial multiusuario

Modalidades Free y Premium, proveedores de IA configurables y gestión independiente de usuarios, proyectos, conexiones y credenciales. La posibilidad de usar claves propias, los límites comerciales y la gestión de consumo se evaluarán en esa etapa.
