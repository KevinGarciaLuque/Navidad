import { Copy, Download, ExternalLink, MessageCircle, MonitorPlay, QrCode, TriangleAlert } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { invitationUrl, type Invitation } from '../../../lib/invitation';
import { toast, toastError } from '../../../lib/toast';
import { Action, Card } from '../ui';

const linkClass = 'inline-flex items-center gap-2 rounded-full bg-ivory/5 px-5 py-2.5 text-sm font-semibold text-ivory ring-1 ring-ivory/15 hover:bg-ivory/10';

export function SharePanel({ invitation, codigo }: { invitation: Invitation; codigo: string }) {
  const url = invitationUrl(invitation.slug);
  const c = invitation.contenido;
  const [text, setText] = useState(`💌 ${c.frase}\n\n${c.encabezado}: ${c.titulo}\n\nAbre tu invitación aquí:`);
  const [qr, setQr] = useState('');

  useEffect(() => {
    QRCode.toDataURL(url, { width: 1200, margin: 2, errorCorrectionLevel: 'Q', color: { dark: '#081f19', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [url]);

  const copy = () => navigator.clipboard.writeText(url).then(() => toast('Enlace copiado'), (e) => toastError(e, 'No se pudo copiar'));

  return (
    <div className="space-y-5">
      {!invitation.publicada && (
        <p className="flex items-center gap-3 rounded-2xl bg-amber-500/15 px-4 py-3 text-sm text-amber-100 ring-1 ring-amber-300/40">
          <TriangleAlert className="h-5 w-5 shrink-0" /> La invitación está en borrador. Publícala antes de compartirla.
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Enviar por WhatsApp" icon={<MessageCircle className="h-5 w-5" />}>
          <textarea className="input min-h-36" value={text} onChange={(e) => setText(e.target.value)} aria-label="Texto del mensaje" />
          <p className="mt-2 break-all font-mono text-sm text-gold-200">{url}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-2.5 text-sm font-semibold text-[#06351a] hover:brightness-110"
            >
              <MessageCircle className="h-4 w-4" /> Compartir
            </a>
            <Action icon={<Copy className="h-4 w-4" />} onClick={() => void copy()}>Copiar enlace</Action>
            {invitation.publicada && (
              <a href={url} target="_blank" rel="noreferrer" className={linkClass}>
                <ExternalLink className="h-4 w-4" /> Abrir
              </a>
            )}
          </div>
        </Card>

        <Card title="Código QR" icon={<QrCode className="h-5 w-5" />}>
          <div className="flex flex-col items-center gap-4">
            {qr && <img src={qr} alt="Código QR de la invitación" className="w-56 rounded-2xl" />}
            <p className="text-center text-sm text-ivory/60">Imprímelo en las tarjetas o ponlo en las mesas.</p>
            {qr && (
              <a href={qr} download={`qr-${invitation.slug}.png`} className={linkClass}>
                <Download className="h-4 w-4" /> Descargar PNG
              </a>
            )}
          </div>
        </Card>
      </div>

      <Card title="Pantalla grande para el día del evento" icon={<MonitorPlay className="h-5 w-5" />}>
        <p className="mb-4 text-sm text-ivory/60">
          Proyecta el corazón en el salón: cada mensaje aprobado vuela a su lugar en vivo, con un QR para que los invitados escriban desde su celular.
        </p>
        <a href={`/auditorio/${codigo}`} target="_blank" rel="noreferrer" className={linkClass}>
          <MonitorPlay className="h-4 w-4" /> Abrir pantalla del corazón
        </a>
      </Card>
    </div>
  );
}
