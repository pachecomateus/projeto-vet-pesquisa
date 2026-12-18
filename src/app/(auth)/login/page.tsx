import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Entrar | VetPesquisa',
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  return (
    <Suspense fallback={<AuthForm mode="login" />}>
      <LoginNotice searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginNotice({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  const { auth } = await searchParams;
  const notice =
    auth === 'setup'
      ? 'A autenticação ainda não está configurada para este ambiente.'
      : auth === 'callback-error'
        ? 'O link expirou ou não pôde ser validado. Solicite um novo link e tente novamente.'
        : undefined;

  return <AuthForm mode="login" notice={notice} />;
}
