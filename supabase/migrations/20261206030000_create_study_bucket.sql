-- Private bucket for study handout PDFs (third-party material, kept out of the
-- public repo). Signed-in users may read them; only the service role writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study', 'study', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "Signed-in users can read study handouts"
on storage.objects for select
to authenticated
using (bucket_id = 'study');
