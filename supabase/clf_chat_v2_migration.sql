/* ==========================================================================
   Clash Lab Fitness: Chat v2 (Reactions & Private Shareable Media)
   Project: rvktkrodnkfktvpbleib
   Safe, idempotent migration
   ========================================================================== */

/* 1. Add reactions JSONB + private media columns to public.messages */
alter table public.messages
  add column if not exists reactions jsonb not null default '{}'::jsonb,
  add column if not exists media_path text,
  add column if not exists media_type text,
  add column if not exists media_name text;

update public.messages
set reactions = '{}'::jsonb
where reactions is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'messages_media_type_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_media_type_check
      check (media_type is null or media_type in ('image', 'video'));
  end if;
end $$;

/* 2. Create PRIVATE chat-media Storage bucket (25 MB limit, photos + form-check videos) */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  false,
  26214400,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/x-m4v'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = 26214400,
    allowed_mime_types = excluded.allowed_mime_types;

/* 3. Strict private RLS policies for chat-media (<client_id>/<filename>) */
drop policy if exists "chat_media_read" on storage.objects;
create policy "chat_media_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'chat-media'
    and (
      lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'kyle@clashlabfitness.com',
        'clashlabfitness@gmail.com',
        'kylemdev@gmail.com'
      )
      or (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (
          public.is_coach_of(((storage.foldername(name))[1])::uuid)
          or public.is_client_self(((storage.foldername(name))[1])::uuid)
        )
      )
    )
  );

drop policy if exists "chat_media_write" on storage.objects;
create policy "chat_media_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (
      lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'kyle@clashlabfitness.com',
        'clashlabfitness@gmail.com',
        'kylemdev@gmail.com'
      )
      or (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (
          public.is_coach_of(((storage.foldername(name))[1])::uuid)
          or public.is_client_self(((storage.foldername(name))[1])::uuid)
        )
      )
    )
  );

drop policy if exists "chat_media_delete" on storage.objects;
create policy "chat_media_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'chat-media'
    and (
      lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'kyle@clashlabfitness.com',
        'clashlabfitness@gmail.com',
        'kylemdev@gmail.com'
      )
      or (
        (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and (
          public.is_coach_of(((storage.foldername(name))[1])::uuid)
          or public.is_client_self(((storage.foldername(name))[1])::uuid)
        )
      )
    )
  );

/* 4. Atomic reaction toggle RPC (syncs live via Realtime UPDATE on public.messages) */
create or replace function public.toggle_message_reaction(
  p_message_id uuid,
  p_reaction text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_msg public.messages%rowtype;
  v_is_coach boolean := false;
  v_is_client boolean := false;
  v_actor text;
  v_key text := lower(trim(coalesce(p_reaction, '')));
  v_reactions jsonb;
  v_cur jsonb;
  v_next jsonb;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if v_key not in ('thumbs_up', 'check', 'flame', 'heart', 'bolt', 'question') then
    raise exception 'Unsupported reaction';
  end if;

  select *
  into v_msg
  from public.messages
  where id = p_message_id
  for update;

  if v_msg.id is null then
    raise exception 'Message not found';
  end if;

  v_is_coach := v_email in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com', 'kylemdev@gmail.com')
    or public.is_coach_of(v_msg.client_id);
  v_is_client := public.is_client_self(v_msg.client_id);

  if not v_is_coach and not v_is_client then
    raise exception 'Unauthorized';
  end if;

  v_actor := case when v_is_coach then 'coach' else 'client' end;
  v_reactions := coalesce(v_msg.reactions, '{}'::jsonb);
  v_cur := coalesce(v_reactions -> v_key, '[]'::jsonb);

  if v_cur ? v_actor then
    select coalesce(jsonb_agg(val), '[]'::jsonb)
    into v_next
    from jsonb_array_elements_text(v_cur) as val
    where val <> v_actor;
  else
    v_next := v_cur || to_jsonb(v_actor);
  end if;

  if jsonb_array_length(v_next) = 0 then
    v_reactions := v_reactions - v_key;
  else
    v_reactions := jsonb_set(v_reactions, array[v_key], v_next, true);
  end if;

  update public.messages
  set reactions = v_reactions
  where id = p_message_id;

  return jsonb_build_object(
    'ok', true,
    'message_id', p_message_id,
    'reactions', v_reactions
  );
end;
$$;

revoke all on function public.toggle_message_reaction(uuid, text) from public, anon;
grant execute on function public.toggle_message_reaction(uuid, text) to authenticated, service_role;

/* 5. Update message trigger to forward media metadata so photo/video messages also send alerts */
create or replace function public.trg_notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform net.http_post(
      url := 'https://rvktkrodnkfktvpbleib.supabase.co/functions/v1/clf-automations',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'action', 'notify_chat_message',
        'source', 'db_trigger',
        'message_id', new.id,
        'client_id', new.client_id,
        'sender_role', new.sender_role,
        'body', coalesce(new.body, ''),
        'media_type', new.media_type,
        'media_name', new.media_name
      )
    );
  exception when others then
    null;
  end;
  return new;
end;
$$;

/* 6. Ensure messages updates broadcast cleanly via Supabase Realtime */
alter table public.messages replica identity full;
