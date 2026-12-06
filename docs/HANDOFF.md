# Traspaso de Social Hub 0.1

## CM-01 — Conexiones de Telegram

- **Aprobación humana.** El operador aprobó CM-01 en producción en `93549cb` y confirmó el funcionamiento de Connection Manager y Social Publisher. El 6 de diciembre de 2026, Social Hub realizó su primera publicación ante una audiencia real en el canal de Telegram de Ecoaldea Lamat. Este fue su primer uso editorial efectivo fuera de los entornos de prueba.
- **Redes y destinos** administra grupos y canales desde el chat privado. El selector nativo y el enlace de grupo usan el polling del relay existente. Al confirmar se vuelve a verificar el rol del operador y los permisos de publicación. Las notificaciones de membresía actualizan pérdidas de permiso sin crear asociaciones. Consultar, renombrar y desconectar usan el contrato privado de destinos. Desarrollo tiene su propio archivo de destinos en el volumen editorial.
- Social Publisher comprueba permisos antes de enviar y permite volver a la publicación aprobada después de conectar un destino. Se conservan las fotos de la captura, la confirmación explícita, la deduplicación y los recibos. Desconectar retira solo la asociación del proyecto. Cada operación de conexión funciona sin inferencia de IA.
- Pasaron 91 pruebas de Node.js. Se verificaron selección de grupo y canal, autorización, duplicados, permisos, cambio de nombre, asociaciones compartidas, reinicio, el flujo de publicación aprobada con fotos y el enrutamiento de conexiones por un solo polling. Todo envío en la suite usó Telegram simulado.
- Pasó el smoke aislado de n8n 2.48.6 con SH-01/02/03. El despliegue con `scripts/start-telegram-main.ps1` confirmó el polling oficial, preservó la huella de `destinations.json` y comprobó por API los permisos del chat que comparten las dos asociaciones anteriores. La imagen anterior se conserva como `social-hub-main-relay:pre-cm01`. CM-02 es la próxima misión y queda pendiente de nuevas instrucciones. [Operación y validación](connection-manager.md)

## Cierre oficial de Profile Manager

- El operador aprobó PM-01, PM-02, PM-03, PM-03.1 y PM-03.2 hasta `308bd02`. El alcance incluye creación, administración, versiones, biblioteca de referencias, eliminación definitiva, referencias web, importación asistida de estilo, exportación Markdown y edición manual de publicaciones.
- Instagram y Facebook requieren materiales aportados para importar estilo en 0.1. La recuperación directa de publicaciones depende del acceso y los permisos de cada plataforma. Se omite PM-03.3 Social Discovery. La investigación web autónoma queda como posible mejora de 0.2. PM-04 priorizará cuentas conectadas.
- Siguiente misión, CM-01 para Telegram. Luego se prevén CM-02 para Facebook e Instagram, SP-02, PM-04, conectores adicionales y validación integral de 0.1.

## PM-03.2 — Proyectos vigentes y revisión humana

- El operador validó PM-03.1 en `fbedfb8`. PM-03.2 retiró el menú y modelo de archivado. La migración de arranque reutiliza la purga de PM-03.1 solo para registros administrados heredados con `profile.active === false`. Se comprobó la purga con datos ficticios. El inventario de producción encontró cero archivados y la huella de proyectos vigentes y del overlay coincidió antes y después de recrear el relay oficial.
- Profile Manager envía la propuesta o memoria aprobada como documento Markdown multipart en privado. La propuesta pertenece al autor de la sesión, los proyectos nuevos registran propietario y los anteriores sin propietario mantienen el acceso de instancia. [Descarga](profile-manager.md#descargar-el-perfil-editorial)
- Review Hub ofrece edición manual sin Gemini. El texto exacto se guarda como otra versión con procedencia y autor. Se mantienen la aprobación, fotos opcionales y confirmación separada de Publisher. [Edición manual](review-hub.md)
- Pasaron 89 pruebas con `node --test tests/*.test.cjs`. Cubren exportación byte a byte y por versión, control de acceso, migración con recursos compartidos y publicación simulada de una edición superior a 256 caracteres con fotografías. Pasó el smoke aislado de n8n 2.48.6 para SH-01/02/03 y el chequeo de producción confirmó polling, rutas internas, transcriptor y Gemini. Se conservó la imagen `social-hub-main-relay:pre-pm032`. La comprobación real de descarga y edición en Telegram corresponde a la aprobación final del operador. Profile Manager permanece abierto y Connection Manager queda pendiente.

## PM-03.1 — Eliminación e identidad digital

- PM-03 sigue abierto tras las primeras pruebas humanas. Se reemplazó el archivado por eliminación definitiva con confirmación. Los archivados de PM-02 se conservan hasta que el operador confirme eliminarlos. El relay elimina datos locales y asociaciones de destino, preserva recursos compartidos y deja intactas las publicaciones enviadas. Un marcador sin contenido impide que reaparezcan los perfiles base borrados y permite completar una eliminación interrumpida al reiniciar. Una nueva creación con el mismo ID recibe otra identidad para sus botones.
- El problema de enlaces estaba en el reconocimiento del mensaje completo. Ahora las entidades de Telegram y los enlaces en texto permiten mezclar URLs, instrucciones y archivos. Fallos de páginas o plataformas dejan continuar el análisis. Para estilo, Gemini recibe solo las fuentes autorizadas y propone ejemplos originales.
- La prueba de red desde la imagen del relay recuperó una página pública real y una publicación pública individual mediante X oEmbed. Instagram, Facebook y perfiles completos de X usan capturas, texto o archivos aportados. Connection Manager podrá agregar importación con conexiones autorizadas. [Compatibilidad y validación](profile-manager.md#pm-031--importar-identidad-digital)
- Pasaron 87 pruebas de Node.js y el smoke aislado de n8n 2.48.6 para SH-01/02/03. En contenedores desechables se verificó el flujo de una URL pública real con instrucciones mediante Telegram simulado, y se usó Gemini Free con una captura y texto ficticios para verificar síntesis, aprobación y generación. Las pruebas destructivas usaron proyectos ficticios y comprobaron conservación de recursos compartidos, borrado de archivos y reutilización del ID.
- Se desplegó en el relay de `@YourSocialHub_bot` con `scripts/start-telegram-main.ps1`. El chequeo `scripts/check-telegram-dev.cjs` confirmó polling, SH-01/02/03, transcriptor y Gemini. Las huellas de los perfiles y destinos coincidieron antes y después del cambio de montaje. La interacción real desde Telegram queda para la validación humana de PM-03.
- El overlay privado de perfiles permite escritura al relay para eliminar Markdown y desvincular destinos. La imagen `social-hub-main-relay:pre-pm031` sirve para una reversión antes del primer borrado. Después de borrar, la imagen previa carece de soporte para los marcadores de eliminación. Conservá la versión compatible y gestioná los respaldos por separado.

## PM-03 — Inteligencia documental y referencias

- El operador aprobó PM-02 en producción en `6d94641`. PM-03 quedó desplegado en el relay de `@YourSocialHub_bot` y espera validación humana. Connection Manager queda pendiente de esa aprobación.
- La biblioteca mantiene originales, estados y texto extraído en `/data/alt-drafts/profile-references`. Las referencias de creación se vinculan al proyecto al aprobarlo. Las actualizaciones de proyectos activos usan la propuesta, las correcciones y las versiones de PM-02. Eliminar una referencia la retira de la biblioteca y conserva el archivo local y el perfil aprobado. Editorial Bridge sigue recibiendo el Markdown vigente.
- Pasaron 85 pruebas con `node --test tests/*.test.cjs`. La integración simulada verificó creación con PDF y Markdown, permiso revocable, selección de referencias, enriquecimiento, aprobación, borrador con perfil actualizado, cancelación y recarga. El smoke aislado de n8n 2.48.6 verificó SH-01/02/03, captura y clasificación con Telegram simulado.
- En contenedores efímeros, Gemini Free `gemini-3.5-flash-lite` extrajo marcadores de un PDF textual, un PDF escaneado, un PNG y un JPEG ficticios. También sintetizó el dato de un DOCX y la preferencia estilística de un Markdown. Se comprobó lectura de TXT y Markdown UTF-8, extracción local DOCX, una página pública y transcripción local de voz en WAV y OGG/Opus. Estas son pruebas técnicas. Las conversaciones reales de PM-03 quedan a cargo de la validación del operador. [Formatos y recorrido de validación](profile-manager.md#pm-03--referencias-de-proyecto)
- El despliegue recreó solo el relay con `scripts/start-telegram-main.ps1`. Las huellas de los perfiles locales y administrados coincidieron antes y después. El chequeo `scripts/check-telegram-dev.cjs` desde el relay confirmó polling, n8n, SH-01/02/03, transcriptor y acceso a Gemini. Para volver a PM-02, etiquetá `social-hub-main-relay:pre-pm03` como `social_hub-telegram-relay:latest` y volvé a ejecutar el script de arranque sin eliminar volúmenes.

## PM-02 — Administración inteligente

- El operador aprobó PM-01 en producción en `dec4eb9` tras crear dos proyectos reales. Se adelantó la administración del ciclo de vida a PM-02. PM-03 queda para inteligencia documental y fuentes de referencia.
- Mis proyectos permite consultar Markdown, editar mediante instrucciones naturales, guardar, recuperar versiones y archivar o restaurar proyectos. Gemini propone reemplazos puntuales verificados por ancla y cambios de metadatos editoriales. Guardar preserva el ID y crea una versión. Las propuestas sucesivas mantienen el contexto y la cancelación protege el perfil vigente.
- Archivar quita el proyecto del catálogo y bloquea nuevas generaciones y envíos. Las versiones, destinos, borradores y resultados se conservan. Los proyectos administrados se cargan desde el mismo volumen al reiniciar y prevalecen sobre el catálogo base cuando hay una versión administrada. [Procedimiento y almacenamiento](profile-manager.md)
- Pasaron 83 pruebas de Node.js y el smoke aislado de n8n 2.48.6. Una integración con datos ficticios, Telegram simulado y Gemini real verificó dos ediciones consecutivas, generación con el perfil actualizado, recarga y archivado recuperable. El perfil de prueba se guardó en un contenedor desechable.
- Se recreó solo el relay oficial. Se verificaron el polling, las rutas internas y la integridad de los dos perfiles administrados mediante SHA-256 antes y después del despliegue. Se conservó la imagen `social-hub-main-relay:pre-pm02` para reversión. El operador aprobó PM-02 en producción.

## PM-01 — Fundamentos de Profile Manager

- `/start` y `/menu` abren Crear publicación y Mis proyectos. El flujo textual guarda nombre, contexto, preferencias opcionales y correcciones. Gemini propone Markdown y un resumen. El proyecto entra en el catálogo únicamente después de **Aprobar y crear proyecto**. Las consignas directas siguen disponibles.
- La configuración, la memoria editorial y los aportes originales se guardan por separado dentro de un registro atómico por proyecto en el volumen editorial. El catálogo se actualiza en memoria y se recarga del volumen al iniciar. Las conversaciones también persisten. Se conservaron Lamat, QuasarPunk y Bitácora. [Procedimiento y respaldo](profile-manager.md)
- Pasaron 82 pruebas de Node.js y el smoke aislado de n8n 2.48.6. Con Telegram simulado y Gemini real, un contenedor desechable verificó menú, creación, regeneración, aprobación, recarga del catálogo y generación de un borrador desde el perfil nuevo. Los datos de prueba fueron ficticios y efímeros.
- El despliegue recreó solo el relay oficial. La imagen de reversión se conserva como `social-hub-main-relay:pre-pm01`. El operador confirmó la creación conversacional en producción.

## Alta del primer destino privado

- Se comprobó que el relay oficial estaba activo y no se encontró el identificador del destino en los logs ni en capturas, sesiones o recibos. El polling solo deriva a captura los mensajes de chats ya autorizados.
- Se ejecutó `scripts/configure-telegram-destination.cjs` con el enlace que aportó el operador. Telegram confirmó la identidad del grupo privado y los permisos de publicación del bot. Social Publisher reconoció el destino activo para Lamat y QuasarPunk. La configuración real quedó en el archivo local fuera de Git. El asistente se conserva para futura reutilización en Connection Manager. [Procedimiento](social-publisher.md#conectar-un-destino-privado-de-prueba)

## Social Publisher con Telegram

- El operador aprobó la gestión editorial, el flujo conversacional y las referencias de estilo. Telegram First y Zero Install orientan las operaciones esenciales de 0.1. Las Mini Apps quedan para 0.2 y la plataforma comercial multiusuario para 1.0. [Dirección de producto](ROADMAP.md)
- En el bot oficial, aprobar congela la versión y abre el menú de destinos. El usuario selecciona y confirma por separado. La distribución usa texto exacto y, si se activa **Incluir fotos**, reutiliza los archivos de foto del bot. El envío no consulta a Gemini. Los recibos por destino persisten en `/data/alt-drafts/publisher`. Los reintentos saltan partes aceptadas y destinos inciertos.
- Pasaron 81 pruebas de Node.js y el smoke aislado de n8n 2.48.6. Se recreó solo el relay oficial con `scripts/start-telegram-main.ps1`. Se verificaron polling, receptor único, SH-01/02/03 y volumen de historial. La imagen previa quedó disponible como `social-hub-main-relay:pre-publisher`. La validación no envió mensajes a destinos reales.
- Validación humana confirmada: el operador aprobó el circuito editorial y de publicación en producción tras distribuir publicaciones en el grupo privado de pruebas. Confirmó excelente calidad editorial, respuesta percibida rápida y una experiencia conversacional satisfactoria. La latencia no se midió en esta prueba y el operador no desglosó qué formatos publicó.
- Próxima etapa: Profile Manager conversacional. Connection Manager, los demás conectores y los modos asistidos siguen pendientes. [Validación](social-publisher.md#validación)

## Referencias de estilo en los perfiles activos

- El operador aprobó mediante pruebas humanas la calidad editorial, Review Hub y el flujo conversacional. Antes de Social Publisher, se anexaron tres ejemplos a cada perfil Markdown activo de Ecoaldea Lamat y QuasarPunk. Son referencias de estilo y formato, sin valor como plantillas ni como hechos. El perfil indica que prevalece la consigna explícita.
- Los ejemplos y perfiles permanecen en el directorio local de perfiles, fuera de Git. El contenido previo de ambos archivos se conservó byte a byte. Los documentos originales y Bitácora quedaron intactos.
- Los SHA-256 de los dos perfiles locales coincidieron con los archivos del montaje de solo lectura del bot oficial. Una comprobación con el puente ejecutado en el relay verificó que los tres ejemplos por proyecto llegan al proveedor simulado. El polling y las rutas internas respondieron. El cambio se lee en la próxima generación sin reinicio.
- El constructor inteligente de perfiles podrá incluir ejemplos de publicaciones como entrada opcional. Próximo paso: última prueba editorial del operador en el bot oficial. Social Publisher queda pendiente de esa validación.

## Telegram conversacional y regeneración contextual

- Una consigna de texto sin captura abierta se sella para generación inmediata. Fotos o audios abren la agrupación multimodal y ofrecen **Generar publicación** además del cierre automático. Una clasificación ambigua reanuda la generación al seleccionar el proyecto. Se conservaron los comandos para control manual y recuperación.
- Review Hub muestra Aprobar, Regenerar y Descartar. El texto enviado mientras existe una corrección pendiente se dirige a esa revisión. `/cancelar` libera la conversación para una publicación nueva. La regeneración con `bridge-1.2` incluye consigna original, transcripciones, versión vigente e historial de instrucciones. El prompt preserva lo que el usuario no pidió modificar y evita citas o atribuciones sin fuente. Los botones antiguos y las decisiones cerradas siguen protegidos.
- El permiso para Gemini API Free se guarda por usuario en el volumen editorial. `/ia`, `/ia activar` y `/ia desactivar` permiten consultar, activar o revocar. Las instrucciones antiguas que el relay anterior no guardó no se pueden recuperar a partir del historial de texto. [Flujo y almacenamiento](review-hub.md)
- Pasaron 77 pruebas de Node.js y el smoke aislado de n8n 2.48.6, incluido el transporte del botón de cierre multimodal. En el relay oficial, una prueba ficticia con Gemini real y Telegram simulado conservó las 12 líneas numeradas idénticas tras dos regeneraciones y mantuvo el agregado anterior. El despliegue recreó solo el relay, verificó polling y rutas internas e inicializó el permiso del único usuario privado autorizado sin registrar su identificador. La imagen de reversión se conserva como `social-hub-main-relay:pre-conversational-ux`.
- El operador aprobó el flujo mediante pruebas humanas. Social Publisher continúa pendiente de la última prueba editorial con las referencias de estilo.

## Review Hub operativo en el bot oficial

- El operador validó el Editorial Bridge en producción y dio por concluida la etapa editorial. Autorizó Review Hub sobre `main`. El relay oficial muestra las cuatro acciones sobre cada borrador base. La edición guarda el texto literal. La regeneración usa perfil, versión vigente e instrucciones de cambio. La aprobación y el descarte cierran la revisión, sin distribución.
- Cada acción verifica autor, captura y versión. El lote original queda intacto y el directorio `/data/alt-drafts/review` conserva versiones, solicitudes de respuesta y decisiones. El despliegue recreó solo el relay. Se preservó la imagen local `social-hub-main-relay:pre-review-hub` para reversión y se conservaron volúmenes y workflows publicados. [Review Hub](review-hub.md)
- Pasaron 75 pruebas de Node.js y el smoke aislado de SH-01/02/03 con n8n 2.48.6. El chequeo del relay principal confirmó polling, conectividad interna, perfiles y Gemini. Una regeneración ficticia en almacenamiento efímero verificó Gemini real, versión persistida y teclado renovado con Telegram simulado.
- Próximo paso: el operador verifica las cuatro acciones en `@YourSocialHub_bot`. Después de validar Review Hub, simplificar Telegram con apertura automática de capturas, consentimiento de IA persistente y configurable en vez de la línea temporal, cierre automático o mediante botón y generación automática de borradores. Los comandos seguirán como herramientas opcionales. Los conectores de distribución quedan pendientes.

## Editorial Bridge oficial en producción

- El operador aprobó la calidad editorial con pruebas reales de Ecoaldea Lamat y QuasarPunk en Telegram. `dev/social-hub-alt` se integró en `main`. El desarrollo sigue directamente en `main` con commits incrementales y verificados.
- El bridge es la única ruta editorial que inicia el relay. Producción y desarrollo comparten el overlay de perfiles Markdown locales en solo lectura y la clave Gemini por DPAPI. El prompt `bridge-1.1` pide una publicación base publicable de unas 100 palabras, con título y párrafos legibles, y respeta primero las instrucciones explícitas. La salida de Gemini se conserva íntegra.
- Se reconstruyeron las imágenes y se recreó el relay oficial con `scripts/start-telegram-main.ps1`. Se verificó un único receptor, polling efectivo, autenticación interna, transcriptor, acceso a ambos perfiles y Gemini. Los dos borradores previos conservaron el SHA-256 agregado. La imagen de reversión conserva la etiqueta local `social-hub-main-relay:pre-editorial-bridge`. Los workflows de n8n 2.48.6 se conservaron publicados.
- Pasaron 73 pruebas de Node.js y el smoke test aislado de n8n. Un fixture local de Lamat procesado con Gemini desde el relay oficial generó `DRAFT`, una copia base de 103 palabras, sin encabezados Markdown ni asteriscos de negrita, en 1596 ms y con 1687 tokens. La prueba usó almacenamiento efímero. [Despliegue y reversión](editorial-drafts.md#despliegue-y-reversión-del-puente)
- Próxima etapa prevista: Review Hub para editar, regenerar, aprobar o descartar borradores antes de distribuir. Esperá autorización explícita para empezarla.

## Registro histórico del Editorial Bridge en desarrollo

- El operador eligió B. En `dev/social-hub-alt`, basado en `main` e incorporando `docs/editorial-quality-review`, el puente usa texto original y transcripciones de la captura clasificada, un Markdown por proyecto y `gemini-3.5-flash-lite`. La captura y el catálogo JSON siguen a cargo de la identificación. El puente envía solo texto con autorización por captura y conserva íntegra la salida, incluida la separación en párrafos, emojis y hashtags.
- Los perfiles locales se montan en solo lectura desde `%LOCALAPPDATA%/SocialHub/alt-editorial-profiles`. `lamat.md` es la síntesis B (6007 bytes). `quasarpunk.md` se sintetizó una vez con Gemini a partir de secciones aptas para difusión (7984 bytes, 3037 tokens de entrada y 1736 de salida). Originales, perfiles y respuestas de prueba permanecen fuera de Git.
- El prototipo guardaba un borrador base por captura en `editorial_alt_drafts`, incluso si el texto contenía varias publicaciones solicitadas. `/borrador` devolvía la copia persistida y la dividía solo para el transporte por Telegram. Los workflows de n8n 2.48.6 conservaron sus exportaciones.
- Pasaron 73 pruebas de Node.js y el smoke aislado de SH-01/02/03 con n8n 2.48.6. El arranque `scripts/start-telegram-dev.ps1 -Bridge -Polling` verificó polling y conexión Gemini. Un fixture ficticio de QuasarPunk ejecutado en almacenamiento efímero con Gemini real y Telegram simulado persistió `DRAFT` y entregó la copia exacta en 2510 ms con 2031 tokens.
- El operador probó Lamat y QuasarPunk y aprobó la calidad. [Configuración y reversión](editorial-drafts.md#editorial-bridge)

## Social Hub Alt — Validación breve de arquitectura

- El 30 de noviembre de 2026 el operador autorizó A/B/C con material apto para difusión. Se usó una copia de 19 561 bytes con identidad, misión y visión, ética, áreas de trabajo, trayectoria pública, formación universitaria y divulgación radial. Se excluyeron los datos nominales, registrales y de planificación interna. Los originales de 95 514 y 33 693 bytes quedaron intactos. La copia y la síntesis de 6007 bytes están en `%LOCALAPPDATA%/SocialHub/alt-editorial-20261130/`. Los textos generados y la consigna del experimento quedan en ese directorio privado.
- Con `gemini-3.5-flash-lite` y la misma consigna, A consumió 3995/633 tokens de entrada/salida en 3382 ms. B consumió 1418/667 en 3065 ms, más una síntesis única de 4031/1351 en 5760 ms. A y B usaron `v1beta/models/{model}:generateContent`, texto libre y parámetros por defecto, sin ajustes de SH-03.
- En C, el primer intento con `generateContent` indexó y generó, pero informó cero fragmentos recuperados. La única comprobación adicional usó `v1beta/interactions` con revisión `2026-05-20`, la misma consigna y una instrucción de consultar File Search. Con `gemini-embedding-2` la indexación tardó 6644 ms y la generación tardó 5034 ms. Se registraron 93 tokens de entrada, 2020 de herramienta, 621 de salida y seis anotaciones. Ambos almacenes experimentales se eliminaron con HTTP 200 y se verificaron con GET 404. La indexación y la recuperación funcionaron con la credencial del proyecto Free, sin activar facturación.
- Recomendación para la evaluación humana: conservar A como referencia de fidelidad y usar B como candidato operativo. B reduce un 64,5 % los tokens de entrada por publicación y permite revisar el perfil antes de reutilizarlo. C recuperó contexto, pero agregó indexación, latencia, limpieza y dependencia de invocación. A, B y C requieren revisar convocatoria y contexto de la foto antes de publicar. B reforzó una vinculación entre la plantación y la formación universitaria que la consigna no confirmó. Esperá la elección del operador antes de implementar.

- El operador obtuvo buena calidad en Google AI Studio con `gemini-3.5-flash-lite` y un documento institucional. Se suspenden los cambios en SH-03. La hipótesis a validar es que un puente directo envíe la consigna íntegra y el contexto institucional autorizado, y devuelva el texto del proveedor.
- Se inspeccionaron localmente dos Markdown UTF-8 de doble sufijo `.md.md`, con encabezados, listas y tablas. El de Ecoaldea Lamat tiene 95 514 bytes y 103 encabezados. El de QuasarPunk tiene 33 693 bytes y 38 encabezados. Sus blobs exactos no aparecieron en el historial Git alcanzable por las referencias actualizadas y `PERFILES/` está excluido localmente. Originales y derivados se mantienen fuera de Git.
- Antes de A, B y cualquier carga en C, esperá autorización expresa y revisá localmente el material. Gemini API Free puede usar entradas y salidas para mejorar productos y permitir revisión humana. Excluí información reservada, datos sensibles y credenciales. Si el original contiene material excluido, usá únicamente una copia saneada autorizada y registrá el alcance. [Condiciones de Gemini](https://ai.google.dev/gemini-api/terms)
- La credencial DPAPI devolvió HTTP 200 al consultar `models/gemini-3.5-flash-lite` y al listar `fileSearchStores?pageSize=1`. Esto verifica acceso al catálogo y a la API de almacenes. Quedan pendientes la indexación y la recuperación con esta cuenta. Google documenta compatibilidad con el modelo y 1 GB para el nivel gratuito. La indexación sigue la tarifa del modelo de embeddings y el contexto recuperado consume tokens. Un almacén debe eliminarse al terminar porque lo indexado persiste. [File Search](https://ai.google.dev/gemini-api/docs/file-search)
- Usá `generateContent` con una solicitud por opción y la consigna original. Para A, adjuntá el contexto autorizado completo como texto. Para B, sintetizá primero en Markdown, guardá el derivado fuera de Git y pasá solo ese contexto para redactar. Dejá los ajustes de generación por defecto y registrá modelo efectivo, tokens, latencia y fidelidad. El puente y la eventual implementación de File Search requieren aprobación de resultados.

## Revisión de calidad editorial posterior al despliegue

- El operador confirmó el flujo funcional en producción y todavía no aprobó su calidad editorial. La Etapa 5 sigue abierta. La próxima intervención en la implementación requiere su aprobación.
- Se comparó una sola solicitud ficticia de Ecoaldea Lamat sobre una reunión con docentes de la escuela 2, con pedido natural de título y emojis sobre educación pública y permacultura. Las tres variantes usaron `gemini-3.5-flash-lite`. A recibió el mensaje íntegro sin prompt de sistema y tardó 2121 ms con 339 tokens. B recibió el mensaje íntegro, el perfil completo y el prompt breve de community manager, 1994 ms y 880 tokens. C ejecutó el motor vigente de SH-03 en `/dev/shm` en el relay de desarrollo con la marca externa autorizada, 2002 ms y 1094 tokens para Instagram y Facebook. Se inspeccionó únicamente el JSON del fixture.
- A y B produjeron títulos, emojis y más desarrollo. A introdujo un supuesto primer paso de colaboración y B una mateada y una conversación específica. C conservó el hecho, produjo una redacción más abstracta y guardó una versión sin los emojis ni hashtags que sí estaban en la respuesta de Gemini. El título ya venía en la misma línea del párrafo.
- En C el mensaje íntegro no llegó a Gemini. El parser separó la reunión como único fragmento, el tema como tópico y el pedido de título y emojis como directiva. `instructions` quedó vacío y `inline_emojis=false`. La proyección del perfil incluyó voz, misión, valores y audiencia general, pero excluyó descripción de identidad, segmentos, temas editoriales y la configuración completa de plataformas. El motor informó 650 caracteres para Instagram y validó 600 tras saneamiento. Aplicó `maxItems=1` para referencias, generó dos destinos en JSON y usó 4096 tokens máximos de salida, sin fijar temperatura ni top-p. La copia de Instagram pasó de 620 a 574 caracteres con advertencias por emojis y hashtags omitidos.
- La evidencia confirma pérdida de una preferencia explícita en este caso. Una ejecución por variante no aísla el aporte del prompt, del perfil y de la estructura de salida a la calidad percibida. La siguiente evaluación, si se autoriza, deberá preservar la intención natural y el contexto editorial, comprobar fidelidad factual y someter los resultados a revisión humana.
- Como candidato alternativo, `gemini-3.5-flash` tiene nivel gratuito publicado. La consulta autenticada de metadatos devolvió HTTP 200 y anunció `generateContent`. La prueba mínima de generación agotó el tiempo de espera. `gemini-3.8-flash` también tiene nivel gratuito publicado y devolvió HTTP 503 en las dos sondas. La disponibilidad efectiva de generación quedó sin verificar. [Precios oficiales](https://ai.google.dev/gemini-api/docs/pricing)

## Consolidación de la Etapa 5

- El operador aprobó la calidad de Gemini en el bot de desarrollo. La auditoría encontró un único lote coincidente con la captura clasificada de pulsadores y rebote. Persistió dos entradas `DRAFT`, sin hashtags ni emojis, con proveedor Gemini, modelo `gemini-3.5-flash-lite`, procedencia `model`, un intento, 2161 ms, 774 tokens de entrada y 376 de salida. El lote carece de metadatos de publicación.
- Pasaron 71 regresiones de Node.js y el smoke test de n8n 2.48.6 con Telegram, nota de voz y transcriptor simulados. `tests/gemini-editorial-smoke.cjs --voice-only`, ejecutado por stdin en el relay de desarrollo, confirmó que el modelo real incorporó en ambos borradores los estados HIGH y LOW presentes solo en la transcripción ficticia. El lote tardó 1260 ms y consumió 1029 tokens. Solo se envió texto.
- Se integró la consolidación en `main` y se desplegó el relay principal con Gemini. Se verificaron el respaldo previo de SQLite, sesiones y materiales y los SHA-256 de los 44 archivos históricos antes y después del despliegue. La imagen anterior quedó etiquetada localmente como `social-hub-main-relay:pre-gemini`. [Respaldo y reversión](editorial-drafts.md#producción-y-reversión)
- Producción quedó con SH-01, SH-02 integrado y SH-03 publicados en n8n 2.48.6, un único relay activo, polling efectivo y Ollama detenido. La comprobación autenticada de SH-03 alcanzó al relay con un ID ficticio inexistente. El fixture de voz ejecutado en `/dev/shm` del relay principal devolvió dos borradores, 2422 ms y 1058 tokens. Solo se envió texto ficticio. El registro del webhook demoró más que readiness; el chequeo ahora espera el registro de las rutas.
- El cierre requiere la validación del operador en `@YourSocialHub_bot` con material ficticio. La Etapa 6 queda pendiente.

## Etapa 5 — Gemini integrado en desarrollo

- El operador confirmó en Telegram la recuperación de recepción y clasificación y autorizó integrar Gemini desde `ec1aab9`. SH-03 usa ahora `gemini-3.5-flash-lite`, prompt 4.0 y perfil QuasarPunk 4 para capturas nuevas. El contrato `DRAFT` conserva los tres modos y registra procedencia, modelo, latencia y tokens disponibles. Ollama queda como alternativa explícita.
- Se importó y publicó SH-03 en n8n 2.48.6 conservando SH-01/02 publicados. El chequeo diario verificó SH-01 → SH-02 con un fixture rechazado por autorización y SH-03 alcanzó al relay con Header Auth ante un ID ficticio inexistente. El polling real de desarrollo quedó activo y Ollama detenido. La clave DPAPI se entregó como secreto de Compose sin incorporarla al entorno del servicio.
- Pasaron 71 pruebas de Node.js y el smoke test aislado de n8n 2.48.6. El smoke real de Gemini ejecutó tres fixtures en `/dev/shm`, con texto y transcripciones ficticias. Devolvió seis borradores para Instagram y Facebook, persistencia idempotente y cero advertencias. Resultados por modo en ms y tokens informados: documental 2407 y 1036, generativo 4981 y 1086 con un reintento, mixto 2290 y 1104.
- El operador completó la validación de calidad en desarrollo. [Procedimiento y ejemplo](editorial-drafts.md#validación-en-desarrollo)

## Incidencia de recepción real en desarrollo

- El polling del bot de pruebas estaba activo. El relay reintentaba actualizaciones del chat autorizado y n8n 2.48.6 devolvía 404 porque la ruta interna de SH-01 no estaba registrada. La instancia tenía dos borradores sin publicar: SH-01 y SH-02. La entrega fallaba antes de la captura y el envío de respuestas.
- Se publicaron los dos borradores existentes con `n8n publish:workflow --id`, primero SH-02 y después SH-01, y se reinició solo n8n de desarrollo. Se conservaron los montajes y la configuración de los workflows. La ruta devolvió 403 sin credencial y `IGNORED` con Header Auth y un chat ficticio ajeno a la lista. [Procedimiento](development-workflow.md#arranque-diario-de-los-entornos)
- Tras publicar, cesaron los 404 y los reintentos. El almacenamiento mostró un registro real reciente en `CLASSIFIED` con confirmación de envío de Telegram. El operador confirmó que su prueba real recibió respuesta y clasificación.

## Rumbo oficial y reactivación del bot de desarrollo

- La [hoja de ruta oficial](ROADMAP.md) registra Free First con opciones locales y remotas, Product First, Agent Agnostic, Automation First, main estable, documentación viva y validación humana. Las etapas 1 a 4 están completadas. La Etapa 5 sigue en desarrollo y la 6 requiere autorización nueva.
- Gemini API Free es el candidato principal y Ollama queda como alternativa local. La prueba real independiente con la clave DPAPI y el fixture de Instagram devolvió HTTP 200 en 2572 ms con `gemini-3.5-flash-lite` y 303 tokens. La integración con SH-03 queda pendiente de la aprobación humana de la calidad editorial. [Prueba y diseño de entrega a Docker](editorial-drafts.md#evaluación-independiente-de-gemini-api)
- Con autorización del operador se recreó únicamente `telegram-relay` en `social-hub-telegram-dev`, con los perfiles habituales, `TELEGRAM_POLLING=1` y `up -d --pull never --no-deps telegram-relay`. Es el único contenedor local configurado para `Test_Social_Hub_bot`. El relay confirmó la recepción activa y no registró un webhook activo ni otro consumidor. Queda pendiente la confirmación del operador con `/nuevo`, una captura ficticia con prefijo `QuasarPunk:` y `/listo`. Producción conserva su bot separado.
- Los objetivos de escritorio Windows para 0.2 y de producto distribuible Free, Premium y BYOK para 1.0 quedaron registrados para trabajo futuro.

## Recuperación de desarrollo y evaluación de Gemini — 29 de noviembre de 2026

- Punto de partida limpio en `dev/editorial-quality`, commit `430860c`. Docker mostraba los cuatro contenedores de desarrollo en `Exited (255)` tras el reinicio. El relay detenido explica la interrupción del bot. Producción ya estaba en ejecución.
- Se levantó exclusivamente desarrollo con el Compose y los perfiles del arranque diario, `--pull never` y polling real desactivado mientras se verifica con simulación. Se conservaron los volúmenes, incluido el almacenamiento histórico. n8n 2.48.6, transcriptor y Ollama respondieron HTTP 200. Ollama conservó `llama3.2:3b` y los demás modelos instalados.
- `node --test tests/*.test.cjs` pasó 69/69. El smoke test aislado encontró expectativas del perfil 2 para el catálogo actual de perfil 3. Se corrigió la prueba y el smoke test pasó con n8n 2.48.6, incluidos clasificación automática y manual, persistencia tras reinicio, captura multimodal y SH-03 simulado.
- Gemini 3.5 Flash-Lite queda como candidato editorial. El script pasó `node --check`, `--dry-run`, salida controlada sin clave y validación de una respuesta simulada. El próximo paso es verificar el nivel gratuito del proyecto y ejecutar el fixture con la clave local. Ollama sigue como alternativa y SH-03 conserva su configuración. [Procedimiento de evaluación](editorial-drafts.md#evaluación-independiente-de-gemini-api)
- Objetivos futuros: aplicación de escritorio con panel de administración, gestión visual de perfiles editoriales y redes sociales, configuración de proveedores de IA, acceso directo al bot de Telegram y modalidades Free, Premium y con claves propias. Quedan fuera de esta misión.

## Estado técnico

La Etapa 4.1 está desplegada con n8n 2.48.6. El relay es el único receptor de Telegram y procesa mensajes y callbacks. SH-01 recibe mensajes por una ruta interna con Header Auth y ejecuta SH-02. El relay conserva los originales, transcribe y clasifica con el catálogo de `projects/*/profile.json`. El contrato persistido es `CLASSIFIED` 1.0. [Arquitectura y contrato](editorial-classification.md)

- El entorno principal usa `docker-compose.yml` junto con `compose.telegram-main.yml`. Conserva su SQLite en el volumen de n8n y el material en `storage/records` y `storage/incoming`.
- El entorno de desarrollo usa `compose.telegram-dev.yml`, el proyecto Compose `social-hub-telegram-dev`, n8n en `127.0.0.1:5680` y sus propios volúmenes. Usá datos ficticios y mantené desactivado el polling real salvo durante una prueba autorizada.
- Las copias saneadas para desplegar están en `workflows/SH-01-telegram-integrado.json` y `workflows/SH-02-clasificacion-integrada.json`. El procedimiento de corte y reversión está documentado. [Despliegue principal](editorial-classification.md#procedimiento-de-despliegue-principal)

## Último hito y pendientes

- Pasaron la matriz de ocho criterios, la suite de regresión y la integración aislada. El bot de desarrollo comprobó texto, foto, clasificación por identificador y alias, teclados ambiguos e idempotencia.
- En el bot principal se verificaron la clasificación automática, la selección manual y la persistencia de una fotografía que n8n pudo leer. Los 25 registros y 5 archivos históricos conservaron sus bytes. La Etapa 4 quedó cerrada.
- La rama `dev/multimodal-capture` implementa la Etapa 4.1. La revisión de audios reales confirmó que los nombres deformados por la transcripción no coincidían con el catálogo anterior. La corrección usa alias de voz exactos y contexto de catálogo en el transcriptor. Después se validó la primera implementación de SH-03. [Diagnóstico y solución](multimodal-capture.md#clasificación-por-voz)
- El entorno principal ya ejecuta la Etapa 4.1 con el overlay multimodal y un único receptor. El respaldo local previo al corte se verificó con SHA-256 y una restauración de SQLite. Los 36 archivos históricos conservaron sus bytes. Pasaron 44 pruebas y el smoke test con n8n 2.48.6. [Procedimiento de despliegue y reversión](multimodal-capture.md#despliegue-futuro-y-reversión)
- La Etapa 4.1 quedó cerrada. El bot principal confirmó una captura real con foto y voz, transcripción local y clasificación en QuasarPunk con `transcript_match`. n8n leyó ambos originales y el registro con los mismos SHA-256. [Validación en producción](multimodal-capture.md#validación-en-producción)
- `dev/editorial-ai` incorpora SH-03, la corrección de la vista previa y la validación real confirmada en `@Test_Social_Hub_bot`. La incidencia de Instagram y Facebook quedó diagnosticada y resuelta. El cierre incluye commit y push de la rama e integración en `main`; SH-03 sigue sin desplegarse en producción. [Incidencia](#incidencia-sh-03-en-telegram)
- Pasaron 63 pruebas de Node.js, el smoke test aislado de SH-01, SH-02 y SH-03 con n8n 2.48.6 y la generación real con Qwen2.5 1.5B. El registro de la prueba real produjo un lote `DRAFT` con dos plataformas, un intento y cero errores; el proveedor fue Ollama con `qwen2.5:1.5b`, no el respaldo determinista. Los borradores respetaron `sin hashtags; sin emojis`. [Validación real](editorial-drafts.md#validación-real-confirmada)
- `dev/editorial-quality` completó la Etapa 5.1: prompt 2.1, perfiles versión 3 con notas narrativas, saneamiento de copias y comparación de tres modelos locales con capturas ficticias. `llama3.2:3b` conservó los tres hechos y todas las restricciones, con 160,4 s y 4,944 GiB en CPU. Pasaron 66 pruebas. La recomendación es para desarrollo; no hay despliegue ni aprobación de producción. [Evaluación](editorial-drafts.md#etapa-51-calidad-editorial)
- La validación real posterior **falló**: `Hace una publicación para QuasarPunk hablando de los botones pulsadores` produjo un borrador que reproducía la instrucción, con apertura genérica, pregunta final y hashtag. El diagnóstico está registrado abajo. No hay autorización para integrar `dev/editorial-quality` en `main`. [Diagnóstico](#diagnóstico-de-calidad-editorial--validación-51-fallida)
- La corrección v3 quedó implementada y validada con entradas ficticias: modos `generativo`, `documental` y `mixto`, prompt `3.2`, contrato sin `opening`/`cta`, saneamiento de frases genéricas y bloqueo de `/borrador` con captura activa. Pasaron 69 pruebas y los tres casos con `llama3.2:3b`. La aprobación real en `@Test_Social_Hub_bot`, la integración en `main` y el despliegue siguen pendientes. [Corrección](#corrección-de-calidad-v3-y-validación-aislada)

## Problemas conocidos

### Indisponibilidad del entorno de desarrollo tras reiniciar Docker

Al retomar la misión, `docker compose ls` mostraba solo `social_hub` en ejecución. Los cuatro contenedores de `social-hub-telegram-dev` estaban `Exited (255)` con el mismo timestamp; producción tenía `restart: unless-stopped` y había vuelto sola. La causa fue la falta de política de reinicio en el Compose de desarrollo, no una pérdida de volúmenes ni un fallo de modelos.

Se levantaron n8n, Telegram Relay, el transcriptor y Ollama con los perfiles `multimodal` y `editorial-model`, sin `down -v`, sin `pull` de imágenes y sin `ollama pull`. Se conservaron los volúmenes `n8n_dev`, `telegram_records`, `telegram_incoming`, `telegram_sessions`, `whisper_models`, `editorial_models` y `editorial_drafts`. `ollama list` sigue mostrando `qwen2.5:1.5b` y `qwen3-vl:2b`. `/healthz` respondió 200 en 5678 y 5680; el transcriptor respondió 200 en la red interna.

`@Test_Social_Hub_bot` tiene un solo receptor de desarrollo. El relay principal usa `YourSocialHub_bot`, por lo que ambos pueden tener polling activo sin competir por el mismo bot. La secuencia exacta de arranque diario está en [el procedimiento de desarrollo](development-workflow.md#arranque-diario-de-los-entornos).

### Incidencia SH-03 en Telegram

El bot de desarrollo respondía «No se pudo preparar el borrador. Podés reintentar con /borrador.» a `/borrador instagram` y `/borrador facebook`. El registro más reciente del chat estaba en `CLASSIFIED` 1.0, con perfil 2 e Instagram y Facebook habilitados, y no existía un lote para esa captura. Ollama registraba `POST /api/chat` con HTTP 200; eso no probaba que el plan fuera válido.

**Diagnóstico.** Se instrumentó `editorial.request` con registro saneado de etapa, código y razón. Una única reproducción con el registro ficticio dio `code=invalid_provider_response reason=fragments_duplicate`, dos intentos y cero lotes escritos. El registro tenía un solo fragmento utilizable y el esquema ofrecía `maxItems: 5` para Facebook. Ollama 0.13.5 respetó `maxItems` pero ignoró `uniqueItems` y devolvió cinco IDs repetidos. El validador local rechazó la selección, el motor reintentó una vez y no persistió nada. `latest` eligió correctamente el registro más reciente; no hubo fallo de parseo, red ni credenciales. No se imprimió contenido ni respuesta cruda del modelo.

**Corrección.** El esquema declara `uniqueItems: true` y limita `maxItems` a los IDs disponibles. Si un proveedor repite IDs pese al esquema, el validador conserva el primero de cada uno y agrega `fragmentos_repetidos_omitidos` a `warnings`, sin introducir hechos nuevos. `editorial-preview.cjs` y `/drafts` registran `editorial.request stage=<preview|workflow> code=<código> reason=<razón>` desde listas permitidas. El resto de las violaciones del contrato siguen rechazándose sin persistir un lote. No se cambió el modelo ni se descargaron modelos nuevos. [Detalle técnico](editorial-drafts.md#incidencia-de-la-vista-previa-y-corrección)

**Verificación previa a la prueba humana.** Pasaron 63 pruebas de Node.js, el smoke test aislado de n8n 2.48.6 y una generación real con el registro que fallaba: un intento, `status=DRAFT`, dos plataformas, cero errores, cero advertencias, lote persistido y registro fuente idéntico. El endpoint autenticado de SH-03 en n8n de desarrollo devolvió el mismo lote reutilizado. El smoke test real con tres plataformas cumplió `sin hashtags; sin emojis`.

**Estado actual.** El operador completó la secuencia real en `@Test_Social_Hub_bot` con resultados satisfactorios. La inspección de volúmenes confirmó dos borradores del mismo lote, proveedor Ollama `qwen2.5:1.5b`, un intento, registro fuente conservado, cero errores editoriales y cero publicaciones automáticas. Quedó documentada la advertencia `foto_sin_interpretacion_visual` derivada de `EDITORIAL_VISION=0` en desarrollo. Con estos criterios se cierra SH-03 en `dev/editorial-ai` y se integra en `main`; la Etapa 5.1 se ejecutó después en `dev/editorial-quality`. [Evidencia](editorial-drafts.md#validación-real-confirmada)

- Si Telegram acepta un teclado justo antes de un timeout, un reintento puede mostrar otro teclado para el mismo registro. La primera selección válida se conserva.
- Los registros clasificados antes del contrato 1.0 conservan su formato y no tienen una revisión editorial histórica asignada por el sistema.
- Las exportaciones antiguas del historial incluyen metadatos privados. El árbol de trabajo usa copias saneadas. Consultá el informe técnico y mantené fuera de Git los secretos, datos reales y exportaciones crudas. [Revisión del historial](editorial-classification.md#revisión-del-historial)
- El endpoint de descarga de Telegram limita el archivo a 20 MiB. Una transcripción fallida conserva el audio y puede reintentarse con `/listo`. El worker procesa una captura sellada a la vez. Los diarios acumulan metadatos de deduplicación. [Diseño y operación](multimodal-capture.md)

## Verificación

Desde la raíz, en PowerShell con Node.js 22 y Docker disponible:

```powershell
node --test tests/*.test.cjs
$dev = @('--env-file','.env.example','-p','social-hub-telegram-dev','-f','compose.telegram-dev.yml','-f','compose.editorial-dev.yml','--profile','multimodal','--profile','editorial-model')
docker compose @dev config --quiet
docker compose @dev ps
node scripts/prepare-telegram-dev.cjs --integrated
```

El último comando prepara los borradores y la credencial interna de una instancia de desarrollo ya configurada. Usalo con los secretos de desarrollo y antes de publicar los workflows. Para probar sin credenciales ni red externa, ejecutá el smoke test de n8n con Telegram simulado. [Comando reproducible de integración](editorial-classification.md#verificación-aislada)

## Validación real de la Etapa 4.1

El despacho está en `services/telegram-relay/callbacks.cjs`, la sesión y el worker en `capture.cjs` y la clasificación común en `editorial.cjs`. SH-01 y SH-02 de n8n 2.48.6 mantuvieron sus JSON y versiones de nodos. La suite cubre los criterios de la tabla y el smoke test comprueba una captura de foto y voz a través de ambos workflows. [Preparación y reversión](multimodal-capture.md#instalación-y-prueba-en-desarrollo)

Pasaron 44 pruebas de Node.js y la integración de n8n. La relectura de tres notas reales dejó intactos los archivos y recuperó las dos coincidencias esperadas. Una nota nueva con solo voz se clasificó en QuasarPunk con `transcript_match`, perfil 2 y confirmación de Telegram. La Etapa 4.1 también quedó verificada en producción. [Resultados de voz](multimodal-capture.md#clasificación-por-voz)

| Área | Criterio de aceptación |
| --- | --- |
| Medios | Recibir y persistir notas de voz y archivos de audio, y agruparlos con fotos y textos consecutivos de la misma sesión. |
| Sesión automática | Aplicar 90 segundos iniciales de inactividad. Configurar la ventana y la duración máxima. Reiniciar solo el contador de inactividad con cada material nuevo y comprobar el límite máximo. |
| Sesión explícita | Implementar `/nuevo`, `/listo` y `/cancelar`. Probar que una nota de voz larga cabe en una sesión explícita aunque supere los umbrales de captura automática. Una sesión cancelada no inicia la clasificación. |
| Persistencia y aislamiento | Separar por usuario y chat. Recuperar sesiones y trabajo pendiente tras reinicios. Los reenvíos de Telegram y los reintentos de transcripción o cierre no deben procesar dos veces la sesión. |
| Transcripción y clasificación | Usar un proveedor configurable y evaluar primero alternativas locales y gratuitas. Probar transcripciones pendientes y reintentos. Clasificar el conjunto solo después de finalizar la captura y obtener las transcripciones necesarias. |
| Compatibilidad | Conservar el acceso a los registros históricos y cubrir la recepción de texto y fotografía, los callbacks y el contrato actual con pruebas de regresión. |

Para repetir la prueba de voz, usá el bot de desarrollo desde un chat privado autorizado. Enviá `/nuevo`, grabá una nota que mencione QuasarPunk y enviá `/listo`. Confirmá `CLASSIFIED`, `transcript_match`, audio persistido y transcripción presente en un único registro. [Procedimiento de despliegue y reversión](multimodal-capture.md#despliegue-futuro-y-reversión)

## Diagnóstico de calidad editorial — validación 5.1 fallida

**Solicitud.** `Hace una publicación para QuasarPunk hablando de los botones pulsadores`. Se usaron entradas ficticias y el mismo texto para las tres comparaciones. No se descargaron modelos, no se modificó producción, no se integró la rama en `main` y no se inició la Etapa 6.

### Modelo y prompt activos

El lote real de Telegram `mm-2fa82daceb4807bd27ff.json` declara `provider=ollama`, `model=llama3.2:3b`, `prompt_version=2.1` y `attempted=1`. El relay de desarrollo también quedó verificado con `EDITORIAL_MODEL=llama3.2:3b`. Por lo tanto, la recomendación de la Etapa 5.1 sí estaba activa; el fallo no se debe a que se haya usado el modelo o el prompt anteriores.

### Resultados comparativos

**1. Respuesta directa de Ollama**, sin prompt editorial, con la sola instrucción del usuario:

```text
**¡Descubre el Futuro del Diseño con Botones Pulsadores!**

Hola, comunidad de QuasarPunk!

En este post, vamos a hablar sobre uno de los elementos más influyentes en la creación de interfaces de usuario: los botones pulsadores. ¿Sabías que los botones pulsadores pueden transformar completamente la forma en que interactuamos con una aplicación o dispositivo?

**¿Qué son los botones pulsadores?**

Un botón pulsador es un elemento de interacción que se activa cuando se presiona o se toca durante un período determinado de tiempo. Los botones pulsadores están diseñados para proporcionar una sensación de retroalimentación táctil, lo que hace que el usuario se sienta más conectado con la aplicación o dispositivo.

**Beneficios de los botones pulsadores**

Los botones pulsadores ofrecen varios beneficios para el diseño y la experiencia del usuario:

*   **Mejora la respuesta**: Los botones pulsadores pueden responder rápidamente a las acciones del usuario, lo que reduce la latencia y mejora la experiencia general.
*   **Incrementa la usabilidad**: La retroalimentación táctil de los botones pulsadores puede ayudar a los usuarios a identificar cómo interactuar con una aplicación o dispositivo.
*   **Aumenta la fidelidad del usuario**: Los botones pulsadores pueden proporcionar una sensación de satisfacción y logro, lo que puede aumentar la fidelidad del usuario.

**Cómo crear botones pulsadores efectivos**

Para crear botones pulsadores efectivos, sigue estos consejos:

*   **Elige el color adecuado**: Elige un color que se destaque en el diseño y que sea fácil de ver para los usuarios con discapacidades visuales.
*   **Ajusta la retroalimentación**: Ajusta la retroalimentación táctil según la aplicación o dispositivo para asegurarte de que sea suficiente para identificar la interacción del usuario.
*   **Prueba y ajusta**: Prueba los botones pulsadores con diferentes usuarios y ajusta según sea necesario.

**Conclusión**

En resumen, los botones pulsadores pueden ser una herramienta poderosa en el diseño y la experiencia del usuario. Al seguir estos consejos y considerar las necesidades de tus usuarios, puedes crear botones pulsadores efectivos que mejoren la respuesta, la usabilidad y la fidelidad del usuario.

¿Cuál es tu opinión sobre los botones pulsadores? ¿Tienes alguna pregunta o comentario? ¡Comparte en el commentario abajo!

¡Gracias por leer este post!
```

El texto directo es genérico y demasiado extenso, pero desarrolla el tema. Esto descarta que el modelo sea incapaz de hablar de botones pulsadores.

**2. Respuesta original del modelo con el prompt editorial completo de Social Hub**, capturada en el límite del proveedor antes de validación y posprocesamiento:

```json
{
  "destinations": {
    "instagram": {
      "opening": 1,
      "fragments": [0],
      "copy": "Los botones pulsadores: la clave para una experiencia interactiva"
    },
    "facebook": {
      "opening": 2,
      "fragments": [0],
      "copy": "¿Qué son los botones pulsadores y cómo pueden mejorar tu proyecto?"
    }
  },
  "visual": "documento"
}
```

**3. Resultado final de SH-03** para la misma solicitud, después de validación, saneamiento y respaldo:

```text
Instagram
✦ Dinámico, visual y atractivo.

Hace una publicación para QuasarPunk hablando de los botones pulsadores

¿Qué te llama la atención?

#QuasarPunk

Facebook
Desde QuasarPunk

Hace una publicación para QuasarPunk hablando de los botones pulsadores

¿Qué te gustaría sumar a la conversación?

#QuasarPunk
```

El lote real recibido en Telegram tuvo el mismo patrón, con la forma original del texto (`HAce una publicacion...`), `warnings=["foto_sin_interpretacion_visual","cobertura_incompleta","copia_modelo_no_usada","copia_null"]` y `errors=[]`.

### Causa identificada

La solicitud fue tratada como **material documental**, no como una instrucción de tema. `contentFragments` solo reconoce como controles las líneas con `Instrucciones:` o `Formato:`; el resto se convierte en hechos. La frase del usuario no tiene ese prefijo, por lo que `services/telegram-relay/editorial-drafts.cjs:83-104` la persistió como fragmento verificable.

La copia del modelo existió, pero fue descartada por la comprobación de cobertura. `coveredByCopy` exige que al menos el 60 % de las palabras del fragmento aparezcan en la copia. La frase de la solicitud aporta `publicacion`, `quasarpunk`, `hablando`, `botones` y `pulsadores`; las copias originales solo contenían `botones` y `pulsadores`, así que no alcanzaron el umbral. En `services/telegram-relay/editorial-drafts.cjs:248-255` se activó `cobertura_incompleta`, `copia_modelo_no_usada` y `copia_null`; este último nombre es engañoso porque la copia del modelo no era nula, sino que se descartó por cobertura.

Descartada la copia, el motor usó el respaldo determinista de `services/telegram-relay/editorial-drafts.cjs:256-270`: apertura del perfil o `Desde <proyecto>`, fragmentos literales, llamada a la acción y hashtag por preferencias. Eso explica exactamente el encabezado genérico, la pregunta final y `#QuasarPunk`. No hubo fallback por error del proveedor ni ausencia de respuesta: hubo un fallback por la regla de cobertura.

No se activó `instruccion_para_revision` porque la frase no empezaba con el prefijo reconocido. La restricción de no inventar acontecimientos se aplicó también al tema solicitado, impidiendo el modo generativo. El prompt `services/telegram-relay/editorial-prompts/v2.json:3` pide trabajar solo con fragmentos y no distingue tema, hecho, explicación general ni modo mixto.

### `/borrador` con captura abierta

`services/telegram-relay/editorial-preview.cjs:24` llama a `editorial.latest(chat_id, user)` sin consultar la sesión activa. `services/telegram-relay/editorial-drafts.cjs:307-312` elige el registro `CLASSIFIED` más reciente por `updated_at` y no filtra por captura abierta. Por eso, si hay una captura abierta sin clasificar, `/borrador` puede devolver el lote de la captura anterior. No es un fallo del modelo ni del prompt.

### Rotación de la clave interna de desarrollo

Se generó una nueva clave criptográfica para `secrets/telegram-dev/relay-key`, se recreó el relay de desarrollo y se reimportó la credencial Header Auth de n8n con el mismo identificador lógico. No se mostró ninguna clave. La verificación desde el contenedor de n8n devolvió `401` para una clave no vigente y `404` para la clave vigente, lo que confirma que el relay rechaza credenciales distintas de la actual y acepta la sincronizada. La clave expuesta literalmente en una sesión anterior no quedó disponible en el repositorio ni en el historiallocal; no se conservó una copia antes de sobrescribir la credencial, por lo que no se pudo repetir la prueba con ese valor exacto sin volver a exponerlo. Si el operador lo conserva, puede entregarlo por canal privado para comprobarlo sin imprimirlo. No se tocó la credencial de producción.

### Corrección recomendada, pendiente de aprobación

1. Clasificar la intención antes de construir fragmentos: `documental` para acontecimientos proporcionados, `generativo` para temas solicitados y `mixto` para ambos. Una frase como `Hace una publicación sobre X` debe producir un `topic`, no un fragmento de hecho.
2. Enviar `mode` y `topic` al prompt. En modo generativo se permite usar conocimiento general pertinente; la prohibición sigue aplicando a nombres, fechas, lugares, precios, resultados y atribuciones concretas no proporcionadas.
3. Aplicar `coveredByCopy` solo a fragmentos documentales. Para el tema generativo, reemplazar la coincidencia literal por una comprobación de que la copia desarrolla el tema sin introducir hechos particulares.
4. No agregar apertura, pregunta final ni hashtag cuando la solicitud pide una publicación lisa, o al menos tratar `sin pregunta final` y `sin hashtags` como controles derivados del lenguaje natural, no solo del prefijo `Instrucciones:`.
5. Renombrar `copia_null` a `copia_descartada_por_cobertura` o registrar el motivo real para que el traspaso no sugiera un fallo del modelo.
6. Hacer que `/borrador` vincule la solicitud a la captura activa, o rechazarla con un mensaje explícito mientras haya una captura abierta sin clasificar, en lugar de usar `latest`.

## Corrección de calidad v3 y validación aislada

**Cambios.** `editorial-drafts.cjs` clasifica la intención antes de construir fragmentos y distingue hechos documentales, temas solicitados, instrucciones y restricciones en `generativo`, `documental` y `mixto`. El prompt `editorial-prompts/v3.json` quedó en versión `3.2` y viaja en `generation.prompt_version`. El contrato del proveedor pide `destinations` y `visual`; cada destino exige `copy` y `fragments`, sin `opening` ni `cta`. La fidelidad dejó de usar el umbral rígido del 60 %: ahora solo emite advertencias `fidelity_review` y `fidelity_numbers_review`. `cleanCopy` conserva la copia del modelo, sanea hashtags y emojis, quita repeticiones de la instrucción, frases como «En este post» o «Descubre», CTA no pedidas y artefactos del modelo, y registra avisos como `frases_genericas_omitidas`, `llamada_accion_omitida` o `artefactos_modelo_omitidos`. El proveedor de plantillas dejó de intervenir en silencio: su resultado se marca como `template_fallback`.

**Captura activa.** `capture.cjs` expone `pending(chat,user)` y `editorial-preview.cjs` rechaza `/borrador` con un mensaje explícito mientras exista una sesión `OPEN`, `SEALED` o `FAILED`; ya no reutiliza el lote anterior.

**Comandos y resultados.** `node --test tests/*.test.cjs`: 69 pruebas, 69 correctas. Reconstrucción del relay con `$dev up -d --no-deps --build telegram-relay` y harness aislado con `llama3.2:3b`, Ollama local y datos ficticios. Los tres casos terminaron en `DRAFT` con `provenance=model` y un intento: `val-gen-botones` (`generativo`, 35.956 ms, `warnings=[]`), `val-doc-compostaje` (`documental`, 43.148 ms, `warnings=[]`) y `val-mix-sensor` (`mixto`, 36.593 ms, `warnings=[frases_genericas_omitidas, emojis_modelo_omitidos]`). Las salidas conservaron los hechos y las restricciones; no se imprimieron prompts, credenciales ni respuestas crudas. La variabilidad del modelo puede requerir el segundo intento o saneamiento, y los textos siguen necesitando revisión humana.

## Próxima misión

Repetir la validación real en `@Test_Social_Hub_bot` con los tres casos ficticios y `llama3.2:3b` + prompt `3.2`, confirmar el bloqueo de `/borrador` durante una captura abierta y revisar los textos antes de proponer integración. No integrar `dev/editorial-quality` en `main`, no desplegar en producción y no iniciar la Etapa 6 sin autorización nueva. [Diagnóstico](#diagnóstico-de-calidad-editorial--validación-51-fallida)
