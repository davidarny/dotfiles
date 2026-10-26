# Jira tasks from Sentry

Write through the Atlassian Jira MCP. Descriptions and comments are Russian Jira wiki markup, checked with the `jira-syntax` validator; when its awk scan fails on characters such as `«»`, scan for `-text-` strikethrough and bare `!...!` by hand.

## Create

- Project `MST`, issue type `3` (Задача), labels `["DTF"]`.
- Required, or the create fails with 400: `customfield_15705` Направление `{"id": "16810"}` (tech) and `customfield_18814` Teams `[{"id": "23987"}]` (DTF Platform).
- Priority ids: `10002` Приоритет 1 (lowest), `10001` Приоритет 2, `10000` Приоритет 3 (highest).
- Assignee and Request participants per [Dats.Team Jira task creation](../../../references/dats-team.md#jira-task-creation); read the task back and confirm both fields before creation counts as complete.
- Summary starts with `[SSR]`; a research task starts with `Исследовать`.

Description:

```text
h3. Как есть

<cause at source level: file, function, condition>

||Группа в Sentry||Событий||Пользователей||
|[MOSTBET-NEXT-XXX|https://sentry2.dats.tech/organizations/sentry/issues/MOSTBET-NEXT-XXX/]|<events>|<users>|

<environment>, <period>. <hypotheses, labelled as such>

h3. Что нужно сделать

# <steps; a research task ends with deciding and filing the fix>
```

Append `*Найдено в рамках исследования:* [<triage key>]` only when a triage task exists.

## Link

- With a triage task, link it to each new task with `jira_linkIssues`, `linkType: Problem/Incident`, `inwardIssueKey: <triage>`, `outwardIssueKey: <new>`, so the triage task reads "causes"; read the first link back to confirm direction.
- Related existing tasks: `Relates`.
- Sentry note on each group: `Задача в Jira: https://jira.dats.tech/browse/<KEY> — <суть>.` Add `Найдено при разборе ошибок в <triage key>.` when a triage task exists.

## Cancel a duplicate

Only when the user requested cancellation or when correcting a duplicate created during the current task; finding an older duplicate authorizes no status change.

1. `jira_getTransitions`, then the `Отмена` transition (resolution Declined).
2. Post the justification as a separate comment naming the original task. A comment inside the transition payload is dropped silently, and Обоснование отмены cannot be set on a cancelled issue.
3. Link `Duplicate` with `inwardIssueKey: <duplicate>`, `outwardIssueKey: <original>`.
4. Read the comments back.

Move the Sentry context into the original task and add Sentry notes pointing to it.
