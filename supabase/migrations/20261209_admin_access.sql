-- SafeRoute admin access. Keep the existing reporter and worker policies in place.
-- Run as a project owner after exposing the required public tables in Data API settings.

create or replace function public.is_saferoute_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and lower(role) = 'admin'
  );
$$;

revoke all on function public.is_saferoute_admin() from public;
grant execute on function public.is_saferoute_admin() to authenticated;

grant select on public.profiles to authenticated;
grant select, update on public.reports to authenticated;
grant select on public.report_photos to authenticated;
grant select, insert on public.report_status_updates to authenticated;
grant select, insert on public.report_messages to authenticated;
grant select, insert, update on public.assignments to authenticated;

drop policy if exists saferoute_admin_read_profiles on public.profiles;
create policy saferoute_admin_read_profiles
  on public.profiles for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_read_reports on public.reports;
create policy saferoute_admin_read_reports
  on public.reports for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_update_reports on public.reports;
create policy saferoute_admin_update_reports
  on public.reports for update to authenticated
  using (public.is_saferoute_admin())
  with check (public.is_saferoute_admin());

drop policy if exists saferoute_admin_read_report_photos on public.report_photos;
create policy saferoute_admin_read_report_photos
  on public.report_photos for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_read_status_updates on public.report_status_updates;
create policy saferoute_admin_read_status_updates
  on public.report_status_updates for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_add_status_updates on public.report_status_updates;
create policy saferoute_admin_add_status_updates
  on public.report_status_updates for insert to authenticated
  with check (public.is_saferoute_admin() and actor_id = auth.uid() and lower(actor_role) = 'admin');

drop policy if exists saferoute_admin_read_messages on public.report_messages;
create policy saferoute_admin_read_messages
  on public.report_messages for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_add_internal_messages on public.report_messages;
create policy saferoute_admin_add_internal_messages
  on public.report_messages for insert to authenticated
  with check (public.is_saferoute_admin() and sender_id = auth.uid() and lower(sender_role) = 'admin' and is_internal);

drop policy if exists saferoute_admin_read_assignments on public.assignments;
create policy saferoute_admin_read_assignments
  on public.assignments for select to authenticated
  using (public.is_saferoute_admin());

drop policy if exists saferoute_admin_add_assignments on public.assignments;
create policy saferoute_admin_add_assignments
  on public.assignments for insert to authenticated
  with check (public.is_saferoute_admin() and assigned_by = auth.uid());

drop policy if exists saferoute_admin_update_assignments on public.assignments;
create policy saferoute_admin_update_assignments
  on public.assignments for update to authenticated
  using (public.is_saferoute_admin())
  with check (public.is_saferoute_admin());

drop policy if exists saferoute_admin_read_report_photo_objects on storage.objects;
create policy saferoute_admin_read_report_photo_objects
  on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and public.is_saferoute_admin());
