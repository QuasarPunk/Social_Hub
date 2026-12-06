# Connection Manager · CM-01

CM-01 quedó aprobado por el operador en producción en `93549cb`. El 6 de diciembre de 2026, el operador confirmó el funcionamiento de Connection Manager y Social Publisher con la primera publicación de Social Hub ante una audiencia real, en el canal de Telegram de Ecoaldea Lamat. La verificación automatizada previa superó 91 pruebas con Telegram simulado. CM-02 es la próxima misión y queda pendiente de instrucciones.

En el chat privado con el bot, abrí **Mis proyectos → Proyecto → Redes y destinos**. Telegram es la plataforma disponible. **Conectar grupo o canal** abre dos selectores nativos. Elegí un chat que administres, revisá el nombre que devuelve Telegram y tocá **Confirmar conexión**.

Si el destino no aparece, usá **Agregar a grupo** o **Agregar a canal** y volvé a seleccionarlo. En grupos, el bot necesita enviar texto y fotos. En canales, necesita ser administrador con permiso para publicar mensajes. Social Hub consulta getChat y getChatMember para comprobar el tipo, la membresía del bot y el rol del usuario. Telegram solo garantiza la consulta del rol de otros usuarios si el bot es administrador. Si tu grupo limita la verificación, revisá el rol del bot. La administración requiere el chat privado y un cliente que admita el selector nativo. [Bot API de Telegram](https://core.telegram.org/bots/api#keyboardbuttonrequestchat) · [Enlaces para agregar bots](https://core.telegram.org/api/links#groupchannel-bot-links)

En **Consultar destinos**, elegí una conexión para ver su nombre, tipo y disponibilidad. **Verificar permisos** vuelve a consultar Telegram. La persona responsable puede cambiar el nombre visible o confirmar la desconexión. Las conexiones heredadas sin responsable siguen bajo el acceso autorizado al proyecto. Desconectar conserva las asociaciones de otros proyectos, el bot en el chat y el historial de envíos.

Si un borrador aprobado carece de destinos disponibles, **Conectar o verificar destinos** abre el mismo menú. Al confirmar una conexión regresás a la selección con la versión aprobada y sus fotos. La distribución exige seleccionar un destino y pulsar **Publicar**. Si se pierden permisos, volvé a verificarlos y usá **Reintentar fallidos** para los envíos confirmados como fallidos.

## Persistencia y operación

- El relay conserva un solo consumidor de Telegram. Procesa ChatShared y my_chat_member junto a los mensajes y callbacks existentes. El enlace de grupo lleva un token temporal asociado al usuario y al proyecto. Una notificación de membresía por sí sola no conecta un destino.
- Producción conserva `destinations.json` en el directorio privado del overlay. El relay escribe de forma atómica y mantiene el contrato de Social Publisher. Los registros previos se conservan y adoptan tipo y estado al verificarlos. Desarrollo usa `/data/alt-drafts/destinations.json` en su propio volumen.
- Los campos adicionales son `destination_type`, `connection_status` y `owner_user_id`. Las sesiones viven en `/data/alt-drafts/connections`. Los destinos quedan separados de los chats que pueden dar órdenes al bot. Los datos quedan fuera de Git y estas operaciones no usan Gemini.

## Validación humana

1. Desde un proyecto de prueba, conectá un grupo privado y un canal privado que administres. Verificá el nombre, el tipo y el estado de cada uno.
2. Conectá el mismo grupo a otro proyecto y desconectalo del primero. Comprobá que el segundo conserve su asociación. Desde el canal, quitá el permiso de publicar, comprobá el estado y después restauralo y volvé a verificar.
3. En un proyecto sin destinos, aprobá un borrador ficticio con una foto. Conectá un destino desde la aprobación y comprobá que vuelva a mostrarse la selección del mismo borrador. Si querés validar la distribución, seleccioná el destino privado, activá las fotos y confirmá.
