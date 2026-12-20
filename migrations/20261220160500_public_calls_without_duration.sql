-- A Public Call's source often gives no duration; asking for one would mean making it up (#71).
alter table public.opportunities alter column duration_hours drop not null;
update public.opportunities set duration_hours = null where id = '6f1c2a10-0b1e-4c51-9a6e-2d0a5b1c1002';
