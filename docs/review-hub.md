# Review Hub

`/borrador` muestra el borrador del Editorial Bridge con **Aprobar**, **Editar**, **Regenerar** y **Descartar**. Cada botón corresponde a una captura y una versión. Solo el autor autorizado de la captura puede operar sobre ella.

- **Aprobar** congela la versión vigente como `APPROVED`, lista para una futura distribución.
- **Editar** reenvía la copia exacta para que puedas copiarla desde Telegram. Respondé al mensaje que te pide la versión completa. El relay guarda tu texto y muestra los cuatro botones de la versión nueva.
- **Regenerar** pide que respondas con instrucciones naturales de cambio. Gemini recibe el Markdown del proyecto, la versión vigente y esas instrucciones. Para pruebas usá solo material ficticio autorizado. Si el proveedor falla, la versión vigente sigue disponible y podés volver a responder.
- **Descartar** cierra el registro como `DISCARDED` y conserva las versiones. Para ensayar esa acción después de aprobar otra publicación, creá una captura nueva.

Cada respuesta de edición o regeneración se vincula al mensaje de solicitud de Telegram. Si se abre otra solicitud para el mismo borrador, la más reciente queda vigente. Una versión nueva o una decisión final invalidan los botones anteriores. Repetir `/borrador` muestra el estado guardado. Ninguna acción publica en redes.

El lote `DRAFT` original permanece intacto. El relay guarda las versiones, su origen y la decisión final en `/data/alt-drafts/review`, dentro del volumen editorial. Incluí ese directorio en los respaldos. Los borradores existentes reciben botones al volver a pedir `/borrador`. Review Hub se activa con el relay oficial y conserva los workflows publicados. Para revertir, recuperá la imagen anterior del relay con los mismos overlays y montajes y conservá el directorio de revisión. [Arranque del relay](editorial-drafts.md#despliegue-y-reversión-del-puente)
