# motion-test — تست ٥ ثواني لأقوى مكتبات الموشن من GitHub

الغرض: مقارنة مكتبات الموشن (تايبوغرافي متحرك + انتقال + حركة فخمة) على نفس المشهد ونفس المواصفات: 1080×1920، 30fps، 5 ثواني، ستايل داكن نحاسي/أحمر (Lalezar + Cairo).

- الصفحة: https://samskatim-dev.github.io/harat-syria/motion-test/
- التشغيل: GitHub Actions → workflow `motion-test` (workflow_dispatch) — `dom` matrix ((gsap, animejs, motion, pixi, konva, lottie, typed)) + `remotion` + `motion-canvas` + `revideo` → `publish`.
- كل مكتبة بمجلد معزول: `dom/<id>/` (main.js + meta.json + package.json) وmotion-canvas/ وremotion/ وrevideo/.
- المشهد المشترك: `shared/scene.css` + `shared/scene.js` + `shared/index.html`.
- الرندر: Playwright (سكرين شوت لكل فريم 1080×1920 عبر `window.__seek(t)` إلا typed.js بتسجيل مباشر) ثم ffmpeg → mp4.
- المخرجات: `index.html` + `results.json` + `media/` (فيديو + بوستر لكل مكتبة).
- السكربتات: `run/render_dom.py` و`run/render_framework.py` و`run/build_page.py` و`run/capture.py`.

المكتبات: GSAP+SplitText · Anime.js v4 · Motion (motion.dev) · Motion Canvas · Remotion · Revideo · PixiJS v8 · Konva · Lottie (lottie-web) · Typed.js. مرجع: HyperFrames وManim (مجرّبين قبل).
