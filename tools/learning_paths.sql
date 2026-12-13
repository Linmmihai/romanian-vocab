-- Run before the new client. Existing queues and study records stay intact.
create table if not exists public.study_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 collection_id text not null check (length(collection_id) between 1 and 64),
 new_limit integer not null check (new_limit between 0 and 500),
 practice text not null check (practice in ('smart','scenario','gap','register','rewrite')),
 updated_at timestamptz not null default now()
);
alter table public.study_preferences enable row level security;
revoke all on public.study_preferences from anon,public,authenticated;
grant select,insert,update on public.study_preferences to authenticated;
drop policy if exists own_study_preferences on public.study_preferences;
create policy own_study_preferences on public.study_preferences for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter table public.daily_queue drop constraint daily_queue_collection_valid_ck,
 add constraint daily_queue_collection_valid_ck check (collection_id in (
 'news_core','news_extension','scenario_phrasebook',
 'specialist_law_public_affairs','specialist_economics_finance','specialist_health_medicine',
 'specialist_science_technology','specialist_environment_agriculture','specialist_defense_security',
 'specialist_work_management','specialist_history_culture','specialist_education_language','specialist_philosophy',
 'path_a1','path_a2','path_b1','path_b2','path_c1','path_c1_business','path_c1_deal',
 'path_c1_daily','path_c1_logic','path_c1_social','path_c1_verb','path_c1_tone'
 ));
