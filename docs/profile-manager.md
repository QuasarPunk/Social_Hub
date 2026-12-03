# Profile Manager

En el chat autorizado con Social Hub, enviá `/start` o `/menu`. **Crear publicación** te invita a enviar una consigna natural. **Mis proyectos** lista los proyectos activos y permite consultar su resumen. También podés enviar una consigna directamente, sin pasar por el menú.

## Crear y usar un proyecto

1. En **Mis proyectos**, tocá **Crear proyecto**. Respondé con su nombre y contá qué hace, qué quiere lograr y a quién se dirige. Si ya anotaste esa información junto al nombre, podés enviar el nombre en la primera línea y el contexto debajo, o separarlos con dos puntos.
2. Describí el tono, los temas y lo que preferís evitar. Elegí **Omitir y generar** si ya lo contaste o querés que Gemini sugiera preferencias. El permiso persistente de Gemini debe estar activo. Consultalo con `/ia` y gestioná su revocación con `/ia desactivar`.
3. Revisá el resumen. **Editar perfil** permite responder con correcciones y conserva lo que ya aportaste. **Cancelar** o `/cancelar` vuelve al menú. Si la sesión se interrumpe, `/menu` y **Continuar creación** recuperan el paso guardado.
4. Tocá **Aprobar y crear proyecto**. Desde ese momento podés escribir una consigna que empiece con el nombre del proyecto seguido de dos puntos. Podés generar y revisar borradores antes de configurar sus destinos.

El relay guarda las conversaciones y, tras aprobación, la configuración operativa, la memoria editorial Markdown y los aportes originales en secciones separadas de un registro local por proyecto, bajo `/data/alt-drafts/profile-conversations` y `/data/alt-drafts/projects`. El catálogo incorpora el proyecto aprobado inmediatamente y lo vuelve a cargar al iniciar. Ambos directorios quedan en el volumen editorial y deben incluirse en su respaldo. El catálogo del prototipo se comparte dentro de la instancia con los usuarios autorizados. Los perfiles existentes mantienen sus archivos y su clasificación. Para revertir el despliegue, usá la imagen anterior del relay con los mismos montajes y conservá ambos directorios.

## Editar, recuperar y archivar

En **Mis proyectos**, elegí un proyecto y tocá **Editar perfil**. Describí los cambios con tus propias palabras. Gemini propone reemplazos puntuales sobre el Markdown vigente, o sobre la propuesta anterior si elegiste **Seguir editando**. Los fragmentos fuera de esos reemplazos se conservan. **Guardar cambios** activa una versión nueva. **Cancelar** conserva la vigente. El nombre visible y los alias pueden cambiar, y el identificador interno, destinos, archivos y publicaciones existentes conservan su vínculo.

**Consultar perfil** muestra la versión vigente. En **Versiones anteriores** podés leer una versión y elegir **Recuperar esta versión**. Al guardar, la recuperación crea una versión nueva y conserva el historial. Los borradores anteriores mantienen su referencia editorial.

**Eliminar proyecto** pide confirmación y lo archiva de manera recuperable. El proyecto sale del catálogo de clasificación y se bloquean sus nuevas generaciones y envíos. **Proyectos archivados** permite recuperarlo sin duplicarlo. Los datos locales y los mensajes ya distribuidos se conservan.

Las operaciones de perfil se mantienen separadas de la captura editorial y de Review Hub. El catálogo admite hasta 100 proyectos activos. La edición usa solo texto y la autorización persistente de Gemini. PM-01 es creación conversacional, PM-02 es administración inteligente y PM-03 incorporará inteligencia documental y fuentes de referencia.
