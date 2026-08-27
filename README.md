# Looksi — виртуальная примерка

Mobile-first мини-сервис на Next.js: загрузите фото человека в полный рост и фото одежды, сервер отправит их в [Google Virtual Try-On](https://fal.ai/models/google/virtual-try-on/api) через fal.ai и покажет результат.

## Сценарий

1. Нажмите **Начать**.
2. Загрузите 2 изображения (человек + одежда).
3. Дождитесь генерации.
4. Посмотрите результат и нажмите **Попробовать ещё раз**, чтобы вернуться к загрузке.

## Локальный запуск

Нужны Node.js 18+ и npm.

```bash
cp .env.example .env.local
```

В `.env.local` укажите ключ fal.ai:

```
FAL_KEY=your_fal_ai_key_here
```

Ключ используется только на сервере (`src/app/api/try-on/route.ts`) и не попадает в клиентский бандл.

```bash
npm install
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Переменные окружения

См. `.env.example`:

| Имя     | Описание                          |
| ------- | --------------------------------- |
| `FAL_KEY` | API-ключ fal.ai (только сервер) |

## Деплой на Vercel

1. Импортируйте репозиторий в Vercel.
2. Добавьте Environment Variable `FAL_KEY`.
3. Deploy.

Или через CLI:

```bash
npx vercel
npx vercel env add FAL_KEY
npx vercel --prod
```

Лимит serverless-функции — 60 секунд (`maxDuration`), этого достаточно для типичной генерации.

## Стек

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS
- `@fal-ai/client` — загрузка файлов и `google/virtual-try-on`
- Vercel
