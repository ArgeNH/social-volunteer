-- extensions: geo distance (earthdistance needs cube), accent-insensitive and fuzzy text search
create extension if not exists "earthdistance" with schema extensions cascade;
create extension if not exists "unaccent" with schema extensions;
create extension if not exists "pg_trgm" with schema extensions;
