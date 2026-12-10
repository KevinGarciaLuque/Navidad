import { APP_NAME } from './brand';
import type { PublicState } from './types';

/** Cómo se presenta un muro: con los datos de su invitación o, si no tiene, con el nombre del evento. */
export function wallBrand(state: PublicState | null | undefined) {
  return {
    titulo: state?.invitacion?.titulo ?? state?.event.nombre ?? '',
    encabezado: state?.invitacion?.encabezado ?? APP_NAME,
  };
}
