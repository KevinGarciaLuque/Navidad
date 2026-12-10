/** Identidad del producto. Para cambiar el nombre, basta con editar aquí (y el título en index.html). */
export const APP_NAME = 'Alavela';
export const TAGLINE = 'Invitaciones que cobran vida';

/**
 * WhatsApp de ventas (con código de país, solo dígitos). Se define con VITE_CONTACT_WHATSAPP.
 * Sin él, los botones de contacto de la página principal no se muestran.
 */
const phone = ((import.meta.env.VITE_CONTACT_WHATSAPP as string | undefined) ?? '').replace(/\D/g, '');
export const CONTACT_URL = phone
  ? `https://wa.me/${phone}?text=${encodeURIComponent(`¡Hola! Quiero una invitación de ${APP_NAME} para mi evento.`)}`
  : null;
