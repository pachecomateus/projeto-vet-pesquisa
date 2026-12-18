import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Recuperar senha | VetPesquisa',
};

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot-password" />;
}
