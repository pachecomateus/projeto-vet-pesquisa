begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email)
values
  ('10000000-0000-4000-8000-000000000001', 'rls-user-a@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'rls-user-b@example.test');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);

select is(
  (
    select count(*)
    from public.profiles
    where id in (
      '10000000-0000-4000-8000-000000000001'::uuid,
      '10000000-0000-4000-8000-000000000002'::uuid
    )
  ),
  2::bigint,
  'the auth trigger creates a profile for each new user'
);

select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'INSERT'),
  'authenticated users cannot insert profiles directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'DELETE'),
  'authenticated users cannot delete profiles directly'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select results_eq(
  $$select id from public.profiles order by id$$,
  $$values ('10000000-0000-4000-8000-000000000001'::uuid)$$,
  'user A can read only their own profile'
);

select results_eq(
  $$update public.profiles
    set display_name = 'Estudante A'
    where id = '10000000-0000-4000-8000-000000000001'::uuid
    returning display_name$$,
  $$values ('Estudante A'::text)$$,
  'user A can update their own profile'
);

select is_empty(
  $$select id from public.profiles
    where id = '10000000-0000-4000-8000-000000000002'::uuid$$,
  'user A cannot read user B profile'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';

select results_eq(
  $$select id from public.profiles order by id$$,
  $$values ('10000000-0000-4000-8000-000000000002'::uuid)$$,
  'user B can read only their own profile'
);

select is_empty(
  $$select id from public.profiles
    where id = '10000000-0000-4000-8000-000000000001'::uuid$$,
  'user B cannot read user A profile'
);

select is_empty(
  $$update public.profiles
    set display_name = 'Alterado por B'
    where id = '10000000-0000-4000-8000-000000000001'::uuid
    returning id$$,
  'user B cannot update user A profile'
);

select * from finish();

rollback;
