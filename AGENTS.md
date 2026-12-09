# Engineering conventions

- Use strict TypeScript and keep business logic independently testable.
- Keep database credentials and privileged operations on the server.
- Withhold assignments from every public surface until the database clock reaches the reveal and matching has completed.
- Enforce registration deadlines on the server and inside the insertion transaction.
- Enforce one DEV article and one DEV author per event in PostgreSQL.
- Commit every assignment and the matching timestamp atomically. Reject repeated and concurrent matching.
- Keep participation authentication-free and the experience religion agnostic.
- Prefer simple solutions and justify any new service or dependency.
- Preserve accessibility, reduced-motion support, dark mode and responsive behavior.
- Add regression tests for changes affecting registration, matching or reveal behavior.
- Keep the README synchronized with architecture and operations.
