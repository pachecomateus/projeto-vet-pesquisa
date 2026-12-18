import type { Metadata } from 'next';
import { ProfileForm } from '@/components/auth/profile-form';
import { requireUser } from '@/lib/auth/require-user';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Meu perfil | VetPesquisa',
};

type Profile = {
  displayName: string | null;
  institution: string | null;
  semester: number | null;
};

export default async function AccountPage() {
  const user = await requireUser();
  let profile: Profile | null = null;
  let profileError = false;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('display_name, institution, semester')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      profileError = true;
    } else if (data) {
      profile = {
        displayName: data.display_name,
        institution: data.institution,
        semester: data.semester,
      };
    }
  } catch {
    profileError = true;
  }

  return (
    <div className="border-line mx-auto max-w-3xl rounded-[2rem] border bg-white p-6 shadow-sm sm:p-10">
      <p className="text-primary text-xs font-bold tracking-[0.18em] uppercase">
        Conta
      </p>
      <h1 className="mt-3 font-serif text-3xl tracking-tight sm:text-4xl">
        Meu perfil
      </h1>
      <p className="text-muted mt-3 text-sm leading-6">
        Nome, instituição e semestre são opcionais. Não informe dados de
        pacientes ou outras informações sensíveis.
      </p>

      {profileError && (
        <p
          className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          Não foi possível carregar os dados do perfil.
        </p>
      )}

      <ProfileForm profile={profile} />
    </div>
  );
}
