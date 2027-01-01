# yt-dlp على GitHub Actions — تنزيل من يوتيوب (فحص ١/١/٢٠٢٧)

## الخلاصة
- yt-dlp مباشر على youtube.com من سيرفر GitHub = «Sign in to confirm you're not a bot» دايماً، حتى مع JS runtime (Node 22 + Deno 2.9.10) وحتى مع po_token من مزوّد bgutil-ytdlp-pot-provider (v2.0.2، script mode) وبكل العملاء: web, tv, web_safari, mweb, tv_simply.
- لا كوكيز: ما في جلسة يوتيوب محفوظة على السيرفر (لازم ملف cookies.txt من حساب، والأفضل يضل GitHub secret مو بالريبو).
- **الطريق اللي نجح:** Invidious عامة — `https://yt.chocolatemoo53.com/api/v1/videos/<id>?fields=title,lengthSeconds,formatStreams,adaptiveFormats` وبعدين التنزيل عبر `https://<instance>/latest_version?id=<id>&itag=160&local=true` (النسخة تعمل بروكسي للبث فما يبين IP السيرفر). رجع فيديو «Me at the zoo» (itag 160، 144p بلا صوت — يكفي لمقطع صامت).
- Piped (pipedapi.*) وcobalt (instances.cobalt.best): كل النسخ العامة رجعت خطأ/404/403 من السيرفر.
- yt-dlp على غير يوتيوب شغّال تمام: تيك توك ✓، فيسبوك ✓ (ريل share)، إنستغرام ✓ (reel)، Vimeo ✗ (بدو تسجيل دخول للعميل web).

## السكربتات
- `tools-test/run/ytdlp_alt_test.py` — الفحص الكامل (كوكيز → po_token → Invidious → Piped → cobalt → مواقع تانية) ويحدّث بطاقة yt-dlp بالصفحة.
- `tools-test/run/yt_invidious_dl.py <id_or_url> out.mp4` — سكربت جاهز لإعادة الاستعمال: يجيب قائمة النسخ من api.invidious.io ويجرّب واحدة واحدة.
- الورك-فلو: `.github/workflows/ytdlp-retest.yml` (تشغيل يدوي، ينشر النتيجة على https://samskatim-dev.github.io/harat-syria/tools-test/).

## ملاحظة
نجاح Invidious متعلق بنسخ عامة ممكن توقع بأي وقت؛ إذا فشلت النسخة جرّب اللي بعدها أو أعد التشغيل بوقت تاني.
