'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
} from '@/app/(auth)/actions';
import { initialAuthActionState } from '@/lib/auth/types';

type AuthMode = 'login' | 'signup' | 'forgot-password' | 'update-password';

const modeCopy: Record<
  AuthMode,
  { title: string; description: string; submit: string }
> = {
  login: {
    title: 'Acesse sua conta',
    description: 'Entre para continuar seus estudos com pesquisa científica.',
    submit: 'Entrar',
  },
  signup: {
    title: 'Crie sua conta gratuita',
    description: 'Um espaço acadêmico para explorar a literatura veterinária.',
    submit: 'Criar conta',
  },
  'forgot-password': {
    title: 'Recupere sua senha',
    description: 'Enviaremos um link para o endereço associado à sua conta.',
    submit: 'Enviar link de recuperação',
  },
  'update-password': {
    title: 'Escolha uma nova senha',
    description: 'Use pelo menos 8 caracteres e confirme a senha.',
    submit: 'Atualizar senha',
  },
};

const actions = {
  login: signInAction,
  signup: signUpAction,
  'forgot-password': requestPasswordResetAction,
  'update-password': updatePasswordAction,
};

export function AuthForm({
  mode,
  notice,
}: {
  mode: AuthMode;
  notice?: string;
}) {
  const [state, formAction, pending] = useActionState(
    actions[mode],
    initialAuthActionState,
  );
  const isPasswordForm = mode === 'login' || mode === 'signup';
  const isNewPassword = mode === 'signup' || mode === 'update-password';
  const showEmail = mode !== 'update-password';

  return (
    <div>
      <h1 className="text-foreground font-serif text-3xl tracking-tight sm:text-4xl">
        {modeCopy[mode].title}
      </h1>
      <p className="text-muted mt-3 text-sm leading-6">
        {modeCopy[mode].description}
      </p>

      {notice && (
        <p
          aria-live="polite"
          className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
          role="alert"
        >
          {notice}
        </p>
      )}

      <form action={formAction} className="mt-8 space-y-5">
        {showEmail && (
          <div>
            <label
              className="text-foreground mb-2 block text-sm font-medium"
              htmlFor="email"
            >
              E-mail
            </label>
            <input
              autoComplete="email"
              className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-12 w-full rounded-xl border bg-white px-4 text-sm transition outline-none focus:ring-3"
              id="email"
              maxLength={254}
              name="email"
              required
              type="email"
            />
          </div>
        )}

        {isPasswordForm && (
          <PasswordField
            autoComplete={
              mode === 'signup' ? 'new-password' : 'current-password'
            }
            label="Senha"
            name="password"
            requireStrong={mode === 'signup'}
          />
        )}

        {mode === 'update-password' && (
          <PasswordField
            autoComplete="new-password"
            label="Nova senha"
            name="password"
            requireStrong
          />
        )}

        {isNewPassword && (
          <PasswordField
            autoComplete="new-password"
            label="Confirme a senha"
            name="confirmPassword"
            requireStrong
          />
        )}

        {state.message && (
          <p
            aria-live="polite"
            className={`rounded-xl px-4 py-3 text-sm leading-6 ${
              state.status === 'error'
                ? 'bg-red-50 text-red-800'
                : 'bg-mist text-primary-strong'
            }`}
            role={state.status === 'error' ? 'alert' : 'status'}
          >
            {state.message}
          </p>
        )}

        <Button className="w-full" disabled={pending} type="submit">
          {pending ? 'Aguarde…' : modeCopy[mode].submit}
        </Button>
      </form>

      <div className="text-muted mt-6 space-y-3 text-center text-sm">
        {mode === 'login' && (
          <p>
            <Link
              className="text-primary font-medium hover:underline"
              href="/forgot-password"
            >
              Esqueceu sua senha?
            </Link>
          </p>
        )}
        {mode === 'login' && (
          <p>
            Ainda não tem conta?{' '}
            <Link
              className="text-primary font-semibold hover:underline"
              href="/signup"
            >
              Cadastre-se
            </Link>
          </p>
        )}
        {mode === 'signup' && (
          <p>
            Já tem uma conta?{' '}
            <Link
              className="text-primary font-semibold hover:underline"
              href="/login"
            >
              Entrar
            </Link>
          </p>
        )}
        {(mode === 'forgot-password' || mode === 'update-password') && (
          <p>
            <Link
              className="text-primary font-semibold hover:underline"
              href="/login"
            >
              Voltar para o login
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

function PasswordField({
  autoComplete,
  label,
  name,
  requireStrong,
}: {
  autoComplete: string;
  label: string;
  name: string;
  requireStrong: boolean;
}) {
  return (
    <div>
      <label
        className="text-foreground mb-2 block text-sm font-medium"
        htmlFor={name}
      >
        {label}
      </label>
      <input
        autoComplete={autoComplete}
        className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-12 w-full rounded-xl border bg-white px-4 text-sm transition outline-none focus:ring-3"
        id={name}
        maxLength={72}
        minLength={requireStrong ? 8 : 1}
        name={name}
        required
        type="password"
      />
    </div>
  );
}
