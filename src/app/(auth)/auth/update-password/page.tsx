import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { requireUser } from '@/lib/auth/require-user';

export const metadata: Metadata = {
  title: 'Atualizar senha | VetPesquisa',
};

export default async function UpdatePasswordPage() {
  await requireUser();
  return <AuthForm mode="update-password" />;
}
