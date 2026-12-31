# Contributing to WATA6

[Home](README.en.md) · [简体中文](CONTRIBUTING.md)

Bug reports, documentation improvements and gameplay changes are welcome. Review the [project license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md) before contributing.

## Report an issue

Open an [issue](https://github.com/Lincb522/WATA6/issues) with the shortest steps that reproduce the problem. For rendering, startup, audio or touch problems, include as much of the following as possible.

- Version or commit, scene link, vehicle and camera view
- Device, operating system, browser, rendering backend and quality preset
- Expected and actual behavior, including how often it happens
- A screenshot, short video or first console error with personal information removed

## Submit changes

1. Branch from `main` and follow the [development guide](docs/DEVELOPMENT.en.md).
2. Keep each change focused. Run targeted tests while working and `npm run check` before submission.
3. Check landscape, narrow screens and rotation for touch changes. Name the backends tested for rendering changes. Distinguish emulated results from hardware tests.
4. Keep both changelogs in sync. The in-game launcher reads level-two headings from the Chinese `CHANGELOG.md`.
5. Describe what changes for the player, how to reproduce it, what you tested and what remains unverified. Keep generated builds, credentials, browser saves and environment logs out of commits.

For new models, artwork, audio or data, include sources, license terms, changes and required credits. Only contribute materials you can distribute publicly under the applicable terms. Preserve upstream licenses.
