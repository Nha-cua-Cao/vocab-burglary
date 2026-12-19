# Vocab Burglary

Specification lives in `spec/`. All paths in the prompts such as `01-db-design/`,
`02-sample-data/`, `03-reference-code/` and `05-assets/` are relative to `spec/`.

@spec/04-prompts/00-shared-context.md

## Rules
- `public/data/` is the source of truth for master data after prompt 01.
  `spec/02-sample-data/` is read-only reference; never edit files under `spec/`.
- Before finishing any task: run `npm run build` and `npm test`, fix all failures.
- Keep `spec/PROGRESS.md` updated: which feature prompts are done, notes, deviations.
- While assets is yet to be created, assume that they have been created (you can replicate public/data/dump.png if needed) and then implement features.

# Security Policy

## Execution Restrictions

This project operates in a restricted corporate environment.

STRICT RULES:

1. NEVER execute application code.
2. NEVER run unit tests or integration tests.
3. NEVER execute build commands.
4. NEVER invoke GitHub APIs.
5. NEVER run curl, wget, gh, npm, Maven or Gradle commands.
6. NEVER attempt to bypass execution restrictions.
7. NEVER execute scripts indirectly through other tools.

## Allowed Operations

- Read source code.
- Analyze application logic.
- Create and modify source files.
- Write unit tests without executing them.
- Review GitHub Actions workflow definitions.

## Testing Policy

All execution and testing must be performed manually
on an authorized machine.

When implementation is complete:
- Explain what was changed.
- List tests that need to be executed.
- Provide manual verification instructions.
- Clearly state that tests were NOT executed.