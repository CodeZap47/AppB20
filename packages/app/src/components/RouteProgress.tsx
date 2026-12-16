/**
 * Indica que el router está descargando la siguiente pantalla: cada ruta es un chunk aparte.
 * La barra aparece con un breve retraso (CSS) para que las cargas desde caché no parpadeen.
 * `data-route-loading` también permite que las pruebas esperen a que termine la carga.
 */
export function RouteProgress() {
  return <div className="route-progress" role="progressbar" aria-label="Cargando pantalla" data-route-loading="" />;
}
