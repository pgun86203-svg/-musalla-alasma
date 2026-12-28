-- Phase 2 Migration 8: Activity Media Storage Bucket & Least-Privilege Policies
-- Keeps participant-private buckets (avatars) strictly private and validates activity media.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'activity-media',
  'activity-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Active authenticated users may read media belonging to published activities (via signed URLs or authenticated download),
-- and authorized activity managers may read all media within their department prefix ({department_id}/...).
create policy "activity_media_select_authenticated"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'activity-media'
    and public.is_active_user()
    and (
      exists (
        select 1
        from public.activities a
        where a.image_path = name
          and a.publication_status = 'published'
          and a.is_archived = false
      )
      or (
        (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        and public.can_manage_activity(((storage.foldername(name))[1])::uuid, null)
      )
    )
  );

-- Only authorized department activity managers/supervisors may upload/update/delete inside {department_id}/...
create policy "activity_media_insert_managers"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and public.can_manage_activity(((storage.foldername(name))[1])::uuid, null)
  );

create policy "activity_media_update_managers"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and public.can_manage_activity(((storage.foldername(name))[1])::uuid, null)
  )
  with check (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and public.can_manage_activity(((storage.foldername(name))[1])::uuid, null)
  );

create policy "activity_media_delete_managers"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'activity-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    and public.can_manage_activity(((storage.foldername(name))[1])::uuid, null)
  );
