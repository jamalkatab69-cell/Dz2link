# عدّاء الغروب — Sunset Runner

لعبة تسلّل جانبية (HTML5 Canvas + TypeScript + Vite) جاهزة للتغليف كتطبيق أندرويد عبر Capacitor.

## التشغيل
```bash
npm install
npm run dev          # تطوير على http://localhost:5173 (ويعمل على هاتفك عبر نفس الشبكة)
npm run typecheck    # فحص الأنواع
npm run build        # بناء نسخة الإنتاج في dist/
```
> يلزم Node.js 20 أو أحدث.

## هيكل المشروع
```
src/
  main.ts              نقطة البداية
  config.ts            كل أرقام اللعبة (سرعة، جاذبية، قفز، كاميرا…)
  core/
    game.ts            الحلقة الرئيسية + ربط الأجزاء + القوائم
    session.ts         جلسة مرحلة: أرواح، عملات، كشف، فوز/خسارة
    events.ts          ناقل الأحداث (EventBus) وتعريف كل الأحداث
    audio.ts           أصوات برمجية تستمع للأحداث
    storage.ts         حفظ التقدم (localStorage)
    camera.ts, math.ts, types.ts
  entities/
    player.ts          فيزياء + حالات + رسم الشخصية
    searchlight.ts     الطائرة والكشاف
    particles.ts       الغبار
  world/
    terrain.ts         التضاريس
    props.ts           الصناديق والطاولات (المخابئ)
    world.ts           العملات، الراية، رسم الأرض
    background.ts, palm.ts   السماء والجبال والنخيل
  input/input.ts       لوحة مفاتيح + أزرار + سحب + لمس
  ui/hud.ts            كل عمليات DOM (حالة، قوائم، رسائل)
  levels/              المراحل: level1.json … + index.ts
  styles.css
```

## إضافة مرحلة جديدة
1. انسخ `src/levels/level4.json` إلى `level5.json` وعدّل القيم:
   - `goalX` طول المرحلة · `lives` الأرواح · `terrain` الوعورة والإزاحة
   - `props.gap/density` كثافة المخابئ (أكبر `gap` وأقل `density` = أصعب)
   - `lights[]` كل عنصر طائرة: `radius` حجم الضوء، `sweep` مدى المسح، `speed` السرعة، `alertRate` سرعة الكشف
   - `coins` بداية العملات والمسافة بينها وعددها
2. أضفها في `src/levels/index.ts`.

## إضافة حدث جديد
عرّفه في `GameEvents` داخل `core/events.ts`، ثم `bus.emit('اسم', {...})` من أي كيان، و`bus.on('اسم', fn)` في الصوت أو الواجهة أو الإحصاءات.

## النشر على متجر Google Play
```bash
npm run build
npm run android:add          # مرة واحدة: ينشئ مجلد android/
npm run android:sync         # بعد كل تعديل: يبني وينسخ إلى أندرويد
npm run android:open         # يفتح Android Studio
```
1. غيّر `appId` في `capacitor.config.ts` (مثل `com.yourname.sunsetrunner`) قبل `android:add`.
2. لقفل الوضع الأفقي داخل التطبيق: في `android/app/src/main/AndroidManifest.xml` أضف للـ `<activity>`:
   `android:screenOrientation="sensorLandscape"`
3. الأيقونة والشاشة الافتتاحية: أداة `@capacitor/assets`.
4. من Android Studio: Build ▸ Generate Signed Bundle ▸ **Android App Bundle (AAB)** وارفعه في Play Console.
5. يلزم: حساب مطوّر، سياسة خصوصية، لقطات شاشة، وتقييم المحتوى. راجع شروط Play الحالية (قد تُطلب فترة اختبار مغلق للحسابات الجديدة).

## خطوات مقترحة لاحقًا
- رسومات شخصية حقيقية (sprite sheet) بدل الرسم الإجرائي
- أصوات وموسيقى حقيقية (ملفات في `public/`)
- أعداء حرّاس، مفاتيح وأبواب، نقاط حفظ
- إعلانات ومشتريات داخل التطبيق عبر إضافات Capacitor
