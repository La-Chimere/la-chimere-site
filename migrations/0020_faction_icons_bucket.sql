-- Bucket public pour les icônes de faction Warhammer 40,000 proposées dans
-- le sélecteur d'armée d'une ligue (liste figée côté code, voir
-- lib/warhammer-factions.ts). Lecture publique comme "avatars" (migration
-- 0005) ; pas de policy d'écriture pour les clients authentifiés, l'upload
-- des fichiers se fait une fois via le client service_role (script hors
-- application, le contenu ne change pas au fil de l'usage normal).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('faction-icons', 'faction-icons', true, 51200, array['image/svg+xml'])
on conflict (id) do nothing;

create policy "faction_icons_public_read"
  on storage.objects for select
  using (bucket_id = 'faction-icons');
