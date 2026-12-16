begin;
create schema game_rank;
create table game_rank.rules(id text primary key,max_score int not null,rate int not null);
insert into game_rank.rules values ('suika',1000000,100),
('worm',100000,100),
('aquarium',100,2),
('wax',10000,1),
('keycap',100000,12),
('keycap-combo',100000,12),
('princess',1000,1),
('move-0',100,8),
('move-1',100,8),
('move-2',100,8),
('move-3',100,8),
('move-4',100,8),
('move-5',100,8),
('classic-0',2000,100),
('classic-1',2000,100),
('classic-2',260,100),
('classic-3',2000,100),
('classic-4',250,100),
('classic-5',100,100),
('classic-6',1000,100),
('classic-7',250,100),
('classic-8',100,100),
('classic-9',1000,100),
('classic-10',100,100),
('classic-11',100,100),
('classic-12',540,100),
('classic-13',1000,100),
('classic-14',100,100),
('classic-15',100,100),
('classic-16',100,100),
('classic-17',100,100),
('classic-18',100,100),
('classic-19',100,100);
create table game_rank.profiles(uid uuid primary key references auth.users(id) on delete cascade, nickname text not null unique, created_at timestamptz not null default now());
create table game_rank.sessions(id uuid primary key default gen_random_uuid(), uid uuid not null references game_rank.profiles(uid) on delete cascade, game text not null references game_rank.rules(id), started_at timestamptz not null default now(), last_at timestamptz, last_score int not null default 0);
create index on game_rank.sessions(uid,game,started_at desc);
create table game_rank.daily(uid uuid not null references game_rank.profiles(uid) on delete cascade, game text not null references game_rank.rules(id), day date not null, score int not null check(score >= 0), updated_at timestamptz not null default now(), primary key(uid,game,day));
create index on game_rank.daily(game,day,score desc);
alter table game_rank.rules enable row level security;
alter table game_rank.profiles enable row level security;
alter table game_rank.sessions enable row level security;
alter table game_rank.daily enable row level security;
revoke all on schema game_rank from public;
grant usage on schema game_rank to anon, authenticated;
revoke all on all tables in schema game_rank from public,anon,authenticated;
create function game_rank.profile(p_style int default null) returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n text; base text; styles text[]:=array['별빛토끼','초코곰','구름고양이','행복한펭귄','달빛여우','반짝다람쥐','무지개고래','씩씩한사자']; attempt int;
begin
 if u is null then raise exception 'auth required'; end if;
 select nickname into n from game_rank.profiles where uid=u;
 if p_style is null then return n; end if;
 if p_style<1 or p_style>8 then raise exception 'invalid nickname'; end if;
 base:=styles[p_style];
 if n=base or n ~ ('^'||base||'-[0-9]{4}$') then return n; end if;
 for attempt in 0..99 loop
  n:=case when attempt=0 then base else base||'-'||lpad(floor(random()*10000)::int::text,4,'0') end;
  begin
   insert into game_rank.profiles(uid,nickname) values(u,n) on conflict(uid) do update set nickname=excluded.nickname; return n;
  exception when unique_violation then null;
  end;
 end loop;
 raise exception 'nickname unavailable';
end $$;
create function game_rank.start_run(p_game text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid uuid; begin
if u is null or not exists(select 1 from game_rank.profiles where uid=u) then raise exception 'profile required'; end if;
if not exists(select 1 from game_rank.rules where id=p_game) then raise exception 'invalid game'; end if;
perform pg_advisory_xact_lock(hashtextextended(u::text||p_game,0));
if (select count(*) from game_rank.sessions where uid=u and game=p_game and started_at>now()-interval '1 hour')>=60 then raise exception 'rate limit'; end if;
delete from game_rank.sessions where uid=u and game=p_game and started_at<now()-interval '2 days';
insert into game_rank.sessions(uid,game) values(u,p_game) returning id into sid; return sid;
end $$;
create function game_rank.submit_run(p_run uuid,p_score int) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s game_rank.sessions%rowtype; r game_rank.rules%rowtype; elapsed numeric; d date := (now() at time zone 'Asia/Seoul')::date; begin
if u is null then raise exception 'auth required'; end if;
select * into s from game_rank.sessions where id=p_run and uid=u for update;
if not found then raise exception 'invalid session'; end if;
select * into r from game_rank.rules where id=s.game;
elapsed:=extract(epoch from now()-s.started_at);
if p_score is null or p_score<0 or p_score>r.max_score or elapsed<1 or elapsed>43200 or p_score>ceil(elapsed*r.rate)+10 then raise exception 'invalid score'; end if;
if s.last_at is not null and (s.game not in ('wax','keycap','aquarium','princess','keycap-combo') or s.last_at>now()-interval '10 seconds' or p_score<=s.last_score) then return false; end if;
update game_rank.sessions set last_at=now(),last_score=p_score where id=p_run;
insert into game_rank.daily(uid,game,day,score) values(u,s.game,d,case when s.game in ('wax','keycap','aquarium','princess') then p_score-s.last_score else p_score end) on conflict(uid,game,day) do update set score=case when s.game in ('wax','keycap','aquarium','princess') then game_rank.daily.score+excluded.score else excluded.score end,updated_at=now() where s.game in ('wax','keycap','aquarium','princess') or game_rank.daily.score<excluded.score;
return true;
end $$;
create function game_rank.board(p_game text,p_period text) returns table(rank bigint,nickname text,score int,is_me boolean) language plpgsql security definer stable set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Seoul')::date; cutoff date; begin
if p_period not in ('day','week','all') then raise exception 'invalid period'; end if;
cutoff:=case p_period when 'day' then d when 'week' then d-(extract(isodow from d)::int-1) else date '2000-01-01' end;
return query with best as(select a.uid,(case when p_game in ('wax','keycap','aquarium','princess') then sum(a.score) else max(a.score) end)::int as score from game_rank.daily a where (a.game=p_game or (p_game='suika' and a.game in ('suika-easy','suika-normal','suika-hard'))) and a.day>=cutoff group by a.uid), ranked as(select rank() over(order by b.score desc) as rank,b.uid,b.score from best b), top as(select * from ranked q order by q.rank,q.uid limit 100)
select q.rank,p.nickname,q.score,coalesce(q.uid=auth.uid(),false) from (select * from top union select * from ranked x where x.uid=auth.uid()) q join game_rank.profiles p on p.uid=q.uid order by q.rank,p.nickname;
end $$;
create function game_rank.leave() returns void language plpgsql security definer set search_path='' as $$begin if auth.uid() is null then raise exception 'auth required'; end if; delete from game_rank.profiles where uid=auth.uid(); end$$;
revoke all on all functions in schema game_rank from public,anon,authenticated;
grant execute on function game_rank.profile(int),game_rank.start_run(text),game_rank.submit_run(uuid,int),game_rank.leave() to authenticated;
grant execute on function game_rank.board(text,text) to anon,authenticated;
create function public.rank_profile(p_style int default null) returns text language sql security invoker set search_path='' as $$select game_rank.profile(p_style)$$;
create function public.rank_start(p_game text) returns uuid language sql security invoker set search_path='' as $$select game_rank.start_run(p_game)$$;
create function public.rank_submit(p_run uuid,p_score int) returns boolean language sql security invoker set search_path='' as $$select game_rank.submit_run(p_run,p_score)$$;
create function public.rank_board(p_game text,p_period text) returns table(rank bigint,nickname text,score int,is_me boolean) language sql security invoker stable set search_path='' as $$select * from game_rank.board(p_game,p_period)$$;
create function public.rank_leave() returns void language sql security invoker set search_path='' as $$select game_rank.leave()$$;
revoke all on function public.rank_profile(int),public.rank_start(text),public.rank_submit(uuid,int),public.rank_board(text,text),public.rank_leave() from public,anon,authenticated;
grant execute on function public.rank_profile(int),public.rank_start(text),public.rank_submit(uuid,int),public.rank_leave() to authenticated;
grant execute on function public.rank_board(text,text) to anon,authenticated;
commit;
begin;
insert into game_rank.rules values ('gem',10000,1),('snake',1000,1),('same-picture',10000,1200),('animal-match',10000,1200);
create index on game_rank.sessions(game);
create or replace function game_rank.submit_run(p_run uuid,p_score int) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s game_rank.sessions%rowtype; r game_rank.rules%rowtype; elapsed numeric; d date := (now() at time zone 'Asia/Seoul')::date; begin
if u is null then raise exception 'auth required'; end if;
select * into s from game_rank.sessions where id=p_run and uid=u for update;
if not found then raise exception 'invalid session'; end if;
select * into r from game_rank.rules where id=s.game;
elapsed:=extract(epoch from now()-s.started_at);
if p_score is null or p_score<0 or p_score>r.max_score or elapsed<1 or elapsed>43200 or p_score>ceil(elapsed*r.rate)+10 then raise exception 'invalid score'; end if;
if s.last_at is not null and (s.game not in ('wax','keycap','aquarium','princess','gem','snake','keycap-combo') or s.last_at>now()-interval '10 seconds' or p_score<=s.last_score) then return false; end if;
update game_rank.sessions set last_at=now(),last_score=p_score where id=p_run;
insert into game_rank.daily(uid,game,day,score) values(u,s.game,d,case when s.game in ('wax','keycap','aquarium','princess','gem','snake') then p_score-s.last_score else p_score end) on conflict(uid,game,day) do update set score=case when s.game in ('wax','keycap','aquarium','princess','gem','snake') then game_rank.daily.score+excluded.score else excluded.score end,updated_at=now() where s.game in ('wax','keycap','aquarium','princess','gem','snake') or game_rank.daily.score<excluded.score;
return true;
end $$;
create or replace function game_rank.board(p_game text,p_period text) returns table(rank bigint,nickname text,score int,is_me boolean) language plpgsql security definer stable set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Seoul')::date; cutoff date; begin
if p_period not in ('day','week','all') then raise exception 'invalid period'; end if;
cutoff:=case p_period when 'day' then d when 'week' then d-(extract(isodow from d)::int-1) else date '2000-01-01' end;
return query with best as(select a.uid,(case when p_game in ('wax','keycap','aquarium','princess','gem','snake') then sum(a.score) else max(a.score) end)::int as score from game_rank.daily a where (a.game=p_game or (p_game='suika' and a.game in ('suika-easy','suika-normal','suika-hard'))) and a.day>=cutoff group by a.uid), ranked as(select rank() over(order by b.score desc) as rank,b.uid,b.score from best b), top as(select * from ranked q order by q.rank,q.uid limit 100)
select q.rank,p.nickname,q.score,coalesce(q.uid=auth.uid(),false) from (select * from top union select * from ranked x where x.uid=auth.uid()) q join game_rank.profiles p on p.uid=q.uid order by q.rank,p.nickname;
end $$;
commit;

begin;
create function game_rank.set_rank_nickname(p_game text,p_period text,p_nickname text) returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n text:=btrim(p_nickname); saved text;
begin
 if u is null then raise exception 'auth required'; end if;
 if not exists(select 1 from game_rank.board(p_game,p_period) b where b.is_me and b.rank between 1 and 3 and b.score>0) then raise exception 'top three required'; end if;
 if n is null or char_length(n)<2 or char_length(n)>12 or n !~ '^[가-힣A-Za-z0-9_]+$' or n !~ '[가-힣A-Za-z]' or n ~ '[0-9]{6,}' then raise exception 'invalid nickname'; end if;
 update game_rank.profiles set nickname=n where uid=u returning nickname into saved;
 if saved is null then raise exception 'profile required'; end if;
 return saved;
end $$;
revoke all on function game_rank.set_rank_nickname(text,text,text) from public,anon,authenticated;
grant execute on function game_rank.set_rank_nickname(text,text,text) to authenticated;
create function public.rank_set_nickname(p_game text,p_period text,p_nickname text) returns text language sql security invoker set search_path='' as $$select game_rank.set_rank_nickname(p_game,p_period,p_nickname)$$;
revoke all on function public.rank_set_nickname(text,text,text) from public,anon,authenticated;
grant execute on function public.rank_set_nickname(text,text,text) to authenticated;
commit;
