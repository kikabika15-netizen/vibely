-- VIBELY: ten persistent public/private chat rooms
-- Run this file in Supabase SQL Editor. Then set room 1's owner_user_id
-- to the UUID of the site owner's account (Authentication -> Users).

create table if not exists public.vibely_rooms (
  id integer primary key check (id between 1 and 10),
  name text not null,
  is_private boolean not null default false,
  owner_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.vibely_rooms (id, name, is_private)
values
 (1, 'غرفة المالكة', true),
 (2, 'الغرفة 2', false), (3, 'الغرفة 3', false),
 (4, 'الغرفة 4', false), (5, 'الغرفة 5', false),
 (6, 'الغرفة 6', false), (7, 'الغرفة 7', false),
 (8, 'الغرفة 8', false), (9, 'الغرفة 9', false),
 (10, 'الغرفة 10', false)
on conflict (id) do nothing;

create table if not exists public.vibely_room_members (
  room_id integer not null references public.vibely_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','host','member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.vibely_room_bans (
  room_id integer not null references public.vibely_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  banned_by uuid not null references auth.users(id),
  reason text,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.vibely_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id integer not null references public.vibely_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists vibely_room_messages_room_created_idx
  on public.vibely_room_messages(room_id, created_at);

alter table public.vibely_rooms enable row level security;
alter table public.vibely_room_members enable row level security;
alter table public.vibely_room_bans enable row level security;
alter table public.vibely_room_messages enable row level security;

drop policy if exists "rooms visible to signed in users" on public.vibely_rooms;
create policy "rooms visible to signed in users" on public.vibely_rooms
 for select to authenticated using (true);

create or replace function public.vibely_can_read_room(p_room_id integer)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid())
    or exists(select 1 from public.vibely_rooms where id=p_room_id and id=1 and owner_user_id=auth.uid());
$$;
create or replace function public.vibely_is_room_banned(p_room_id integer, p_user_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.vibely_room_bans where room_id=p_room_id and user_id=p_user_id);
$$;

drop policy if exists "members visible to room members" on public.vibely_room_members;
create policy "members visible to room members" on public.vibely_room_members
 for select to authenticated using (public.vibely_can_read_room(room_id));

drop policy if exists "room messages readable by members" on public.vibely_room_messages;
create policy "room messages readable by members" on public.vibely_room_messages
 for select to authenticated using (
   public.vibely_can_read_room(room_id)
 );

drop policy if exists "room messages sent by members" on public.vibely_room_messages;
create policy "room messages sent by members" on public.vibely_room_messages
 for insert to authenticated with check (
   sender_id = auth.uid()
   and public.vibely_can_read_room(room_id)
   and not public.vibely_is_room_banned(room_id, auth.uid())
 );

create or replace function public.vibely_join_room(p_room_id integer)
returns void language plpgsql security definer set search_path = public as $$
declare r public.vibely_rooms%rowtype;
begin
  if auth.uid() is null then raise exception 'يجب تسجيل الدخول أولاً'; end if;
  select * into r from public.vibely_rooms where id = p_room_id for update;
  if not found then raise exception 'الغرفة غير موجودة'; end if;
  if exists (select 1 from public.vibely_room_bans where room_id=p_room_id and user_id=auth.uid()) then
    raise exception 'تم حظرك نهائياً من هذه الغرفة';
  end if;
  if p_room_id = 1 and r.owner_user_id = auth.uid() then
    insert into public.vibely_room_members(room_id,user_id,role)
    values (1,auth.uid(),'owner') on conflict (room_id,user_id) do update set role='owner';
  elsif p_room_id = 1 and r.is_private then
    raise exception 'هذه الغرفة خاصة بمالكة الموقع';
  elsif p_room_id = 1 and not r.is_private then
    insert into public.vibely_room_members(room_id,user_id,role)
    values (1,auth.uid(),'member') on conflict (room_id,user_id) do nothing;
  else
    if r.is_private and not exists (
      select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid()
    ) then raise exception 'هذه الغرفة خاصة. يجب أن يدعوك رئيس الغرفة'; end if;
    if not r.is_private then
      -- The first member becomes host; row locking makes this atomic.
      if not exists (select 1 from public.vibely_room_members where room_id=p_room_id and role='host') then
        insert into public.vibely_room_members(room_id,user_id,role)
        values (p_room_id,auth.uid(),'host') on conflict (room_id,user_id) do nothing;
      end if;
      insert into public.vibely_room_members(room_id,user_id,role)
      values (p_room_id,auth.uid(),'member') on conflict (room_id,user_id) do nothing;
      if exists (select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid() and role='member')
         and not exists (select 1 from public.vibely_room_members where room_id=p_room_id and role='host') then
        update public.vibely_room_members set role='host' where room_id=p_room_id and user_id=auth.uid();
      end if;
    end if;
  end if;
end; $$;

create or replace function public.vibely_set_room_privacy(p_room_id integer, p_private boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
 if not exists (select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid() and role in ('host','owner'))
 then raise exception 'فقط رئيس الغرفة يستطيع تغيير الخصوصية'; end if;
 if p_room_id=1 and not exists (select 1 from public.vibely_rooms where id=1 and owner_user_id=auth.uid()) then raise exception 'هذه الصلاحية للمالكة فقط'; end if;
 update public.vibely_rooms set is_private=p_private where id=p_room_id;
end; $$;

create or replace function public.vibely_invite_to_room(p_room_id integer, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
 if not exists (select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid() and role in ('host','owner'))
 then raise exception 'فقط رئيس الغرفة يستطيع دعوة الأعضاء'; end if;
 if exists (select 1 from public.vibely_room_bans where room_id=p_room_id and user_id=p_user_id)
 then raise exception 'هذا العضو محظور من الغرفة'; end if;
 insert into public.vibely_room_members(room_id,user_id,role) values(p_room_id,p_user_id,'member')
 on conflict (room_id,user_id) do nothing;
end; $$;

create or replace function public.vibely_ban_from_room(p_room_id integer, p_user_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
 if not exists (select 1 from public.vibely_room_members where room_id=p_room_id and user_id=auth.uid() and role in ('host','owner'))
 then raise exception 'فقط رئيس الغرفة يستطيع الطرد والحظر'; end if;
 if p_user_id=auth.uid() then raise exception 'لا يمكنك حظر نفسك'; end if;
 if exists (select 1 from public.vibely_room_members where room_id=p_room_id and user_id=p_user_id and role in ('host','owner'))
 then raise exception 'لا يمكن حظر رئيس الغرفة'; end if;
 insert into public.vibely_room_bans(room_id,user_id,banned_by,reason)
 values(p_room_id,p_user_id,auth.uid(),p_reason)
 on conflict (room_id,user_id) do nothing;
 delete from public.vibely_room_members where room_id=p_room_id and user_id=p_user_id;
end; $$;

grant execute on function public.vibely_join_room(integer) to authenticated;
grant execute on function public.vibely_set_room_privacy(integer,boolean) to authenticated;
grant execute on function public.vibely_invite_to_room(integer,uuid) to authenticated;
grant execute on function public.vibely_ban_from_room(integer,uuid,text) to authenticated;
grant select on public.vibely_rooms, public.vibely_room_members, public.vibely_room_messages to authenticated;
grant insert on public.vibely_room_messages to authenticated;

-- IMPORTANT: configure room 1 once after running the migration:
-- update public.vibely_rooms set owner_user_id = 'YOUR_AUTH_USER_UUID' where id = 1;

-- Realtime updates for room chat (safe to run more than once).
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='vibely_room_messages'
  ) then
    alter publication supabase_realtime add table public.vibely_room_messages;
  end if;
end $$;

-- Voice notes are stored under the authenticated user's existing media folder.
drop policy if exists "vibely room audio upload" on storage.objects;
create policy "vibely room audio upload" on storage.objects
 for insert to authenticated with check (
   bucket_id='vibely-media' and (storage.foldername(name))[1]=auth.uid()::text
 );
drop policy if exists "vibely room audio read" on storage.objects;
create policy "vibely room audio read" on storage.objects
 for select to authenticated using (
   bucket_id='vibely-media' and (
     (storage.foldername(name))[1]=auth.uid()::text
     or ((storage.foldername(name))[2]='rooms'
         and public.vibely_can_read_room(((storage.foldername(name))[3])::integer))
   )
 );
