# ShortDrama

MVP платформы вертикальных мини-сериалов (9:16, серии по 1–3 минуты).
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) · Vercel.

* Архитектура и решения: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
* План и статус этапов: [docs/PLAN.md](docs/PLAN.md)

> Текущий статус: **Этапы 1–5 завершены** — схема БД и безопасность, главная, каталог, поиск,
> страница сериала, видеоплеер, регистрация/вход, профиль, избранное, история, админ-панель.
> Далее — Этап 6 (демо-контент, PWA, финальная проверка, деплой).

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
     `supabase/migrations/20261201000001_schema.sql` … `…000006_avatars.sql` (все файлы по порядку имён), затем `supabase/seed.sql`;
   * или через `psql` со строкой подключения из Project Settings → Database → Connection string:
     ```bash
     for f in supabase/migrations/*.sql supabase/seed.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
     ```
3. **Authentication → URL Configuration**: `Site URL` = адрес приложения
   (локально `http://localhost:3000`), в `Redirect URLs` добавьте `http://localhost:3000/**`
   и продакшен-адрес `https://<ваш-домен>/**` (нужны для `/auth/callback`).
4. **Authentication → Providers → Email**: включён (по умолчанию). Подтверждение email
   рекомендуется оставить включённым. Если его выключить, пользователь входит сразу после регистрации.
5. *(Рекомендуется)* **Authentication → Email Templates**: чтобы ссылки из писем работали, даже если
   письмо открыто на другом устройстве или в другом браузере, замените ссылку в шаблонах:
   * «Confirm signup»: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/profile`
   * «Reset Password»: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/profile/settings`

   Со стандартными шаблонами всё тоже работает, но только в том же браузере, где начали регистрацию.
6. *(Опционально)* **Google**: создайте OAuth Client в Google Cloud Console
   (Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`), вставьте
   Client ID/Secret в Authentication → Providers → Google и установите
   `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.
7. **Почта**: встроенный SMTP Supabase отправляет лишь несколько писем в час и годится только для
   теста. Для пилота подключите свой SMTP (Authentication → Emails → SMTP Settings).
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
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` | `true`, если провайдер Google включён в Supabase | публичная |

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

Всё делается в админ-панели `/admin` (ссылка «Администрирование» есть в профиле администратора).

1. **Сериалы → Новый сериал**: название (адрес-slug заполнится сам), описание, статус, жанры
   (первый выбранный — основной), флажки «Опубликован» и «Рекомендуем» → «Создать сериал».
2. На странице сериала загрузите **постер** (JPG/PNG/WebP до 5 МБ, вертикальный 3:4).
3. **Добавить серию**: номер и тип доступа подставляются автоматически (серии 1–3 бесплатные,
   дальше «Закрыто»). После создания откроется страница серии.
4. **Загрузить видео**: файл уходит из браузера напрямую в приватное хранилище Supabase
   (виден прогресс, можно отменить), длительность определяется автоматически. Рекомендуемый формат —
   MP4 (H.264 + AAC), 9:16, 720×1280, с `faststart`. Вместо файла можно указать внешнюю https-ссылку
   или HLS-плейлист (`.m3u8`).
5. При желании загрузите миниатюру, затем отметьте «Опубликована». Серия видна зрителям, только если
   опубликованы и она, и сериал.
6. Порядок сериалов и серий меняется стрелками ↑/↓; удаление серии перенумеровывает остальные.
7. **Главная**: состав и порядок блоков, их показ/скрытие и ручные подборки. **Жанры**: список жанров.

Зрителю выдаётся временная подписанная ссылка на видео только если база разрешает доступ
(`get_episode_source()`); прямых ссылок на закрытые серии в приложении нет.

**Пользователи**: поиск, блокировка (пользователь не может войти, его сессии перестают обновляться),
назначение администраторов. Блокировка использует секретный ключ (`SUPABASE_SECRET_KEY`).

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
