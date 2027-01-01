# Tern · GitHub rendering lab

![Tern at the scanner console](assets/banner-blocked.png)

A visual test of GitHub's native Markdown, check runs and review annotations. **All results are fictional.** No actual scanners, package installs, models or secrets are needed. The red check is intentional.

Open the [demo pull request](https://github.com/Jabbslad/tern-render-lab/pull/1) and compare the bot comment with the three check runs on the same commit. The states are alternatives, not sequential results:

- **blocked** — one required failure, two tools reporting the same finding, one sample line annotation.
- **incomplete** — a missing required report, represented by `action_required`.
- **passed** — required checks clear, advisory items remain.

Check the table at narrow widths, image alignment, collapsed details, light and dark mode, and the annotation on `preview.js` in Files changed. The artwork is PNG; GitHub owns the layout. The author is GitHub Actions, not a custom Tern app.

## Inline review gallery

[Compare the five styles in Files changed](https://github.com/Jabbslad/tern-render-lab/pull/2/files). Each line has the same defaulting mistake. A is a native warning; B–E are review threads. Try expanding the evidence without committing a suggestion if you want to keep the examples visible.

Run `node demo.mjs` locally to validate the fixtures and print their Markdown. The workflow publishes only on same-repository PRs from `demo` or `inline-demo` into `main`, using the base revision for code and artwork.
