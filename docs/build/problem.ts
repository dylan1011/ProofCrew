/** A mistake in the docs that must stop the build. All of them are collected, so one build shows every mistake. */
export class DocsError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`The docs have ${problems.length} mistake(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'DocsError';
    this.problems = problems;
  }
}
