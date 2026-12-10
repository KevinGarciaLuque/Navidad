import { QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { participateUrl } from '../../lib/config';

/** Código QR grande y de alto contraste para escanear desde cualquier punto del auditorio. */
export function QrPanel({ codigo, className = '', caption = 'Escanea y comparte tu pequeño gesto' }: { codigo: string; className?: string; caption?: string }) {
  const url = participateUrl(codigo);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'Q', margin: 1, color: { dark: '#081F19', light: '#FFF8E7' } })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="rounded-[2.2vh] bg-ivory p-[1.4vh] shadow-[0_0_0_0.4vh_rgba(212,175,55,.65),0_3vh_6vh_-2vh_rgba(0,0,0,.7)]">
        {/* SVG generado localmente por la librería qrcode a partir de nuestra propia URL */}
        <div className="h-[24vh] w-[24vh] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <p className="mt-[1.8vh] flex items-center gap-[0.8vh] text-[1.9vh] font-semibold text-ivory">
        <QrCode className="h-[2.2vh] w-[2.2vh] text-gold" /> {caption}
      </p>
      <p className="mt-[0.6vh] break-all text-center text-[1.45vh] text-ivory/55">{url.replace(/^https?:\/\//, '')}</p>
    </div>
  );
}
