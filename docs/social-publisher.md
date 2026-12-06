# Social Publisher · Telegram

Al aprobar una publicación, el bot muestra los destinos activos del proyecto. Marcá los que correspondan y tocá **Publicar (N)** para confirmar. **Cancelar** cierra la selección y conserva la aprobación. Podés volver a abrir el menú con `/borrador` mientras sea la última captura clasificada.

La publicación usa el texto exacto de la versión aprobada y el relay existente. **Incluir fotos** agrega las fotos de la captura al envío. La casilla arranca desmarcada, así podés mantenerlas como referencia. Los audios, notas de voz y otros materiales de contexto se quedan en la captura. Si el texto cabe en el pie de foto de Telegram, viaja como pie de la primera imagen. Los textos más largos se envían por separado. Las fotos múltiples se agrupan en álbumes de hasta diez. El relay reutiliza identificadores de archivo obtenidos por el mismo bot. [Telegram Bot API](https://core.telegram.org/bots/api#sending-files)

## Conectar un destino privado de prueba

Usá **Mis proyectos → Proyecto → Redes y destinos** para conectar un grupo o canal desde el chat privado. Si la publicación ya está aprobada y carece de destinos, **Conectar o verificar destinos** permite conservarla y volver a su selección. El relay verifica permisos antes de enviar. Si el destino perdió acceso, verificá la conexión y reintentá los fallidos. [Connection Manager](connection-manager.md)

### Configuración local de instalaciones anteriores

1. Creá un supergrupo privado o un canal privado exclusivo para la prueba. Agregá `@YourSocialHub_bot`. En un canal, dale permiso de publicar como administrador. En un grupo, verificá que pueda enviar mensajes y fotos.
2. Copiá el enlace de un mensaje del destino desde Telegram. Para un enlace privado con forma `t.me/c/1234567890/42`, el ID técnico del ejemplo es `-1001234567890`. Se obtiene como `-(1000000000000 + 1234567890)`. Usá el ID del destino, nunca el del mensaje. [Enlaces de Telegram](https://core.telegram.org/api/links#message-links)
3. Guardá `destinations.json` como UTF-8 en `%LOCALAPPDATA%/SocialHub/alt-editorial-profiles/`, junto a los perfiles privados. Usá el ID real de tu destino de prueba y un identificador interno distinto por fila. Podés usar `active: false` para deshabilitar una fila. El relay relee el archivo al abrir un menú y confirmar. El destino queda separado del listado de chats autorizados para dar órdenes al bot.

Ejemplo ficticio:

```json
[
  {
    "id": "lamat-prueba",
    "project_id": "lamat",
    "platform": "telegram",
    "name": "Canal privado de prueba",
    "destination_id": -1001234567890,
    "active": true,
    "mode": "automatic"
  }
]
```

En Windows, el asistente local también acepta el enlace privado a un mensaje o un ID negativo de Bot API y verifica el chat y la membresía del bot antes de guardar. Ejemplo con un destino ficticio:

```powershell
node scripts/configure-telegram-destination.cjs 'https://t.me/c/1234567890/42' 'Canal privado de prueba' lamat quasarpunk
```

Usa `getMe`, `getChat` y `getChatMember` desde el relay activo. Solo guarda el destino si coinciden el nombre del chat y los permisos esperados. Después verifica el menú de cada proyecto con Telegram simulado. El polling sigue activo y la configuración no publica mensajes. El asistente local queda como opción operativa para instalaciones anteriores. Evitá editar el archivo mientras otro operador administra destinos desde el bot.

En tu chat privado con el bot, enviá una consigna ficticia de Lamat, revisá el borrador y tocá **Aprobar**. Seleccioná el destino de prueba y confirmá con **Publicar (1)**. Para probar fotos, enviá primero las imágenes, agregá el texto durante la captura y tocá **Generar publicación**. En la selección, activá **Incluir fotos** antes de confirmar.

## Resultados, reintentos y recuperación

El relay registra el resultado por destino y los IDs de mensajes aceptados en `/data/alt-drafts/publisher`. Incluí ese directorio en los respaldos del volumen editorial. **Reintentar fallidos** reanuda solo los envíos rechazados de forma confirmada o todavía pendientes de intentar. Las partes ya aceptadas y los destinos completados se conservan. Tras un timeout, una respuesta inválida o un reinicio durante un envío, revisá el destino directamente. El relay conserva la incertidumbre y evita el reenvío. Los borradores y la aprobación previa quedan intactos.

Esta versión distribuye a grupos o canales de Telegram por API oficial. La selección de fotos es por conjunto. Quedan pendientes las modalidades asistidas, los conectores externos, la configuración gráfica y un historial navegable. Para revertir el despliegue, restaurá la imagen local anterior del relay con sus overlays y montajes habituales. Conservá el volumen con recibos y decisiones.

## Validación

- **Automatizada.** Pasaron 91 pruebas de Node.js para CM-01 y el smoke aislado de n8n 2.48.6. El circuito usó Telegram simulado para texto, fotos, selección múltiple, cancelación, persistencia, envíos parciales, reintentos y prevención de duplicados.
- **Humana en laboratorio.** El operador confirmó la distribución exitosa en un grupo privado de pruebas y aprobó el flujo editorial y de publicación.
- **Humana ante una audiencia real.** El 6 de diciembre de 2026, Social Hub publicó por primera vez en el canal de Telegram de Ecoaldea Lamat. El operador confirmó el funcionamiento de Connection Manager y Social Publisher con CM-01 desplegado en `93549cb`. Fue el primer uso editorial efectivo fuera de los entornos de prueba. CM-02 es la próxima misión y queda pendiente de instrucciones.
