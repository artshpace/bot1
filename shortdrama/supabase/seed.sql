-- Base reference data. Safe to run repeatedly.
-- Demo series/episodes with media are created by `npm run seed:demo` (Stage 6),
-- because they need files uploaded to Storage.

insert into public.genres (name, slug, sort_order) values
  ('Драма',       'drama',      1),
  ('Романтика',   'romance',    2),
  ('Комедия',     'comedy',     3),
  ('Триллер',     'thriller',   4),
  ('Детектив',    'detective',  5),
  ('Мистика',     'mystic',     6),
  ('Фантастика',  'sci-fi',     7),
  ('Мелодрама',   'melodrama',  8),
  ('Криминал',    'crime',      9),
  ('Исторический','historical', 10)
on conflict (slug) do nothing;

insert into public.home_sections (title, kind, sort_order, item_limit)
select v.title, v.kind::public.home_section_kind, v.sort_order, v.item_limit
  from (values
    ('Продолжить просмотр',   'continue_watching', 1, 12),
    ('Популярное',            'popular',           2, 12),
    ('Новинки',               'new',               3, 12),
    ('Рекомендуем',           'featured',          4, 12),
    ('Самые просматриваемые', 'most_viewed',       5, 12)
  ) as v(title, kind, sort_order, item_limit)
 where not exists (select 1 from public.home_sections h where h.kind = v.kind::public.home_section_kind);

insert into public.home_sections (title, kind, genre_id, sort_order, item_limit)
select g.name, 'genre', g.id, 10 + g.sort_order, 12
  from public.genres g
 where g.slug in ('drama', 'romance', 'thriller')
   and not exists (select 1 from public.home_sections h where h.genre_id = g.id);
