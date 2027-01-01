# HyperFrames test

Small 1080x1920 / 8 s Arabic kinetic-typography composition rendered by the `hf-test` GitHub Actions workflow.

- `project/index.html` — composition (GSAP paused timeline, clips with data-start/duration, Lalezar + Cairo via @font-face, RTL)
- `project/hyperframes.json`, `project/package.json` — project files
- `.github/workflows/hf-test.yml` — downloads fonts, generates audio with ffmpeg, installs `hyperframes`, lints/checks, renders MP4, publishes preview page + release
- `https://samskatim-dev.github.io/harat-syria/hf-test/` — preview page
- Release `hf-test-v1` — MP4, frames montage, logs
