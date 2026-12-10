import { LoaderCircle, MailX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { InvitationView } from '../components/invitation/InvitationView';
import { ApiError } from '../lib/api';
import { invitationApi, type PublicInvitation } from '../lib/invitation';

export function InvitationPage() {
  const { slug = '' } = useParams();
  const [data, setData] = useState<PublicInvitation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invitationApi
      .view(slug.toLowerCase())
      .then(setData)
      .catch((e: ApiError) =>
        setError(e.status === 404 || e.status === 400 ? 'Esta invitación no está disponible. Verifica el enlace con quien te la envió.' : e.message),
      );
  }, [slug]);

  if (data) return <InvitationView data={data} />;
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#e8dac5] px-8 text-center text-[#4a2a2e]">
      {error ? (
        <>
          <MailX className="h-10 w-10" strokeWidth={1.3} />
          <p className="max-w-sm font-display text-2xl">{error}</p>
        </>
      ) : (
        <LoaderCircle className="h-8 w-8 animate-spin" aria-label="Cargando invitación" />
      )}
    </div>
  );
}
