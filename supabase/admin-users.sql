-- Dopo aver creato gli utenti in Authentication > Users (con "Auto confirm"), rendili admin:
insert into public.profiles (user_id, display_name, role, email)
select id, split_part(email, '@', 1), 'admin', email from auth.users
where email in ('EMAIL-1', 'EMAIL-2')
on conflict (user_id) do update set role = 'admin';
