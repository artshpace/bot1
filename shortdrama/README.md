# ShortDrama

MVP платформы вертикальных мини-сериалов (9:16, серии по 1–3 минуты).
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) · Vercel.

* Архитектура и решения: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
* План и статус этапов: [docs/PLAN.md](docs/PLAN.md)

> Текущий статус: **Этапы 1–3 завершены** — схема БД и безопасность, главная, каталог, поиск,
> страница сериала, видеоплеер. Далее — Этап 4 (регистрация, профиль, избранное, история).

## Требования

* Node.js ≥ 20.9 (проверено на 22), npm
* Аккаунт [Supabase](https://supabase.com) (бесплатного плана достаточно для пилота)
* Для `npm run test:db` — локальный PostgreSQL 15+ и `psql` (необязательно)

## Установка и локальный запуск

```bash
cd shortdrama
npm install
cp .env.example .env.local   # заполнить, см. ниже
npm run dev                  # http://localhost:3000
```

Без настроенного Supabase приложение запускается и показывает инструкцию по настройке.

## Настройка Supabase

1. Создайте проект на supabase.com (регион ближе к аудитории).
2. Примените миграции **по порядку** — любым способом:
   * **SQL Editor** в панели Supabase: выполните по очереди файлы
     `supabase/migrations/20261201000001_schema.sql` … `…000005_catalog_rpc.sql` (по порядку имён), затем `supabase/seed.sql`;
   * или через `psql` со строкой подключения из Project Settings → Database → Connection string:
     ```bash
     for f in supabase/migrations/*.sql supabase/seed.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
     ```
3. **Authentication → URL Configuration**: `Site URL` = адрес приложения
   (локально `http://localhost:3000`), в `Redirect URLs` добавьте `http://localhost:3000/**`
   и продакшен-адрес `https://<ваш-домен>/**`.
4. **Authentication → Providers → Email**: включён (по умолчанию). Подтверждение email
   рекомендуется оставить включённым.
5. *(Опционально)* **Google**: создайте OAuth Client в Google Cloud Console
   (Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`), вставьте
   Client ID/Secret в Authentication → Providers → Google.
6. **Storage → Settings**: при необходимости увеличьте «Upload file size limit»
   (на Free-плане максимум 50 МБ — достаточно для серий 1–3 мин в 720p).

Бакеты `posters`, `thumbnails` (публичные) и `videos` (приватный) создаются миграцией.

## Переменные окружения

| Переменная | Где взять | Видимость |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL | публичная |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_…`). Для старых проектов — `anon` key (можно в `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | публичная |
| `SUPABASE_SECRET_KEY` | API Keys → Secret key (`sb_secret_…`) или legacy `service_role` (можно в `SUPABASE_SERVICE_ROLE_KEY`) | **только сервер** |
| `NEXT_PUBLIC_SITE_URL` | Адрес приложения, для ссылок в письмах | публичная |
| `VIDEO_SIGNED_URL_TTL_SECONDS` | Время жизни ссылок на видео, по умолчанию 7200 | сервер |

Секретный ключ обходит RLS: никогда не добавляйте ему префикс `NEXT_PUBLIC_` и не коммитьте
`.env.local` (файл в `.gitignore`).

Проверка подключения: `GET /api/health` → `{"status":"ok","database":"ok"}`.

## Создание первого администратора

1. Зарегистрируйтесь в приложении (или создайте пользователя в Authentication → Users).
2. В **SQL Editor** выполните:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Перезайдите. Раздел `/admin` доступен только пользователям с ролью `admin`
   (проверяется на сервере и в базе данных). Дальнейших администраторов можно назначать
   из админ-панели.

## Добавление сериалов и эпизодов

Через админ-панель `/admin` (Этап 5): создание сериала, загрузка постера, жанры,
публикация; эпизоды — номер, видео, миниатюра, длительность, тип доступа
(`free` / `locked` / `subscription` / `coins` с ценой), публикация, порядок.

Видео загружается в приватный бакет `videos`; зрителю выдаётся временная подписанная ссылка
только если `get_episode_source()` разрешает доступ. Альтернатива — внешний URL (https) или HLS.

Правило MVP: первые 3 эпизода — `free`, остальные — `locked`.

## Скрипты

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер |
| `npm run build` / `npm start` | продакшен-сборка / запуск |
| `npm run typecheck` | генерация типов маршрутов + `tsc` |
| `npm run lint` | ESLint |
| `npm test` | юнит-тесты (vitest) |
| `npm run test:db` | применяет миграции к временной БД и прогоняет SQL-тесты RLS. Подключение: `TEST_DATABASE_ADMIN_URL=postgres://postgres:pass@localhost:5432/postgres` (по умолчанию локальный сокет) |
| `npm run check` | typecheck + lint + test + build |
| `npm run media:demo -- <папка> [сек] [серий]` | генерирует легальные тестовые видео 9:16 и постеры (нужен ffmpeg) |
| `npm run test:e2e` | e2e-тесты (Playwright) на подменённом API Supabase. Один раз подготовьте медиа: `npm run media:demo -- tests/e2e/.media 4 5`. Сборка идёт в `.next-e2e` |

## Деплой

1. **Supabase**: проект настроен по разделу выше.
2. **Vercel** → New Project → импорт репозитория:
   * **Root Directory: `shortdrama`** (в корне репозитория находится другой сайт);
   * Framework: Next.js (определится автоматически);
   * Environment Variables: все переменные из таблицы выше, `NEXT_PUBLIC_SITE_URL` = продакшен-адрес.
3. После деплоя добавьте продакшен-адрес в Supabase → Authentication → URL Configuration.
4. Проверьте `https://<домен>/api/health`.

## Изменение схемы БД

Новые изменения — только новыми файлами в `supabase/migrations/` (старые не редактировать после
применения). Для каждой новой таблицы: `enable row level security`, явные `revoke`/`grant`,
политики и тесты в `supabase/tests/`. После изменения обновите `src/types/database.ts`
(`npx supabase gen types typescript --project-id <ref>`).
