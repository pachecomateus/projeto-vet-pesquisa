'use server';

import { revalidatePath } from 'next/cache';
import type { AuthActionState } from '@/lib/auth/types';
import { profileSchema } from '@/lib/auth/schemas';
import { requireUser } from '@/lib/auth/require-user';
import { createClient } from '@/lib/supabase/server';

export async function updateProfileAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const input = profileSchema.safeParse({
    displayName: formData.get('displayName'),
    institution: formData.get('institution'),
    semester: formData.get('semester'),
  });

  if (!input.success) {
    return {
      status: 'error',
      message: 'Confira os dados. O semestre deve estar entre 1 e 20.',
    };
  }

  const user = await requireUser();
  let saved = false;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('profiles')
      .update({
        display_name: input.data.displayName,
        institution: input.data.institution,
        semester: input.data.semester,
      })
      .eq('id', user.id)
      .select('id')
      .maybeSingle();

    saved = !error && Boolean(data);
  } catch {
    saved = false;
  }

  if (!saved) {
    return {
      status: 'error',
      message: 'Não foi possível salvar o perfil. Tente novamente.',
    };
  }

  revalidatePath('/app/account');

  return { status: 'success', message: 'Perfil atualizado.' };
}
