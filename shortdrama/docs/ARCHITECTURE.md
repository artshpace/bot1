# Архитектура ShortDrama

## 1. Обзор

```
Браузер (PWA, mobile-first)
   │  HTML/RSC, Server Actions                 │  видео (Range-запросы, позже HLS)
   ▼                                           ▼
Next.js 16 на Vercel ── service key ──► Supabase Storage (videos: private, signed URL)
   │  publishable key + JWT пользователя        posters / thumbnails: public CDN
   ▼
Supabase: Auth · PostgREST · PostgreSQL (RLS + RPC)
```

* **Все правила доступа живут в базе.** RLS + явные GRANT + `SECURITY DEFINER`-функции
  с проверками. Next.js проверяет роли на сервере повторно (defense in depth), но даже
  полностью скомпрометированный клиент с JWT пользователя не может изменить роль,
  баланс, разблокировки или получить ссылку на закрытое видео.
* **Сервер Next.js — единственное место с секретным ключом** (`SUPABASE_SECRET_KEY`):
  подпись ссылок на видео после проверки доступа, будущие платёжные вебхуки.

## 2. Структура проекта

```
shortdrama/
├─ src/
│  ├─ app/                    маршруты (App Router)
│  │  ├─ (main)/              пользовательская часть с нижней навигацией   [Этап 2]
│  │  ├─ watch/[episodeId]/   полноэкранный плеер                         [Этап 3]
│  │  ├─ login/ auth/         вход, OAuth callback                         [Этап 4]
│  │  ├─ admin/               админ-панель (requireAdmin в layout)         [Этап 5]
│  │  └─ api/                 route handlers (health, video source)
│  ├─ components/             UI: ui/ (shadcn), series/, player/, layout/
│  ├─ lib/
│  │  ├─ supabase/            client.ts · server.ts · proxy.ts · admin.ts
│  │  ├─ data/                запросы к БД (DAL), без JSX                  [Этап 2+]
│  │  ├─ actions/             Server Actions + zod-валидация               [Этап 4+]
│  │  ├─ auth.ts              getCurrentUser / requireUser / requireAdmin
│  │  ├─ env.ts, env.server.ts  валидация переменных окружения
│  │  └─ routes.ts            карта маршрутов, защита от open redirect
│  ├─ proxy.ts                обновление сессии + редирект гостей (бывш. middleware)
│  └─ types/database.ts       типы схемы БД
├─ supabase/
│  ├─ migrations/             схема, безопасность, RPC, storage
│  ├─ seed.sql                жанры и блоки главной
│  └─ tests/                  SQL-тесты RLS (локальный PostgreSQL + эмуляция Supabase)
├─ tests/unit/                vitest
└─ scripts/test-db.sh
```

Чтение данных: `lib/data/catalog.ts`, `home.ts`, `series.ts` (server-only) возвращают доменные
типы из `lib/data/types.ts`; преобразование строк БД — чистые функции в `lib/data/mappers.ts`
(покрыты тестами). Каждый блок главной — один запрос, все выполняются параллельно; карточки
получают жанры одним запросом с embedding (без N+1).

Слои: **UI-компоненты** не обращаются к Supabase напрямую — только через `lib/data/*`
(чтение) и `lib/actions/*` (запись). Клиентские компоненты используют браузерный клиент
только там, где это оправдано (сохранение прогресса плеера, избранное).

## 3. Ключевые решения

| Решение | Почему |
|---|---|
| Приложение в подпапке `shortdrama/` | В репозитории уже есть другой сайт (`index.html`); на Vercel указывается Root Directory. |
| Next.js 16 **без** Cache Components | Почти все экраны зависят от cookie сессии; классический динамический рендер проще и предсказуемее для MVP. Публичные данные кэшируются точечно позже. |
| `proxy.ts` вместо `middleware.ts` | В Next 16 middleware переименован. Proxy делает только оптимистичную проверку; роль проверяется в `requireAdmin()` и в RLS. |
| `getClaims()` вместо `getSession()` | Проверяет подпись JWT; данные из cookie не принимаются на веру. |
| Видео — отдельная таблица `episode_sources` | Список эпизодов публичен, а ссылки на видео нет. Ссылку выдаёт только RPC `get_episode_source()` после проверки доступа. |
| Приватный бакет `videos` + signed URL (TTL 2 ч) | Закрытые серии нельзя скачать по прямой ссылке. Внешние URL/HLS тоже поддерживаются (`kind = external / hls`). |
| Жанры — связь многие-ко-многим `series_genres` | ТЗ требует фильтр по жанрам и несколько жанров на сериале; `position = 0` — основной жанр для карточки. Поле `series.genre_id` из ТЗ заменено этой таблицей. |
| `episodes.duration_seconds` | Однозначная единица измерения (в ТЗ — `duration`). |
| Счётчики `views_count`, `episodes_count` денормализованы | Каталог и главная сортируются без агрегатов; поддерживаются триггерами/RPC. |
| `watch_history` = журнал просмотров (в т.ч. анонимных) | Одновременно история пользователя и источник статистики. Пишется только через RPC; повторы одного эпизода в течение 30 мин объединяются. |
| Монетизация: `access_type`, `price`, `user_wallets`, `transactions`, `episode_unlocks`, `subscriptions` | Схема готова, но клиент не может писать ни в одну из этих таблиц. Платежи — отдельный этап, через сервер с секретным ключом. |
| Главная собирается из `home_sections` | Порядок, видимость и состав блоков меняются в админке без деплоя. |
| Админ-операции с пользователями — RPC `admin_*` | Проверка `is_admin()` внутри БД; клиенту не выдаются права на колонки `role` / `is_blocked`. |

## 4. Модель доступа к эпизоду

`episode_access_status(episode_id)` → `ok | login_required | locked | not_found`:

1. Эпизод или сериал не опубликован → `not_found` (админ видит всё).
2. `free` → `ok` для всех, включая гостей.
3. Гость → `login_required`.
4. Заблокированный пользователь → `locked`.
5. Есть запись в `episode_unlocks` → `ok`.
6. `subscription` и активная подписка → `ok`.
7. Иначе → `locked` (на клиенте — демонстрационное окно разблокировки).

## 5. Воспроизведение

1. `/watch/[episodeId]` (Server Component) за один параллельный проход получает сериал, список серий
   со статусами доступа, сохранённую позицию и источник первой серии (`resolveEpisodeSource`).
2. `resolveEpisodeSource`: RPC `get_episode_source` под JWT пользователя → при `ok` для `kind=storage`
   сервер подписывает ссылку секретным ключом (`VIDEO_SIGNED_URL_TTL_SECONDS`).
3. Плеер — один `<video>` на всю сессию просмотра: серии переключаются без перезагрузки страницы
   (`/api/episodes/[id]/source`, URL обновляется через `history.replaceState`). Это сохраняет
   разрешение браузера на воспроизведение со звуком после первого жеста.
4. Видео не скачивается целиком: `preload="metadata"` + Range-запросы; для следующей серии заранее
   запрашивается только JSON с источником.
5. Прогресс: `lib/player/client.ts` (`saveProgress`) — upsert в `watch_progress` (RLS) или localStorage.
   Чистая логика (позиция старта, завершённость, что делать по окончании) — `lib/player/logic.ts`.

## 6. Авторизация

* Вход/регистрация — Server Actions (`lib/actions/auth.ts`) с zod-валидацией; ошибки Supabase
  переводятся в фиксированные сообщения (`lib/auth-forms/errors.ts`), сырые тексты не показываются.
* Сессия — cookie `@supabase/ssr`, обновляется в `proxy.ts`; личность проверяется `getClaims()`.
* После входа `GuestProgressSync` (в шапке) переносит прогресс гостя из localStorage через
  `importGuestProgressAction` — только записи новее серверных.
* Аватары загружаются браузером напрямую в `avatars/<user-id>/…` (политики Storage), сервер
  принимает только URL из этой папки.

## 7. Админ-панель

* `app/admin/layout.tsx` вызывает `requireAdmin()`, но layout рендерится параллельно со страницей,
  поэтому **каждая** функция `lib/data/admin.ts` и каждое действие `lib/actions/admin/*` проверяют
  роль сами (`adminDb()` / `getAdminContext()`). Запросы идут под JWT администратора → RLS.
* Файлы (постеры, миниатюры, видео) загружаются браузером напрямую в Storage
  (`lib/admin/upload.ts`, XHR с прогрессом), минуя Vercel и его лимит тела запроса. Сервер принимает
  только пути внутри папки соответствующей сущности и удаляет заменённые файлы.
* Порядок — стрелками ↑/↓ через RPC `admin_reorder_*` (атомарно, с отложенной проверкой уникальности
  номеров серий).
* Блокировка = флаг `profiles.is_blocked` (RPC) + бан в Supabase Auth (секретный ключ), чтобы
  существующие сессии перестали обновляться.

## 8. Технические риски

| Риск | Митигация |
|---|---|
| **Лимит размера загрузки**: Supabase Free — 50 МБ на файл; Vercel Functions — 4.5 МБ тела запроса. | Видео грузится из браузера админа **напрямую в Storage** (политики разрешают только admin), минуя Vercel. Для серий 1–3 мин в 720p это 10–40 МБ. Большие файлы — TUS resumable upload / Pro-план. |
| **Трафик видео** (egress Supabase: 5 ГБ на Free). | Для пилота достаточно; дальше — внешний видеохостинг/CDN с HLS (Cloudflare Stream, Mux, Bunny). Схема уже поддерживает `kind = hls`. |
| **Автовоспроизведение на iOS/Android** запрещено со звуком без жеста. | Первое воспроизведение по тапу «Смотреть» (жест есть); fallback — старт без звука с кнопкой включения. `playsInline` обязателен для iOS. |
| HLS не поддерживается в Chrome/Android нативно. | При переходе на HLS — динамический импорт `hls.js` только при необходимости. |
| Истечение signed URL во время просмотра. | TTL 2 ч ≫ длительности серии; при ошибке сети плеер перезапрашивает источник. |
| Накрутка просмотров анонимами. | Для MVP допустимо; далее — rate limit по IP на route handler. |
| Расхождение `types/database.ts` со схемой. | Регенерация `supabase gen types` после изменений схемы; SQL-тесты в CI. |
| Новые таблицы в Supabase по умолчанию получают GRANT для `anon`/`authenticated`. | В каждой новой миграции: `enable row level security` + явные revoke/grant; тест на это в `supabase/tests`. |
| shadcn CLI недоступен в окружении разработки (сеть). | Компоненты добавлены вручную в структуре shadcn (`components.json`); обновляются CLI на машине разработчика. |
| Google OAuth требует настройки в Google Cloud и Supabase. | Кнопка показывается только если включена переменная `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`. |
| Встроенный SMTP Supabase: лимит несколько писем в час. | Для пилота подключить собственный SMTP (README). |
| Ссылка подтверждения PKCE работает только в исходном браузере. | Маршрут `/auth/confirm` (token_hash) + шаблоны писем из README. |
