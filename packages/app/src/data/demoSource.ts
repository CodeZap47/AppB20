import type { DemoDataSource } from './demo';
import type { DataSource } from './types';

/**
 * Indica si la fuente es la de datos de prueba en memoria. Comprueba la marca `simulated`
 * en lugar de usar `instanceof`, para que el bundle de producción no incluya los fixtures
 * de la demo; el import de tipo se elimina al compilar.
 */
export function isDemoSource(source: DataSource): source is DemoDataSource {
  return source.simulated === true;
}
