# Job Tracker UI Design Notes

## Design principles

- Reuse the existing application shell, typography, color tokens, spacing, cards, and responsive navigation.
- Keep personal interview preparation visually and behaviorally separate from anonymous shared contributions.
- Put privacy and external-provider disclosures beside the action they explain rather than hiding them in settings.
- Use explicit steps and required inputs for the Resume Studio; never imply an AI operation happened inside the app.
- Preserve keyboard labels, visible status feedback, and mobile layouts.

## Resume & JD Studio

- Dedicated `/resumes` page with a three-stage progress flow: resume review, consolidated missing facts, and JD analysis.
- Inputs include resume paste/file selection and JD text/reference link; provide synthetic sample data for a safe demo.
- Show supported file types and the 5 MB maximum near the file chooser. Unsupported or oversized files produce an inline error.
- Show generated prompts in a labelled preview with a copy action. Provide a separate response field for the user's external-tool result.
- Explain that file parsing is local, URLs are not fetched, no in-app AI call occurs, and copying may expose the selected content to the chosen provider.
- Mark sample outputs as illustrative. State clearly that Phase 4 and final file generation are not implemented.

## Interview tracker

- Keep interview rounds attached to the relevant job/application and visually identify each stage.
- Round form supports HR, programming/coding, technical, system design, managerial, behavioural, final, and other.
- Each round contains an add/edit/delete question flow with question, answer, difficulty, feedback, and preparation notes.
- Mark private information as private by default; question CRUD must not offer implicit sharing.

## Interview Question Bank

- Dedicated `/question-bank` page separates “My private questions” from approved shared questions.
- Personal question search includes private answer and note fields only in the owner's private view.
- Sharing opens an explicit form for the selected question. Display exactly which fields will be contributed and require an affirmative confidentiality/anonymous-sharing checkbox before enabling submit.
- Display pending moderation status after submission; do not make a pending record appear in shared search.
- Shared questions render as text, show category/difficulty, and do not show contributor identity.
- Dedicated moderation route shows pending queue, review flags, and approve/reject/remove actions only to allowlisted moderators.

## Responsive and accessible behavior

- Forms use programmatic labels and semantic headings.
- Status messages use live regions; errors are associated with their inputs.
- Controls remain keyboard operable and focus-visible.
- On narrow viewports, cards and forms stack; avoid requiring horizontal scrolling to add or review a question.
- Validate visually at desktop and mobile widths and run automated accessibility checks before release.

## Source of truth

The implemented Next.js pages are the functional UI. `index.html` is a standalone earlier prototype and should not be treated as evidence that the new workflows are shipped.
