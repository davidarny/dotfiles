---
name: writing-for-humans
description: "Writing text a person reads: a reply, report, message, comment, description, or document, in any tool. Text an agent reads follows writing-for-agents."
---

# Writing for humans

Nearly everything an agent writes ends up in front of a person: the reply to the user, a report, a message to a colleague, a comment, an issue or change description, a document. Write it so that reader gets the point on the first read. Text whose reader is an agent, such as a subagent brief, an instruction file, or a skill, follows `$writing-for-agents`.

The Communication rules in `AGENTS.md` hold for every text below; this skill is how to meet them.

## Steps

1. Name the reader and what they must know or do after reading. The first sentence gives exactly that: the answer, the result, the decision, or the request.
2. Write for that reader: their language, their terms, their register. A colleague in chat gets «ты» and a few lines; a tracker gets neutral prose.
3. Keep only the sentences that help the reader understand the result, judge the evidence, or act.
4. Before the text goes out, reread it as its reader with the checks below and fix each hit. Text the user wrote or approved goes out as it is.

Done when the first sentence carries the point, no line trips a reread check, and no sentence needs a second read.

## Reread checks

Patterns to catch, each with its fix:

- A line that opens with a bold label followed by a colon or a dash (`*Контекст:*`, `**Итог:**`, `**Секреты** — …`) becomes a heading or a plain sentence.
- A sentence that does not fit one breath, usually past 25 words, splits into two or three.
- A rewritten sentence keeps the source's certainty, conditions, and scope: «мог упасть» stays «мог упасть», «только на раннерах с 4 ГБ» stays. Two facts side by side stay side by side («после релиза», not «благодаря релизу»), a plan stays a plan, and a deadline stays with its own action.
- After cuts and review rounds, «этот», «второй», «как выше» still point at something in the text, and a caveat added for one comment appears once, where it applies.
- One thing under several names («стенд», «окружение», «сервер») keeps one name through the whole text.
- Канцелярит becomes the plain verb: «в рамках задачи» → «в задаче», «является» → a dash or a real verb, «осуществить проверку» → «проверить», «данный» → «этот», «было принято решение» → «решили», «провели анализ» → «проанализировали».
- A spaced hyphen standing for a dash, or a dash that only joins two thoughts, gets fixed by the Russian rules below.
- Staging goes: a contrast with a claim nobody made («не просто X, а Y»), a pointer such as «важно отметить», a slogan of fragments («Без X. Без Y. Просто Z»), a question answered in the next breath («Зачем? Затем»), a label of honesty («честный разбор», «скажу прямо»), a retelling of the reader's question before the answer, a closing line that repeats the text.
- A tail that praises the fact («что подтверждает надёжность решения») goes. An image in a technical explanation («сервис задыхается») becomes the mechanism the source names («очередь растёт быстрее, чем её разбирают»); with no known mechanism, state the observed behavior.
- A report about something the reader can see that goes out without its picture gets the screenshot, by the screenshot rule in `AGENTS.md`.

## Plain writing

- Order follows the reader's question: the point, then the facts behind it, then the details. Identifiers, paths, links, and figures come after the point; many of them go into a list.
- Sentences vary in length; a run of equal sentences reads mechanical.
- A number replaces an evaluation («с 6,5 до 2 минут», not «заметно быстрее»), and observed behavior replaces a label. A figure keeps the condition it was measured under: sample, stand, percentile.
- When the actor does not matter, state the result («тесты прошли»); never invent an actor.
- Terms are written the way the team writes them (MR, стенд, под, LCP, p95); a whole foreign phrase gets translated.
- One hedge per claim, at the level of the evidence («по логам», «скорее всего»).
- Format follows content: a table for a comparison, a numbered list for steps, bullets for a set of like items, paragraphs for reasoning. A heading names a section. Bold, when needed, marks a phrase inside a sentence; a request or a decision is a plain sentence, such as «Где делаем фикс: в этой задаче или в отдельной?». Diagrams follow the show-me rule in `AGENTS.md`.
- Words carry the meaning: no emoji, and words in place of arrows.

## Russian

- Write the verb a person would say aloud: «проверил», «настроили», «сборка упала». Канцелярит is the noun-and-auxiliary version of the same sentence; the reread checks list its common forms.
- The dash goes where grammar needs it: between a noun subject and a noun predicate («Причина — гонка запросов»), between a condition and its result («Пришёл ответ — показываем блок»), before a summarizing word. A dash that only joins two thoughts becomes a period or a colon. The dash is «—» with spaces; a spaced hyphen in its place is a typo; a numeric range takes «–» without spaces (10–15 мс).
- Quotes are «ёлочки»; code and identifiers keep their own quoting.
- Numbers take a space between thousands and a decimal comma: 10 000, 8,9.
- Parentheses hold short figures and units («(59 KB, 0 %)»); an explanation in words becomes its own sentence.

## English

The same principles and reread checks hold. Also cut a trailing "-ing" phrase that adds no fact ("ensuring…", "highlighting…"), swap stock words such as "leverage", "seamless", and "crucial" for plain ones, and use straight quotes.

## Genres

- Reply to the user: the answer or result first, then what the user needs to decide or do. The reply reports outcomes; the work process stays in the working record.
- Message to a colleague: the point or request in the first line; `AGENTS.md` sets the register.
- Comment or review reply: the answer first («да, поправил», «нет, потому что…»), then one or two sentences of reasons.
- Task description: why in a sentence or two, what to do as a numbered list, how to check the result.
- Change description (MR, PR): the project's template sets the structure; this skill sets the language.
- Long report or document: a title that names the subject, a short summary first, then sections that each open with their point.

## Examples

Reply to the user, before:

> Я провёл анализ логов сборки и могу сообщить, что основной причиной падения пайплайна является нехватка памяти на шаге сборки Next.js, в связи с чем процесс завершается с ошибкой, при этом проблема воспроизводится только на раннерах с 4 ГБ.

After:

> Пайплайн падает из-за нехватки памяти: сборка Next.js завершается с OOM. Воспроизводится только на раннерах с 4 ГБ.

Comment on a task, before:

> В рамках задачи была проведена проверка доступности сервиса после обновления конфигурации, по результатам которой выявлено, что кеш не инвалидируется, что приводит к отображению устаревших данных пользователям.

After:

> После обновления конфига кеш не сбрасывается, и пользователи видят старые данные.

Task description, before:

> *Контекст:*
> Перед покрытием плагина тестами нужно закрыть замечания, найденные при разборе проекта. Иначе тесты либо закрепят некорректное поведение, либо появятся в CI, где сейчас нет ни одной проверки кода.
>
> *Что нужно сделать:*
> * *Проверки кода в CI.* Сейчас {{.gitlab-ci.yml}} содержит только OSV-скан на MR. Добавить на MR джобы {{npm run lint}}, {{npm run type-check}} и {{npm run build}} (установка зависимостей через {{npm ci}}, образ Node той же версии, что в {{.nvmrc}}).

After:

> Перед тестами плагина исправим замечания из разбора проекта. Иначе тесты закрепят ошибки или попадут в CI, где пока нет ни одной проверки кода.
>
> h3. Что сделать
> # Добавить проверки на MR: {{npm run lint}}, {{npm run type-check}}, {{npm run build}}. Сейчас в {{.gitlab-ci.yml}} есть только OSV-скан. Зависимости ставить через {{npm ci}}, Node той же версии, что в {{.nvmrc}}.

Message to a colleague, before:

> Привет! Хотел предупредить, что сегодня в 15:00 будет осуществлён деплой новой версии приложения на тестовый стенд. В связи с этим стенд может быть недоступен в течение примерно 10 минут, просьба учитывать это при тестировании.

After:

> Привет! Сегодня в 15:00 обновлю приложение на тестовом стенде. Стенд может быть недоступен минут 10. Лучше отложить тесты до 15:10.

Review reply, before:

> Из четырёх мест прежнее значение обязательно только у `mobileOpen`: строку `mobile-filter-button` читает существующий unit-тест, и переименование его сломает, а у `desktopRoot` и `banners.root` потребителей нет, поскольку прежний `data-testid` удалён из компонентов в этом же MR.

After:

> Старое значение нужно только у `mobileOpen`: строку `mobile-filter-button` читает `mobile-filter.test.tsx`. У `desktopRoot` и `banners.root` потребителей нет, старый `data-testid` удалён в этом же MR.
