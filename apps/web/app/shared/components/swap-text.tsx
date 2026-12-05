/**
 * Texto de un botón que cambia al trabajar ("Enviar" → "Enviando…") sin cambiar su ancho: los dos ocupan la misma
 * celda y el botón mide lo que el más largo, así el vecino no se corre al presionar.
 */
export function SwapText({ busy, idle, busyText }: { busy: boolean; idle: string; busyText: string }) {
  return (
    <span className="grid">
      <span className={busy ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}>{idle}</span>
      <span aria-hidden={!busy} className={busy ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}>
        {busyText}
      </span>
    </span>
  );
}
