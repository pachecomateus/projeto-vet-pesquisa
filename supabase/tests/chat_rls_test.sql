begin;

create extension if not exists pgtap with schema extensions;

select plan(38);

insert into auth.users (id, email)
values
  ('20000000-0000-4000-8000-000000000001', 'chat-user-a@example.test'),
  ('20000000-0000-4000-8000-000000000002', 'chat-user-b@example.test');

insert into public.conversations (id, user_id, title)
values
  (
    '20000000-0000-4000-8000-000000000101',
    '20000000-0000-4000-8000-000000000001',
    'Conversa de A'
  ),
  (
    '20000000-0000-4000-8000-000000000102',
    '20000000-0000-4000-8000-000000000002',
    'Conversa de B'
  );

insert into public.messages (id, conversation_id, role, content)
values
  (
    '20000000-0000-4000-8000-000000000201',
    '20000000-0000-4000-8000-000000000101',
    'user',
    'Pergunta de A'
  ),
  (
    '20000000-0000-4000-8000-000000000202',
    '20000000-0000-4000-8000-000000000102',
    'user',
    'Pergunta de B'
  );

select ok(
  (select relrowsecurity from pg_class where oid = 'public.conversations'::regclass),
  'RLS is enabled on conversations'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.messages'::regclass),
  'RLS is enabled on messages'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.message_sources'::regclass),
  'RLS is enabled on message sources'
);

select ok(
  not has_table_privilege('anon', 'public.conversations', 'SELECT'),
  'anonymous users cannot select conversations'
);

select ok(
  not has_table_privilege('anon', 'public.conversations', 'INSERT'),
  'anonymous users cannot insert conversations'
);

select ok(
  not has_table_privilege('anon', 'public.message_sources', 'SELECT'),
  'anonymous users cannot select message sources'
);

select ok(
  not has_table_privilege('authenticated', 'public.messages', 'UPDATE'),
  'authenticated users cannot update saved messages'
);

select ok(
  not has_table_privilege('authenticated', 'public.message_sources', 'UPDATE'),
  'authenticated users cannot update saved source snapshots'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.create_demo_exchange(uuid,text,text,text)',
    'EXECUTE'
  ),
  'authenticated users can execute the demo exchange function'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.create_demo_exchange(uuid,text,text,text)',
    'EXECUTE'
  ),
  'anonymous users cannot execute the demo exchange function'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.save_research_answer(uuid,text,text,jsonb,jsonb)',
    'EXECUTE'
  ),
  'authenticated users can save a research answer'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.save_research_answer(uuid,text,text,jsonb,jsonb)',
    'EXECUTE'
  ),
  'anonymous users cannot save a research answer'
);

set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';

select results_eq(
  $$select id from public.conversations
    where id in (
      '20000000-0000-4000-8000-000000000101'::uuid,
      '20000000-0000-4000-8000-000000000102'::uuid
    ) order by id$$,
  $$values ('20000000-0000-4000-8000-000000000101'::uuid)$$,
  'user A can read only their own conversations'
);

select results_eq(
  $$select id from public.messages
    where id in (
      '20000000-0000-4000-8000-000000000201'::uuid,
      '20000000-0000-4000-8000-000000000202'::uuid
    ) order by id$$,
  $$values ('20000000-0000-4000-8000-000000000201'::uuid)$$,
  'user A can read messages in their conversations'
);

select is_empty(
  $$select id from public.conversations
    where id = '20000000-0000-4000-8000-000000000102'::uuid$$,
  'user A cannot read user B conversation'
);

select is_empty(
  $$select id from public.messages
    where id = '20000000-0000-4000-8000-000000000202'::uuid$$,
  'user A cannot read user B message'
);

select lives_ok(
  $$insert into public.conversations (id, user_id, title)
    values (
      '20000000-0000-4000-8000-000000000103'::uuid,
      '20000000-0000-4000-8000-000000000001'::uuid,
      'Conversa adicional de A'
    )$$,
  'user A can create their own conversation'
);

select throws_ok(
  $$insert into public.conversations (id, user_id, title)
    values (
      '20000000-0000-4000-8000-000000000104'::uuid,
      '20000000-0000-4000-8000-000000000002'::uuid,
      'Conversa indevida'
    )$$,
  '42501',
  'new row violates row-level security policy for table "conversations"',
  'user A cannot create a conversation for user B'
);

select results_eq(
  $$select public.create_demo_exchange(
      '20000000-0000-4000-8000-000000000101'::uuid,
      'Nova pergunta de A',
      'Título ignorado em conversa existente',
      'Resposta demonstrativa'
    )$$,
  $$values ('20000000-0000-4000-8000-000000000101'::uuid)$$,
  'user A can add a demo exchange to their own conversation'
);

select is(
  (select count(*) from public.messages
    where conversation_id = '20000000-0000-4000-8000-000000000101'::uuid),
  3::bigint,
  'the demo exchange inserts both messages atomically'
);

select lives_ok(
  $$select public.save_research_answer(
      '20000000-0000-4000-8000-000000000101'::uuid,
      'Síntese acadêmica [S1]',
      '@cf/zai-org/glm-4.7-flash',
      '{"provider":"cloudflare-workers-ai","promptVersion":"research-answer-v1","citedSourceIds":["S1"]}'::jsonb,
      '[{"localId":"S1","source":{"title":"Registro bibliográfico de teste","landingUrl":"https://example.test/article"}}]'::jsonb
    )$$,
  'user A atomically saves an answer and source snapshot'
);

select throws_ok(
  $$select public.save_research_answer(
      '20000000-0000-4000-8000-000000000101'::uuid,
      'Síntese sem fonte válida [S9]',
      '@cf/zai-org/glm-4.7-flash',
      '{"provider":"cloudflare-workers-ai","promptVersion":"research-answer-v1","citedSourceIds":["S9"]}'::jsonb,
      '[{"localId":"S1","source":{"title":"Registro bibliográfico de teste"}}]'::jsonb
    )$$,
  '22023',
  'Invalid citation reference',
  'the save function rejects citations without a matching snapshot'
);

select is(
  (select count(*) from public.message_sources
    where snapshot ->> 'title' = 'Registro bibliográfico de teste'),
  1::bigint,
  'the assistant answer snapshot is persisted'
);

select is(
  (select count(*) from public.messages
    where conversation_id = '20000000-0000-4000-8000-000000000101'::uuid
      and content = 'Síntese acadêmica [S1]'
      and provider_metadata ->> 'promptVersion' = 'research-answer-v1'),
  1::bigint,
  'the answer stores its versioned generation metadata'
);

select throws_ok(
  $$select public.create_demo_exchange(
      '20000000-0000-4000-8000-000000000102'::uuid,
      'Pergunta de A',
      'Título',
      'Resposta demonstrativa'
    )$$,
  '42501',
  'Conversation not available',
  'user A cannot add messages to user B conversation'
);

set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';

select results_eq(
  $$select id from public.conversations
    where id in (
      '20000000-0000-4000-8000-000000000101'::uuid,
      '20000000-0000-4000-8000-000000000102'::uuid
    ) order by id$$,
  $$values ('20000000-0000-4000-8000-000000000102'::uuid)$$,
  'user B can read only their own conversations'
);

select results_eq(
  $$select id from public.messages
    where id in (
      '20000000-0000-4000-8000-000000000201'::uuid,
      '20000000-0000-4000-8000-000000000202'::uuid
    ) order by id$$,
  $$values ('20000000-0000-4000-8000-000000000202'::uuid)$$,
  'user B can read messages in their conversations'
);

select is_empty(
  $$select id from public.conversations
    where id = '20000000-0000-4000-8000-000000000101'::uuid$$,
  'user B cannot read user A conversation'
);

select is_empty(
  $$select id from public.messages
    where id = '20000000-0000-4000-8000-000000000201'::uuid$$,
  'user B cannot read user A message'
);

select is_empty(
  $$select id from public.message_sources
    where snapshot ->> 'title' = 'Registro bibliográfico de teste'$$,
  'user B cannot read user A source snapshots'
);

select throws_ok(
  $$insert into public.message_sources (message_id, local_id, position, snapshot)
    values (
      '20000000-0000-4000-8000-000000000201'::uuid,
      'S2',
      1,
      '{"title":"Tentativa de acesso cruzado"}'::jsonb
    )$$,
  '42501',
  'new row violates row-level security policy for table "message_sources"',
  'user B cannot insert a source snapshot into user A messages'
);

select throws_ok(
  $$select public.save_research_answer(
      '20000000-0000-4000-8000-000000000101'::uuid,
      'Resposta indevida',
      null,
      '{}'::jsonb,
      '[]'::jsonb
    )$$,
  '42501',
  'Conversation not available',
  'user B cannot save an answer in user A conversation'
);

select is_empty(
  $$update public.conversations
    set title = 'Alterada por B'
    where id = '20000000-0000-4000-8000-000000000101'::uuid
    returning id$$,
  'user B cannot update user A conversation'
);

select is_empty(
  $$delete from public.conversations
    where id = '20000000-0000-4000-8000-000000000101'::uuid
    returning id$$,
  'user B cannot delete user A conversation'
);

select is_empty(
  $$delete from public.messages
    where id = '20000000-0000-4000-8000-000000000201'::uuid
    returning id$$,
  'user B cannot delete user A message'
);

set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';

select results_eq(
  $$delete from public.conversations
    where id = '20000000-0000-4000-8000-000000000101'::uuid
    returning id$$,
  $$values ('20000000-0000-4000-8000-000000000101'::uuid)$$,
  'user A can delete their own conversation'
);

select is(
  (select count(*) from public.messages
    where conversation_id = '20000000-0000-4000-8000-000000000101'::uuid),
  0::bigint,
  'deleting a conversation cascades to its messages'
);

select is(
  (select count(*) from public.message_sources),
  0::bigint,
  'deleting a conversation cascades to source snapshots'
);

select * from finish();

rollback;
