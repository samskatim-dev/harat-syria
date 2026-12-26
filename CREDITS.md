# CREDITS — مجسمات 3D في «حارات سوريا»

كل مجسمات الـ GLB في مجلد `assets/` مرخّصة **CC0 1.0 (الملك العام)** — مسموح الاستعمال التجاري والتعديل بلا شرط نسبة. المصادر مذكورة تحت للمعلومة.

| ملف في `assets/` | المجسم | المصدر / المؤلف | الصفحة | الرخصة |
|---|---|---|---|---|
| `char_casual.glb` | شخصية Casual (رجل) — SkinnedMesh + هيكل 49 عظمة، 1.87م | Quaternius — Ultimate Modular Men Pack | https://quaternius.com/packs/ultimatemodularcharacters.html | CC0 1.0 |
| `char_swat.glb` | شخصية Swat | Quaternius — Ultimate Modular Men Pack | نفس المرجع | CC0 1.0 |
| `char_worker.glb` | شخصية Worker | Quaternius — Ultimate Modular Men Pack | نفس المرجع | CC0 1.0 |
| `car_taxi.glb` | تاكسي (4.2م) | Quaternius — Cars Pack | https://github.com/Papyszoo/CC0-Public-Domain-Models/tree/main/packs/quaternius-cars | CC0 1.0 |
| `car_sedan.glb` | سيدان | Quaternius — Cars Pack | نفس المرجع | CC0 1.0 |
| `car_suv.glb` | SUV | Quaternius — Cars Pack | نفس المرجع | CC0 1.0 |
| `tree_palm.glb`, `tree_pine.glb`, `tree_olive.glb` | نخلة/صنوبر/شجرة عريضة | Quaternius — Ultimate Nature Pack | https://quaternius.com/packs/ultimatenature.html | CC0 1.0 |
| `rock_a.glb`, `rock_b.glb`, `rock_c.glb` | صخور | Quaternius — Ultimate Nature Pack | نفس المرجع | CC0 1.0 |
| `ship_cruise.glb`, `ship_sail.glb`, `ship_boat.glb` | باخرة + سفينة شراع + مركب | Quaternius — Ships Pack | https://quaternius.com/packs/ships.html | CC0 1.0 |
| `gun_akm.glb`, `gun_awm.glb`, `gun_pistol.glb`, `gun_usp.glb` | AK / قناصة AWM / مسدس Deagle / USP | Quaternius — Ultimate Guns Pack (نسخة عامة على GitHub: OStarsO/ursina-shooter) | https://quaternius.com/packs/ultimategun.html | CC0 1.0 |

## ملاحظات
- كل المجسمات تُحوّل وقت التحميل إلى BufferGeometry بألوان الفيرتكس مع تصحيح المقاييس: إنسان 1.87م، سيارة 4.2م، بندقية ~0.92م، مسدس 0.32م، نخلة ~6.4م.
- **هاد المجسمات low-poly من Quaternius (CC0) — مش semi-realistic PBR اللي طلبها محمد أخيراً.** البدائل الـ semi-realistic موجودة بالروابط بـ`ASSETS_TO_DOWNLOAD.md`.
- AK-47 الـ PBR اللي بعتو محمد (`assets/guns/ak-47-real.glb` 45.7ميغا) انخفّض محلياً لـ1.6ميغا (`tmp/harat-syria/assets/game/gun_ak47.glb`) بس ما قدرنا نرفعه للريبو لعدم وجود طريق رفع ملفات binary — ضيفه يدوياً على `assets/gun_ak47.glb` وبيربطه الكود تلقائياً (الـ`akm` بياخد `gun_ak47` أولاً).
- **three.js r128** (MIT) + **GLTFLoader** (MIT) مدمجين بالـbundle.

## المشهد التجريبي (demo/) — منفصل عن اللعبة الكبيرة
كل مجسمات المشهد التجريبي `demo/assets/` مصادرها ورخصها موثقة بالتفصيل في **`demo/CREDITS.md`**:

| ملف في `demo/assets/` | المجسم | المصدر | الرخصة |
|---|---|---|---|
| `soldier_desert.glb` | Desert Soldier (Skinned + Idle/Walk/Run) | vinish.dev — https://vinish.dev/free-3d-models/soldiers | **CC BY 4.0** (نسبة إلزامية) |
| `ak47.glb` | AK-47 (Steel Tide world) | taradavies/OpenGameArt — https://opengameart.org/content/ak-47-1 · تكييف: AetherRadar/operation-steel-tide | **CC0 1.0** (هندسة) + MIT (خامات مولّدة) |
| `car_black.glb` | Realistic Car | mint.gg — https://mint.gg/free-3d-models/black-car | CC0 1.0 |
| `building_arabic_house.glb` | Traditional Arabic House | mint.gg — https://mint.gg/free-3d-models/traditional-arabic-house | CC0 1.0 |
| `palm_date.glb` | Date Palm Tree | mint.gg — https://mint.gg/free-3d-models/date-palm-tree | CC0 1.0 |

- الـAK القديم اللي كان مستعمل بالمشهد التجريبي (رخصة غير محددة) انستبدل بالـAK الـCC0 أعلاه.
