-- A comment's notification points at the comment and goes when the comment is deleted
-- (migration comment_notification_cleanup). Task One belongs to emp1.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select tests.login('owner@test.local');
insert into public.task_comments (task_id, body)
values ('d0000000-0000-4000-8000-000000000001', 'pgTAP comment');

reset role;
select is(
  (select n.link from public.notifications n
   where n.profile_id = 'a0000000-0000-4000-8000-000000000004' and n.type = 'task_comment'
   order by n.created_at desc limit 1),
  (select '/tasks/d0000000-0000-4000-8000-000000000001#c-' || c.id
   from public.task_comments c where c.body = 'pgTAP comment'),
  'the assignee''s notification links to the comment');

select tests.login('owner@test.local');
delete from public.task_comments where body = 'pgTAP comment';

reset role;
select is(
  (select count(*) from public.task_comments where body = 'pgTAP comment')::int, 0,
  'the owner deleted the comment');
select is(
  (select count(*) from public.notifications
   where type = 'task_comment' and link like '/tasks/d0000000-0000-4000-8000-000000000001#c-%')::int,
  0, 'its notification went with it');

select * from finish();
rollback;
