import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { InvitationView } from '../../components/invitation/InvitationView';
import { adminApi } from '../../lib/adminApi';
import { useAdminSession } from '../../lib/adminSession';
import type { PublicInvitation } from '../../lib/invitation';

/** Muestra la invitación tal como se verá, aunque todavía sea borrador. */
export function AdminPreviewPage() {
  const id = Number(useParams().id);
  const session = useAdminSession();
  const [data, setData] = useState<PublicInvitation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    Promise.all([adminApi.invitation(id), adminApi.detail(id)])
      .then(([{ invitation }, { event }]) => {
        if (!invitation) return setError('Este evento no tiene invitación.');
        setData({ ...invitation, codigo: event.codigo, pregunta: event.pregunta });
      })
      .catch((e: Error) => setError(e.message));
  }, [id, session]);

  if (!session) return <Navigate to="/admin/login" replace />;
  if (data) {
    return (
      <>
        <p className="fixed left-1/2 top-2 z-[80] -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-4 py-1 text-xs text-white">Vista previa</p>
        <InvitationView data={data} preview />
      </>
    );
  }
  return (
    <div className="flex min-h-[100dvh] items-center justify-center">
      {error ? <p>{error}</p> : <LoaderCircle className="h-8 w-8 animate-spin" />}
    </div>
  );
}
