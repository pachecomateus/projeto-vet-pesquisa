create table public.message_sources (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  local_id text not null check (local_id ~ '^S([1-9]|10)$'),
  position smallint not null check (position between 1 and 6),
  snapshot jsonb not null
    check (jsonb_typeof(snapshot) = 'object')
    check (pg_catalog.octet_length(snapshot::text) <= 65536),
  created_at timestamptz not null default now(),
  unique (message_id, local_id),
  unique (message_id, position)
);

create index message_sources_message_position_idx
  on public.message_sources (message_id, position);

alter table public.message_sources enable row level security;

revoke all on table public.message_sources from anon, authenticated;
grant select, insert, delete on table public.message_sources to authenticated;

create policy message_sources_select_own_assistant_messages
  on public.message_sources
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.messages as message
      join public.conversations as conversation
        on conversation.id = message.conversation_id
      where message.id = message_sources.message_id
        and message.role = 'assistant'
        and conversation.user_id = (select auth.uid())
    )
  );

create policy message_sources_insert_own_assistant_messages
  on public.message_sources
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.messages as message
      join public.conversations as conversation
        on conversation.id = message.conversation_id
      where message.id = message_sources.message_id
        and message.role = 'assistant'
        and conversation.user_id = (select auth.uid())
    )
  );

create policy message_sources_delete_own_assistant_messages
  on public.message_sources
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.messages as message
      join public.conversations as conversation
        on conversation.id = message.conversation_id
      where message.id = message_sources.message_id
        and message.role = 'assistant'
        and conversation.user_id = (select auth.uid())
    )
  );

create or replace function public.save_research_answer(
  p_conversation_id uuid,
  p_content text,
  p_model text,
  p_provider_metadata jsonb,
  p_sources jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_message_id uuid;
  v_source jsonb;
  v_source_id text;
  v_source_snapshot jsonb;
  v_position bigint;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  perform 1
  from public.conversations as conversation
  where conversation.id = p_conversation_id;

  if not found then
    raise exception using errcode = '42501', message = 'Conversation not available';
  end if;

  if p_content is null
    or pg_catalog.char_length(pg_catalog.btrim(p_content)) not between 1 and 10000
  then
    raise exception using errcode = '22023', message = 'Invalid answer content';
  end if;

  if p_model is not null and pg_catalog.char_length(p_model) > 160 then
    raise exception using errcode = '22023', message = 'Invalid model identifier';
  end if;

  if p_provider_metadata is null
    or pg_catalog.jsonb_typeof(p_provider_metadata) <> 'object'
  then
    raise exception using errcode = '22023', message = 'Invalid provider metadata';
  end if;

  if p_sources is null or pg_catalog.jsonb_typeof(p_sources) <> 'array' then
    raise exception using errcode = '22023', message = 'Invalid source snapshots';
  end if;

  if pg_catalog.jsonb_array_length(p_sources) > 6 then
    raise exception using errcode = '22023', message = 'Too many source snapshots';
  end if;

  if pg_catalog.jsonb_typeof(p_provider_metadata -> 'citedSourceIds')
    is distinct from 'array'
  then
    raise exception using errcode = '22023', message = 'Invalid citation reference';
  end if;

  if pg_catalog.jsonb_array_length(p_provider_metadata -> 'citedSourceIds') > 6 then
    raise exception using errcode = '22023', message = 'Invalid citation reference';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_array_elements_text(
      p_provider_metadata -> 'citedSourceIds'
    ) as citation(value)
    where citation.value !~ '^S([1-9]|10)$'
      or not exists (
        select 1
        from pg_catalog.jsonb_array_elements(p_sources) as source(value)
        where source.value ->> 'localId' = citation.value
      )
  ) or exists (
    select 1
    from pg_catalog.regexp_matches(p_content, E'\\[(S[0-9]+)\\]', 'g') as marker(parts)
    where not exists (
      select 1
      from pg_catalog.jsonb_array_elements(p_sources) as source(value)
      where source.value ->> 'localId' = marker.parts[1]
    ) or not exists (
      select 1
      from pg_catalog.jsonb_array_elements_text(
        p_provider_metadata -> 'citedSourceIds'
      ) as citation(value)
      where citation.value = marker.parts[1]
    )
  ) then
    raise exception using errcode = '22023', message = 'Invalid citation reference';
  end if;

  insert into public.messages (
    conversation_id,
    role,
    content,
    status,
    model,
    provider_metadata
  )
  values (
    p_conversation_id,
    'assistant',
    pg_catalog.btrim(p_content),
    'complete',
    p_model,
    p_provider_metadata
  )
  returning id into v_message_id;

  for v_source, v_position in
    select item.value, item.ordinality
    from pg_catalog.jsonb_array_elements(p_sources) with ordinality as item(value, ordinality)
  loop
    v_source_id := v_source ->> 'localId';
    v_source_snapshot := v_source -> 'source';

    if v_source_id is null or v_source_id !~ '^S([1-9]|10)$'
      or pg_catalog.jsonb_typeof(v_source_snapshot) is distinct from 'object'
    then
      raise exception using errcode = '22023', message = 'Invalid source snapshot';
    end if;

    insert into public.message_sources (message_id, local_id, position, snapshot)
    values (v_message_id, v_source_id, v_position::smallint, v_source_snapshot);
  end loop;

  update public.conversations
  set updated_at = pg_catalog.now()
  where id = p_conversation_id;

  return v_message_id;
end;
$$;

revoke all on function public.save_research_answer(uuid, text, text, jsonb, jsonb)
  from public, anon;
grant execute on function public.save_research_answer(uuid, text, text, jsonb, jsonb)
  to authenticated;
