'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  newPasswordSchema,
  passwordResetRequestSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/auth/schemas';
import { getAppOrigin } from '@/lib/auth/redirect';
import type { AuthActionState } from '@/lib/auth/types';
import { getSupabasePublicEnvironment } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';

const notConfigured: AuthActionState = {
  status: 'error',
  message: 'A autenticação ainda não está configurada para este ambiente.',
};

function getAuthCallbackUrl(nextPath: string): string | null {
  try {
    const callback = new URL('/auth/callback', getAppOrigin());
    callback.searchParams.set('next', nextPath);
    return callback.toString();
  } catch {
    return null;
  }
}

async function getConfiguredClient() {
  try {
    if (!getSupabasePublicEnvironment()) {
      return null;
    }

    return await createClient();
  } catch {
    return null;
  }
}

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const input = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!input.success) {
    return {
      status: 'error',
      message: 'Confira o e-mail e a senha informados.',
    };
  }

  const supabase = await getConfiguredClient();

  if (!supabase) {
    return notConfigured;
  }

  try {
    const { error } = await supabase.auth.signInWithPassword(input.data);

    if (error) {
      return { status: 'error', message: 'E-mail ou senha inválidos.' };
    }
  } catch {
    return { status: 'error', message: 'Não foi possível entrar agora.' };
  }

  redirect('/app');
}

export async function signUpAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const input = signUpSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!input.success) {
    return {
      status: 'error',
      message: 'Confira o e-mail e confirme se as senhas coincidem.',
    };
  }

  const supabase = await getConfiguredClient();

  if (!supabase) {
    return notConfigured;
  }

  const emailRedirectTo = getAuthCallbackUrl('/app');

  if (!emailRedirectTo) {
    return notConfigured;
  }

  let hasSession = false;

  try {
    const { data, error } = await supabase.auth.signUp({
      email: input.data.email,
      password: input.data.password,
      options: { emailRedirectTo },
    });

    if (error) {
      return {
        status: 'error',
        message:
          'Não foi possível iniciar o cadastro. Confira os dados e tente novamente.',
      };
    }

    hasSession = Boolean(data.session);
  } catch {
    return {
      status: 'error',
      message: 'Não foi possível iniciar o cadastro. Tente novamente.',
    };
  }

  if (hasSession) {
    redirect('/app');
  }

  return {
    status: 'success',
    message: 'Cadastro iniciado. Confira seu e-mail para confirmar a conta.',
  };
}

export async function requestPasswordResetAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const input = passwordResetRequestSchema.safeParse({
    email: formData.get('email'),
  });

  if (!input.success) {
    return { status: 'error', message: 'Informe um e-mail válido.' };
  }

  const supabase = await getConfiguredClient();

  if (!supabase) {
    return notConfigured;
  }

  const redirectTo = getAuthCallbackUrl('/auth/update-password');

  if (!redirectTo) {
    return notConfigured;
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      input.data.email,
      { redirectTo },
    );

    if (error) {
      return {
        status: 'error',
        message: 'Não foi possível solicitar a recuperação agora.',
      };
    }
  } catch {
    return {
      status: 'error',
      message: 'Não foi possível solicitar a recuperação agora.',
    };
  }

  return {
    status: 'success',
    message:
      'Se o endereço puder receber a recuperação, enviaremos as instruções por e-mail.',
  };
}

export async function updatePasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const input = newPasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!input.success) {
    return {
      status: 'error',
      message:
        'Confira se a senha tem pelo menos 8 caracteres e se as senhas coincidem.',
    };
  }

  const supabase = await getConfiguredClient();

  if (!supabase) {
    return notConfigured;
  }

  try {
    const { error } = await supabase.auth.updateUser({
      password: input.data.password,
    });

    if (error) {
      return {
        status: 'error',
        message:
          'Não foi possível atualizar a senha. Solicite um novo link de recuperação.',
      };
    }
  } catch {
    return {
      status: 'error',
      message: 'Não foi possível atualizar a senha agora. Tente novamente.',
    };
  }

  revalidatePath('/app', 'layout');
  redirect('/app');
}

export async function signOutAction() {
  const supabase = await getConfiguredClient();

  if (supabase) {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Redirect to the public page even if the auth service is unavailable.
    }
  }

  redirect('/');
}
