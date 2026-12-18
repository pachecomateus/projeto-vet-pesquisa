create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Nova pesquisa',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_title_length check (
    char_length(btrim(title)) between 1 and 80
  )
);

create index conversations_user_updated_at_idx
  on public.conversations (user_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(btrim(content)) between 1 and 10000),
  status text not null default 'complete'
    check (status in ('pending', 'complete', 'failed')),
  model text,
  provider_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(provider_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index messages_conversation_created_at_idx
  on public.messages (conversation_id, created_at asc);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on table public.conversations, public.messages from anon, authenticated;
grant select, insert, delete on table public.conversations to authenticated;
grant update (title, updated_at) on table public.conversations to authenticated;
grant select, insert, delete on table public.messages to authenticated;

create policy conversations_select_own
  on public.conversations
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy conversations_insert_own
  on public.conversations
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy conversations_update_own
  on public.conversations
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy conversations_delete_own
  on public.conversations
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy messages_select_own_conversations
  on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations as conversation
      where conversation.id = conversation_id
        and conversation.user_id = (select auth.uid())
    )
  );

create policy messages_insert_own_conversations
  on public.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.conversations as conversation
      where conversation.id = conversation_id
        and conversation.user_id = (select auth.uid())
    )
  );

create policy messages_delete_own_conversations
  on public.messages
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.conversations as conversation
      where conversation.id = conversation_id
        and conversation.user_id = (select auth.uid())
    )
  );

create function public.set_conversation_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_conversation_updated_at() from public, anon, authenticated;

create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_conversation_updated_at();

create function public.create_demo_exchange(
  p_conversation_id uuid,
  p_question text,
  p_title text,
  p_assistant_content text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_question is null
    or pg_catalog.char_length(pg_catalog.btrim(p_question)) not between 1 and 1500
  then
    raise exception using errcode = '22023', message = 'Invalid question';
  end if;

  if p_assistant_content is null
    or pg_catalog.char_length(pg_catalog.btrim(p_assistant_content)) not between 1 and 5000
  then
    raise exception using errcode = '22023', message = 'Invalid demo response';
  end if;

  if p_conversation_id is null then
    if p_title is null
      or pg_catalog.char_length(pg_catalog.btrim(p_title)) not between 1 and 80
    then
      raise exception using errcode = '22023', message = 'Invalid conversation title';
    end if;

    insert into public.conversations (user_id, title)
    values (v_user_id, pg_catalog.btrim(p_title))
    returning id into v_conversation_id;
  else
    select conversation.id
    into v_conversation_id
    from public.conversations as conversation
    where conversation.id = p_conversation_id;

    if v_conversation_id is null then
      raise exception using errcode = '42501', message = 'Conversation not available';
    end if;
  end if;

  insert into public.messages (conversation_id, role, content, provider_metadata)
  values
    (v_conversation_id, 'user', p_question, '{"mode":"demo"}'::jsonb),
    (v_conversation_id, 'assistant', p_assistant_content, '{"mode":"demo"}'::jsonb);

  update public.conversations
  set updated_at = pg_catalog.now()
  where id = v_conversation_id;

  return v_conversation_id;
end;
$$;

revoke all on function public.create_demo_exchange(uuid, text, text, text)
  from public, anon;
grant execute on function public.create_demo_exchange(uuid, text, text, text)
  to authenticated;
