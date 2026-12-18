'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { updateProfileAction } from '@/app/(app)/app/account/actions';
import { initialAuthActionState } from '@/lib/auth/types';

type ProfileValues = {
  displayName: string | null;
  institution: string | null;
  semester: number | null;
};

export function ProfileForm({ profile }: { profile: ProfileValues | null }) {
  const [state, formAction, pending] = useActionState(
    updateProfileAction,
    initialAuthActionState,
  );

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <div>
        <label
          className="text-foreground mb-2 block text-sm font-medium"
          htmlFor="displayName"
        >
          Nome de exibição{' '}
          <span className="text-muted font-normal">(opcional)</span>
        </label>
        <input
          autoComplete="name"
          className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-12 w-full rounded-xl border bg-white px-4 text-sm transition outline-none focus:ring-3"
          defaultValue={profile?.displayName ?? ''}
          id="displayName"
          maxLength={80}
          name="displayName"
        />
      </div>

      <div>
        <label
          className="text-foreground mb-2 block text-sm font-medium"
          htmlFor="institution"
        >
          Instituição <span className="text-muted font-normal">(opcional)</span>
        </label>
        <input
          autoComplete="organization"
          className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-12 w-full rounded-xl border bg-white px-4 text-sm transition outline-none focus:ring-3"
          defaultValue={profile?.institution ?? ''}
          id="institution"
          maxLength={160}
          name="institution"
        />
      </div>

      <div>
        <label
          className="text-foreground mb-2 block text-sm font-medium"
          htmlFor="semester"
        >
          Semestre <span className="text-muted font-normal">(opcional)</span>
        </label>
        <input
          className="border-line text-foreground focus:border-primary focus:ring-primary/10 min-h-12 w-full rounded-xl border bg-white px-4 text-sm transition outline-none focus:ring-3"
          defaultValue={profile?.semester ?? ''}
          id="semester"
          max={20}
          min={1}
          name="semester"
          type="number"
        />
      </div>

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

      <Button disabled={pending} type="submit">
        {pending ? 'Salvando…' : 'Salvar perfil'}
      </Button>
    </form>
  );
}
