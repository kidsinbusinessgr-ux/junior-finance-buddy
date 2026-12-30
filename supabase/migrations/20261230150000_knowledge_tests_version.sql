-- The knowledge test has a new version (v2, src/lib/knowledge-test.ts). A child
-- who took a test of an older version can take the new one: one row per child,
-- kind and version. The older rows stay.
alter table public.jfb_knowledge_tests
  add constraint jfb_knowledge_tests_child_id_kind_version_key unique (child_id, kind, version);

alter table public.jfb_knowledge_tests
  drop constraint if exists jfb_knowledge_tests_child_id_kind_key;
