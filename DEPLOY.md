# 🚀 Как выложить kotgames в интернет бесплатно

У проекта две части:

| Часть | Что это | Хостинг |
|---|---|---|
| **Игры + Studio + лаунчер** | статические файлы (~7 МБ) | GitHub Pages / Vercel — бесплатно |
| **`kotgames_server.py`** | реальные аккаунты, друзья онлайн, модерация | нужен сервер (см. ниже) |

---

## Вариант A — GitHub Pages (проще всего, 10 минут)

Игры, Studio и демо-аккаунты работают. Друзья и модерация — локально в браузере.

```bash
cd ~/OpenCodeProject/html_game
git init
git add .
git commit -m "kotgames"
git branch -M main
git remote add origin https://github.com/ВАШ_НИК/ВАШ_РЕПОЗИТОРИЙ.git
git push -u origin main
```

Затем на GitHub:
**Settings → Pages → Source: Deploy from a branch → Branch: `main` / root → Save**

Через минуту сайт будет здесь:
```
https://ВАШ_НИК.github.io/ВАШ_РЕПОЗИТОРИЙ/launcher/index.html
```

Всё уже подготовлено: `.nojekyll`, относительные пути, `.gitignore` (Android SDK не попадёт в репозиторий).

> ⚠️ Первый экран — страница лаунчера. Ссылку на корень репозитория
> можно сделать редиректом: в корне создайте `index.html` с
> `<meta http-equiv="refresh" content="0;url=launcher/index.html">`.

---

## Вариант B — Vercel (тоже бесплатно, чуть быстрее грузится)

**Через сайт:**
1. Зайдите на [vercel.com](https://vercel.com) → **Add New → Project**
2. Импортируйте GitHub-репозиторий
3. Framework Preset: **Other**, Root Directory: оставить пустым
4. **Deploy**

**Или через консоль:**
```bash
npm i -g vercel
cd ~/OpenCodeProject/html_game
vercel
```
`vercel.json` уже создан: корень редиректит на лаунчер, кэш отключён.

---

## Вариант C — нужен НАСТОЯЩИЙ сервер (реальные друзья онлайн)

GitHub Pages и Vercel **не запускают Python-процессы**, поэтому
`kotgames_server.py` (аккаунты, присутствие, модерация) там не заработает.
Три бесплатных пути:

### C1. Локально + бесплатный туннель (сегодня, без кода)
```bash
./START_KOTGAMES.command        # сервер на :8777
# в другом терминале:
cloudflared tunnel --url http://localhost:8777
# или: ngrok http 8777
```
Получите публичную ссылку. Минус: компьютер должен быть включён.

### C2. Бесплатный хостинг с Python (Render.com / Railway / Fly.io)
- **Render.com** — бесплатный Web Service, Python поддерживается «из коробки»
- Start command: `python3 kotgames_server.py`
- Порт: `$PORT` (нужно поменять в файле: `PORT = int(os.environ.get('PORT', os.environ.get('KOTGAMES_PORT','8777')))`)
- Минус: на бесплатном тарифе проект «засыпает» после 15 минут простоя
  и файл `kotgames_data.json` может сбрасываться при передеплое.

### C3. Vercel + бесплатная база (правильный продакшн)
Переписать `kotgames_server.py` в **serverless-функции** Vercel (`/api/*.py` или `/api/*.js`)
и хранить данные в:
- **Neon** — бесплатный PostgreSQL
- или **Upstash** — бесплатный Redis

Тогда получится: аккаунты, друзья онлайн, модерация — полностью бесплатно и навсегда.
Это отдельная задача на ~час работы — скажите, и сделаю.

---

## Что работает где

| Функция | GitHub Pages | Vercel (статика) | Render / свой сервер |
|---|---|---|---|
| Все игры (PLAY / APK) | ✅ | ✅ | ✅ |
| Studio: Create game, Run, Open link | ✅ | ✅ | ✅ |
| Аккаунты | 💾 в браузере | 💾 в браузере | ✅ настоящие |
| Друзья онлайн | ❌ | ❌ | ✅ настоящие |
| Модерация игр админом | 💾 в браузере | 💾 в браузере | ✅ на сервере |
| 🐱🎮 кнопка выхода | ✅ | ✅ | ✅ |

> 💾 = данные хранятся только в этом браузере (очистка кэша их удалит).
