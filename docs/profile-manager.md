# Profile Manager

Profile Manager quedó aprobado hasta PM-03.2 en `308bd02`. La recuperación directa de perfiles de Instagram y Facebook requiere capacidades futuras. Hoy se puede importar estilo mediante capturas, textos y documentos. PM-04 priorizará las cuentas conectadas y sus permisos. La investigación web autónoma se evaluará para 0.2.

**Redes y destinos** abre Connection Manager para el proyecto vigente. La eliminación definitiva del proyecto también retira sus asociaciones de destino. [Connection Manager](connection-manager.md)

En el chat autorizado con Social Hub, enviá `/start` o `/menu`. **Crear publicación** te invita a enviar una consigna natural. **Mis proyectos** lista los proyectos activos y permite consultar su resumen. También podés enviar una consigna directamente, sin pasar por el menú.

## Crear y usar un proyecto

1. En **Mis proyectos**, tocá **Crear proyecto**. Respondé con su nombre y contá qué hace, qué quiere lograr y a quién se dirige. Si ya anotaste esa información junto al nombre, podés enviar el nombre en la primera línea y el contexto debajo, o separarlos con dos puntos.
2. Describí el tono, los temas y lo que preferís evitar. Elegí **Omitir y generar** si ya lo contaste o querés que Gemini sugiera preferencias. El permiso persistente de Gemini debe estar activo. Consultalo con `/ia` y gestioná su revocación con `/ia desactivar`.
3. Revisá el resumen. **Editar perfil** permite responder con correcciones y conserva lo que ya aportaste. **Cancelar** o `/cancelar` vuelve al menú. Si la sesión se interrumpe, `/menu` y **Continuar creación** recuperan el paso guardado.
4. Tocá **Aprobar y crear proyecto**. Desde ese momento podés escribir una consigna que empiece con el nombre del proyecto seguido de dos puntos. Podés generar y revisar borradores antes de configurar sus destinos.

El relay guarda las conversaciones y, tras aprobación, la configuración operativa, la memoria editorial Markdown y los aportes originales en secciones separadas de un registro local por proyecto, bajo `/data/alt-drafts/profile-conversations` y `/data/alt-drafts/projects`. El catálogo incorpora el proyecto aprobado inmediatamente y lo vuelve a cargar al iniciar. Ambos directorios quedan en el volumen editorial y deben incluirse en su respaldo. El catálogo del prototipo se comparte dentro de la instancia con los usuarios autorizados. Los perfiles existentes mantienen sus archivos y su clasificación. Para revertir el despliegue, usá la imagen anterior del relay con los mismos montajes y conservá ambos directorios.

## Editar, recuperar versiones y eliminar proyectos

En **Mis proyectos**, elegí un proyecto y tocá **Editar perfil**. Describí los cambios con tus propias palabras. Gemini propone reemplazos puntuales sobre el Markdown vigente, o sobre la propuesta anterior si elegiste **Seguir editando**. Los fragmentos fuera de esos reemplazos se conservan. **Guardar cambios** activa una versión nueva. **Cancelar** conserva la vigente. El nombre visible y los alias pueden cambiar, y el identificador interno, destinos, archivos y publicaciones existentes conservan su vínculo.

**Consultar perfil** muestra la versión vigente. En **Versiones anteriores** podés leer una versión y elegir **Recuperar esta versión**. Al guardar, la recuperación crea una versión nueva y conserva el historial. Los borradores anteriores mantienen su referencia editorial.

**Eliminar proyecto → Eliminar definitivamente** retira el proyecto del catálogo y borra su perfil, versiones, referencias, capturas, borradores, historial y asociaciones de destino de la instancia. Se conservan los recursos compartidos y las publicaciones ya distribuidas. Podés reutilizar el nombre y los alias. Los botones de la instancia anterior vencen. Desde PM-03.2 solo existen proyectos vigentes. Al arrancar, el relay purga únicamente registros administrados heredados identificados explícitamente con `profile.active === false` y reanuda purgas interrumpidas. Los respaldos anteriores se administran por separado.

## Descargar el perfil editorial

**Descargar perfil (.md)** adjunta la memoria completa de la propuesta en revisión o la versión aprobada vigente desde **Consultar perfil**. La descarga no llama a Gemini ni cambia la propuesta. Telegram entrega el documento en privado. Las propuestas pertenecen a la sesión de su autor y los proyectos nuevos a quien los creó. Los perfiles anteriores sin propietario registrado conservan su acceso compartido dentro de la instancia autorizada. Para validar, compará el archivo de una propuesta con el vigente antes de guardar y volvé a descargar después de aprobar.

Las operaciones de perfil se mantienen separadas de la captura editorial y de Review Hub. El catálogo admite hasta 100 proyectos activos. PM-01 cubre la creación conversacional, PM-02 la administración inteligente y PM-03 las bibliotecas de referencias. La síntesis respeta la autorización persistente y revocable de Gemini.

## PM-03 · Referencias de proyecto

Para crear un proyecto, elegí **Mis proyectos → Crear proyecto**. Después del nombre, podés escribir una descripción o enviar varios materiales y tocar **Analizar y preparar perfil**. Si conocés el propósito de un archivo, indicálo en su pie, por ejemplo «Usá este documento para conocer la misión del proyecto». Revisá la propuesta, corregila si hace falta y aprobala para crear el proyecto.

Para enriquecer un perfil vigente, abrí **Mis proyectos → Proyecto → Biblioteca de referencias**. Usá **Agregar materiales**, enviá cada fuente y volvé a la biblioteca. Marcá las referencias que quieras usar y tocá **Analizar selección**. Podés indicar cómo integrar los aportes o pedir el análisis directamente. La propuesta se guarda como una versión nueva solo al tocar **Guardar cambios**. Las referencias incorporadas a la biblioteca se conservan si cancelás la actualización.

Eliminar una referencia la retira de la biblioteca sin cambiar el Markdown aprobado. Si también querés retirar un aporte editorial, solicitá el cambio en **Editar perfil** y aprobá la propuesta. La eliminación es lógica y conserva los archivos locales. Los materiales recibidos para un proyecto que nunca se aprobó quedan fuera de las bibliotecas activas.

| Formato | Procesamiento y límites |
| --- | --- |
| Texto pegado, publicaciones anteriores, Markdown y TXT | Lectura local UTF-8. Un enlace enviado solo se interpreta como URL. |
| DOCX | Extracción local del cuerpo principal. Imágenes, comentarios y elementos incrustados quedan fuera. |
| PDF de texto o escaneado, JPG/JPEG y PNG | Extracción o interpretación con Gemini Flash-Lite. La legibilidad de la fuente determina el resultado. |
| Notas de voz y audio | El transcriptor local existente procesa el audio en español. Después Gemini recibe la transcripción al preparar el perfil. |
| URL pública | Una página de texto o HTML por URL. Requiere acceso directo por HTTP(S) e IPv4 pública. Usá la URL final si el sitio redirige. Para sitios con autenticación o renderizado por JavaScript pegá el texto. |

Se admiten archivos de hasta 8 MiB, páginas de hasta 512 KiB y hasta diez referencias por análisis. Si el procesamiento falla, la referencia sigue disponible para reintentar. La descarga y el análisis solo ocurren en la sesión de perfiles. Los materiales de la biblioteca quedan fuera de los adjuntos publicables.

Las referencias se guardan en `/data/alt-drafts/profile-references` en el volumen del relay. Cada registro guarda el proyecto, identificador, nombre, tipo, fecha, estado, propósito opcional y texto extraído o interpretado. Los archivos originales se guardan junto a sus registros. El texto procesado se reutiliza en análisis posteriores. Gemini recibe las referencias seleccionadas para preparar el perfil y el Editorial Bridge recibe únicamente el Markdown aprobado. Usá `/ia desactivar` para revocar el procesamiento externo.

### Validación humana de PM-03

1. Creá un proyecto ficticio con un PDF breve y una foto de un cartel ficticio. Analizá los materiales y comprobá que los hechos de ambos aparezcan en la propuesta.
2. Aprobá el perfil y pedí una publicación mencionando el proyecto y uno de esos hechos.
3. Abrí su biblioteca y agregá un TXT o una nota de voz. Seleccionalo y pedí incorporar un dato concreto sin cambiar los ejemplos. Cancelá una propuesta y verificá que el perfil vigente se conserve. Repetí y guardá para comprobar la nueva versión.
4. Retirá una referencia y comprobá que desaparezca de la biblioteca y que el perfil aprobado conserve su contenido.

## PM-03.1 · Importar identidad digital

Durante la creación o en **Biblioteca de referencias → Agregar materiales**, enviá URLs solas, varias juntas o acompañadas de instrucciones. También podés agregar enlaces en el pie de un archivo. Si una página no se puede leer, el bot lo indica y sigue con el material disponible. Para un sitio con redirección, usá la URL pública final.

| Plataforma | Recuperación en esta versión |
| --- | --- |
| X | Publicaciones públicas individuales cuando el endpoint oEmbed devuelve texto y autor. Enviá entre cinco y diez enlaces propios si querés una muestra más representativa. La lectura de perfiles y su historial mediante la API requiere créditos. [API de X](https://docs.x.com/x-api/getting-started/pricing) |
| Instagram | Reconoce el enlace. Para traer el estilo, enviá capturas, texto o documentos. El oEmbed oficial está orientado a incrustar una publicación y no proporciona un historial de la cuenta. [Instagram oEmbed](https://developers.facebook.com/docs/graph-api/reference/instagram-oembed/) |
| Facebook | Reconoce el enlace y ofrece el mismo recorrido asistido. Para acceder a publicaciones de una página mediante Graph API se necesitan permisos o funciones aprobadas. [Facebook Pages API](https://developers.facebook.com/docs/graph-api/reference/page/feed/) |

Si Social Hub recupera publicaciones, muestra la cuenta encontrada y pide elegir entre **Sí, incorporar su estilo**, **Solo utilizar información del proyecto** o **No utilizar esta referencia**. Confirmá el estilo solo si las publicaciones son tuyas o tenés autorización. Para aportar material manualmente, tocá **Usar próximos aportes como estilo** y enviá capturas, publicaciones copiadas o archivos exportados en formatos admitidos. Gemini analiza el estilo y propone ejemplos originales identificados como sintéticos. Los hechos históricos se mantienen en su contexto.

Para validar PM-03.1, creá un proyecto ficticio combinando una URL pública, una instrucción y una captura con texto ficticio. Revisá el perfil propuesto, aprobalo y pedí un borrador. Luego eliminá el proyecto desde **Mis proyectos** y volvé a crearlo con el mismo nombre. Comprobá que los botones anteriores hayan vencido y que el proyecto nuevo empiece sin la biblioteca anterior.
