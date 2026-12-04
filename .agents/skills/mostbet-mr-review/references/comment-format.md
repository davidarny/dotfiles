# Mostbet Review Comment Format

Write every human-facing review text by `$writing-for-humans`. The structure below is for defect comments only.

## Outcome notes

A summary with no findings states the outcome and the concrete behavior or completed checks supporting it, in short prose, bullets, or `$show-me`, with descriptive evidence links. The ledger stays private; the defect headline and `Фикс:` do not apply.

## Defect comments

One self-contained Russian comment per validated finding.

## Required structure

````markdown
**<Конкретный дефект и его последствие>**

<Где находится проблема: `path:line`, символ или ветка. Что именно делает текущий код.>

<Какой достижимый сценарий запускает проблему и к какому наблюдаемому эффекту приводит. При необходимости — почему существующий guard/test/fallback не помогает.>

Фикс: <минимальное направление исправления>.

```tsx
<короткий пример исправления>
```
````

Include a minimal snippet after `Фикс:` by default, with the reviewed source's actual identifiers, APIs, types, and repository conventions. Use prose alone for a non-code action or when source and contract evidence cannot establish a correct snippet; explain that evidence gap.

## Headline

A bold factual statement, with the consequence when it improves precision.

Good:

- `**Колбэк читает устаревшую запись батча и запускает загрузку после выхода из viewport**`
- `**Под feature flags fallback становится null, поэтому блок снова схлопывается при гидрации**`
- `**Имя пропа уже фактической области применения и скрывает общий fallback**`

Avoid:

- `**Проблема с observer**`
- `**Возможный баг**`
- `**Можно улучшить**`
- severity prefixes such as `[P1]`;
- questions in the headline.

## Evidence narrative

A compact causal chain:

```text
changed code → reachable trigger → incorrect state/behavior → user or system impact
```

Use exact paths and current line numbers; the exact Jira requirement or artifact when the defect is requirement-specific; backticked identifiers, flags, values, and component names; concrete state sequences such as `[enter, leave]`; actual row counts, defaults, and return values; the precise reason an existing guard or test is insufficient.

Never dump the private validation checklist, cite an artifact that was listed but not inspected, speculate about future changes, cite a path without the behavior, use vague impact language, repeat one finding across several lines, or mention AI generation or co-authorship.

## No service commentary

The comment holds only the defect, evidence, impact, and fix: no prefaces, suffixes, or asides about the review process, comment placement, fallbacks, or tooling. Operational context for the user goes in the completion report.

## Fix section

Start with the literal prefix `Фикс:`. The fix is minimal, consistent with repository patterns, tied to the proven cause, safe for the branches in the evidence, and short enough to review inline. A broad refactor is never mandatory when a local correction solves the defect.

### Snippet quality

The author copies the snippet's shape, so write it the way the file would hold it.

- Establish the repository's convention by counting current usage, not by recall: naming of module constants, named types versus inline shapes, and file placement vary per repo, and `code-style/` plus `eslint.config.mjs` often document none of them. Report the count when the user questions the choice.
- Give every object, array, or schema entry its own line; a one-line declaration hides the shape the comment asks for.
- Name each nested literal the fix would extract, including siblings the defect did not mention; extracting one block and leaving its siblings inline contradicts the `Фикс:`.
- Run a snippet whose correctness depends on library behavior; keep the result private unless the user asks. Extraction that silently changes a generated value is a new defect.

## Full example

````markdown
**Колбэк читает только первую запись батча и запускает загрузку по устаревшему состоянию**

`IntersectionObserver` передаёт в callback массив записей, но `lazy-on-visible.tsx:33` разбирает только `entries[0]`. Если в одном батче приходит `[enter, leave]`, код видит только `enter`, ставит таймер и через 100 мс рендерит контент, хотя элемент уже вышел из viewport. Это сохраняет тот же сценарий ложной загрузки, который должна отфильтровать задержка.

Фикс: брать последнюю запись батча как актуальное состояние и сбрасывать pending timeout перед новой проверкой.

```tsx
const observer = createIntersectionObserver(entries => {
  const entry = entries[entries.length - 1];

  if (visibilityConfirmationTimeout !== undefined) {
    clearTimeout(visibilityConfirmationTimeout);
    visibilityConfirmationTimeout = undefined;
  }

  if (!entry?.isIntersecting) {
    return;
  }

  // ...
}, options);
```
````

## Concision rules

Two evidence paragraphs or fewer, a one-line title, the smallest meaningful hunk. Omit background the author knows unless it proves causality. No greetings, praise, summaries, or sign-offs.

## Plain Russian

The author reads once, between other tasks.

- One idea per sentence: location, mechanism, and consequence are three sentences.
- Subject and verb first, qualifiers after.
- Plain verbs: `проверяет` over `утверждает состояние`, `делает` over `осуществляет`, `нужен` over `используется потребителем`.
- State the point directly, without contrasting it with something nobody claimed: `Замер идёт в раннере` beats `Замер идёт не в браузере, а в раннере`.
- Punctuation: periods, commas, colons.
- Reread the final text with the `$writing-for-humans` checks.

Compare:

> Из четырёх мест прежнее значение обязательно только у `mobileOpen`: строку `mobile-filter-button` читает существующий unit-тест, и переименование его сломает, а у `desktopRoot` и `banners.root` потребителей нет, поскольку прежний `data-testid` удалён из компонентов в этом же MR.

> Старое значение кому-то нужно только у `mobileOpen`: строку `mobile-filter-button` читает `mobile-filter.test.tsx:191,201`. У `desktopRoot` и `banners.root` потребителей нет вообще, старый `data-testid` удалён из компонентов здесь же.

## Pre-publication text check

Confirm one validated defect in the headline; every assertion backed by the validation record; paths and line numbers matching the current head; explicit trigger and impact; `Фикс:` addressing the proven cause; any snippet matching current source, types, caller contracts, and conventions, with a behavior-dependent example checked; no hedging over missing evidence, service commentary, AI attribution, or internal reasoning.
