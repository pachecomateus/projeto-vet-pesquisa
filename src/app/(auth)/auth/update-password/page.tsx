import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/auth-form';
import { requireUser } from '@/lib/auth/require-user';

export const metadata: Metadata = {
  title: 'Atualizar senha | VetPesquisa',
};

export default function UpdatePasswordPage() {
  return (
    <Suspense
      fallback={
        <p className="text-muted text-sm" role="status">
          Validando o link de recuperação…
        </p>
      }
    >
      <UpdatePasswordContent />
    </Suspense>
  );
}

async function UpdatePasswordContent() {
  await requireUser();
  return <AuthForm mode="update-password" />;
}
