# تحليل ومقارنة منصات أنظمة إدارة المدارس المرجعية (School ERP Benchmark)

**تاريخ التحليل:** 2026-12-22  
**الأداة المستخدمة:** `craft-anything-cli 0.7.0` (عبر خادم MCP المدمج مع محرك Chromium headless، أداتَي `web_site_open` و`web_site_capture` على عرضَي `1440px` و`390px`)، مدعوماً بالتحقق التفاعلي عبر `playwright-cli` والبحث الموثق للمصادر الرسمية.  
**الغرض:** مقارنة معمارية ووظيفية وتصميمية لأربع منصات تعليمية مرجعية مقابل البنية الحالية لإطار **Momken ERP** (`modules/school` و`packages/database/prisma/schema.prisma`) لتحديد الفجوات عالية القيمة وخارطة التطوير المقترحة.

> **ملاحظة منهجية:**
> - **البيانات الحية:** التُقطت `Vidyalaya` و`iSAMS` و`Rainbow ERP (Google Play)` بالكامل عبر `craft-anything-cli 0.7.0`.
> - **PowerSchool:** أظهر الالتقاط الآلي صفحة حماية ضد البوتات (9 عناصر DOM وسكربت تحدٍّ مشفّر واحد)، لذا اعتُمِد في تحليل قدراتها الوظيفية على التوثيق الرسمي والمصادر المنشورة. لإجراء التقاط حي لها مستقبلاً يُنصح بتمرير `--cdp-endpoint` من متصفح Chrome مفتوح على جهاز التطوير المحلي.
> - **ملفات الالتقاط الخام (المؤقتة أثناء الجلسة):** حُفظت في `/tmp/craft-analysis/{vidyalaya,isams,rainbow_play,powerschool}/` (`capture.json`، `README.md`، `screenshot-1440.png`، `screenshot-390.png`).

---

## 1. ملخص تنفيذي للمنصات الأربع

| المنصة | الفئة والسوق المستهدف | أبرز النماذج والقدرات | التقنيات ومقاييس الالتقاط (`craft-anything-cli`) |
| :--- | :--- | :--- | :--- |
| **Vidyalaya School ERP**<br>`https://www.vidyalayaschoolsoftware.com/` | ERP مدرسي شامل (سحابي ومحلي) — الهند، الشرق الأوسط، إفريقيا | 40+ وحدة، 2,000+ عميل، 1.8M طالب، 96% استبقاء. يركّز على 10 مزايا AI مدمجة (توليد الجداول، تحضير الدروس، النقل، القبول، الحضور، الرسوم، المحاسبة، المخزون، الخريجين)، تكامل **WhatsApp Business**، أجهزة البصمة والباركود المرتبطة بالرواتب، **Tally** للمحاسبة، وتتبع الحافلات. | **Next.js** + Bootstrap CSS + Cloudflare Turnstile + GTM + Hotjar + Factors.ai + Meta Pixel. الحجم: `1425×12905px`، `4,854` عنصر DOM، `300` صورة، `236` رابطاً، `2` نموذج، `250` طلباً (`69` سكربت، `12` CSS، `4` خطوط). **صحة الصفحة:** `0` أخطاء JS، **طلبا `429` فاشلان** إلى `api.factors.ai`. |
| **Rainbow ERP — SkyllX**<br>`https://play.google.com/store/apps/details?id=com.erp.teacherapp` | تطبيق جوال مرافق لنظام ERP مدرسي (أندرويد) | **تنبيه حاسم:** المعرّف `com.erp.teacherapp` **لا يخص Vidyalaya** (التطبيق الرسمي لـ Vidyalaya هو `com.vidyalaya.vidyalayaapp`)، بل يخص **Rainbow ERP** من مطوّر **SkyllX** (`rainbowerp.com` / `skyllx.com`)، الإصدار `v1.1.3` (تحديث 17 نوفمبر 2026، `100+` تحميل). أبرز إضافات `v1.1.3`: **تتبع الحافلات لحظياً (Real-Time GPS + ETA)** و**إدارة رحلات السائق (Driver Trip Management)** وعرض المحطات داخل الملف الشخصي. | Google Play Boq UI + GTM. الحجم: `1425×2282px`، `838` عنصر DOM، `25` صورة، `37` رابطاً، `0` نموذج، `58` طلباً. **صحة الصفحة:** `0` أخطاء، `0` طلبات فاشلة، `3` صور بلا `alt`. |
| **iSAMS by IRIS**<br>`https://www.isams.com/solutions/school-type/school-management-system-international-schools/` | MIS/SIS سحابي للمدارس الدولية والخاصة (IB / بريطاني / أمريكي، أعمار 3–18) | 1,800+ مدرسة عالمياً وحضور قوي في **الشرق الأوسط** (مثل New English School بالكويت). وحدات: MIS/SIS متعدد المناهج، القبول، المالية والرواتب، المدفوعات، **Wellbeing & Medical Centre**، **Bookings**، الامتثال، بوابة SMS، 3 بوابات مخصصة (معلم/ولي أمر/طالب). **معمارية API مزدوجة** (`REST` عبر OAuth 2.0 + `Batch API` للمزامنة المجدولة) و**+200 تكامل** (MS Teams, Google Classroom, Canvas, Moodle, Wonde, SchoolsBuddy). | **WordPress** + Perfmatters + Bootstrap + jQuery + **HubSpot** + GTM + Meta Pixel. الحجم: `1425×7647px`، `993` عنصر DOM، `30` صورة، `146` رابطاً، `0` نموذج، `145` طلباً (`32` سكربت، `5` CSS، `2` خط). **صحة الصفحة:** `0` طلبات فاشلة، خطأ سجل واحد (`requestStorageAccess` من reCAPTCHA). |
| **PowerSchool**<br>`https://www.powerschool.com/` | Connected K-12 Operating System — المدارس الدولية الكبرى والأنظمة التعليمية | نظام السجل المرجعي **PowerSchool SIS** متكامل عبر **OneRoster / REST APIs** مع **Enrollment** و**Schoology LMS** و**Unified Insights** (تحليلات تنبؤية وMTSS وإنذار مبكر) و**Operations/Finance ERP** (Allovue)، بالإضافة إلى مساعد الذكاء الاصطناعي السياقي **PowerBuddy**. | حُجب الالتقاط الآلي (`1440×900px`، `9` عناصر DOM، `3` طلبات، سكربت حماية WAF واحد مشفّر: `e-Put-I-wakd-...`). يتطلب التحليل الحي ربط متصفح محلي عبر `--cdp-endpoint`. |

---

## 2. تحليل أنظمة التصميم وتجربة المستخدم (Design Tokens & UX)

| المعيار | Vidyalaya | iSAMS | Rainbow ERP (متجر Google Play) |
| :--- | :--- | :--- | :--- |
| **الخطوط** | `Poppins, sans-serif` | `Roboto`, `Roboto Slab` | `Google Sans`, `Roboto`, `Google Material Icons` |
| **مقياس الخطوط (Desktop 1440px)** | H1 `35px` / H2 `30px` / H3 `16px` / Body `22px` | H1 `60px` / H2 `40px` / H3 `18px` / Body `12px` | H1 `64px` / H2 `22px` / Body `14px` |
| **مقياس الخطوط (Mobile 390px)** | H1 `24px` / H2 `24px` / H3 `14px` / Body `14px` | H1 `30px` / H2 `32px` / H3 `18px` / Body `12px` | H1 `24px` / H2 `18px` / Body `14px` |
| **لوحة الألوان الأساسية** | كحلي `#1f3965`، برتقالي `#fc4f19`، واتساب `#25d366`، خلفية دافئة `#fef9f8` / `#fff8f3`، نص `#333333` | رمادي داكن `#373948` / `#3e3f4e`، أزرق سماوي `#43a4dc`، خلفية فاتحة `#f1f1f1`، نص `#5e5c6a` | خلفية `#ffffff`، أخضر متجر `#01875f`، أزرق `#0b57d0`، نص `#202124` / `#5f6368` |
| **نصف قطر الحواف (Radii)** | `5px` / `7px` / `10px` / `15px` | `3px` / `4px` / `50%` | `4px` / `8px` / `16px` |
| **عرض المحتوى القياسي** | `1140px` | `1010px` | `1296px` |
| **عدد نقاط التوقف (Breakpoints)** | `24` | `24` | `24` |
| **التمرير الأفقي (Overflow)** | لا يوجد على `1440` و`390` | لا يوجد على `1440` و`390` | لا يوجد على `1440` و`390` |
| **إمكانية الوصول (A11y)** | `0` صور بلا `alt`، `0` عناصر بلا اسم | `0` صور بلا `alt`، `0` عناصر بلا اسم | `3` صور بلا `alt`، `0` عناصر بلا اسم |

### دروس معمارية وبصرية مهمة من المواقع المرجعية
- **معمارية النطاقات الفرعية المؤسسية في iSAMS:** فصل واضح ومنظم عبر `identity.isams.com` (SSO)، `public.isams.com` (بوابات المعلم والطالب وولي الأمر)، `developer.isams.com` (منصة API)، `status.isams.com` (صفحة حالة الخدمة)، `iuniversity.isams.com` (التدريب)، و`icommunity.isams.com` (المجتمع).
- **سهولة التواصل في Vidyalaya:** دمج قناة WhatsApp كمدخل مباشر للأهالي والعملاء المحتملين، مع إبراز التكاملات التشغيلية المحلية (البصمة، الباركود، المحاسبة، الحافلات) على الواجهة.
- **ملاحظة تحسين في Vidyalaya:** يحتوي نموذج الصفحة الرئيسية على حقول موسومة بـ `*` (`name`, `organization`, `Interest`, `email`) لكنها تحمل `required: false` على مستوى HTML؛ يجب دائماً في Momken ERP مطابقة التحقق في العميل والخادم معاً عبر Zod.

---

## 3. مصفوفة مقارنة الفجوات مع **Momken ERP**

يغطي مستودع **Momken ERP** حالياً أساساً مؤسسياً واسعاً في `packages/database/prisma/schema.prisma` (الطالب 360، القبول وسجلات المراجعة، الحضور، الجداول، الدرجات والتقارير، المالية والمحاسبة مزدوجة القيد، الموارد البشرية والرواتب، الصحة والعيادة والسلوك والمستشار، النقل، المكتبة، المخزون، الحجوزات والصيانة، محرك الموافقات، ومحرك Metadata/`IrModel`/`UiDocument` متعدد الفروع والمستأجرين مع دعم RTL/LTR).

| المجال | Momken ERP (الحالة الحالية) | المنافسون المرجعيون | مستوى الفجوة |
| :--- | :--- | :--- | :--- |
| **إدارة الطلاب والقبول والسلوك والصحة** | متوفر بالكامل (`Student`, `Guardian`, `Admission`, `AdmissionReviewLog`, `StudentBehaviorRecord`, `CounselorNote`, `StudentHealthProfile`, `ClinicVisit`, `StudentVaccination`) | متوفر في Vidyalaya وiSAMS وPowerSchool | منخفضة (قوة حالية) |
| **المالية والمحاسبة مزدوجة القيد** | متوفر (`FeeStructure`, `StudentInvoice`, `Payment`, `JournalEntry`, `CostCenter`, `FiscalYear`) | يتفوق على Rainbow؛ يوازي iSAMS؛ ينقصه فقط موصل تصدير/بوابات دفع جاهز | منخفضة–متوسطة |
| **تتبع الحافلات لحظياً + رحلات السائق** | جداول ثابتة فقط (`Vehicle`, `TransportRoute`, `RouteStop`, `TransportAssignment`) | **Rainbow ERP v1.1.3** (GPS لحظي + ETA + Driver Trip) و**Vidyalaya** | **مرتفعة** |
| **منصة API مزدوجة ومزامنة LMS (OneRoster)** | REST API داخلي (`/api/v1`) دون Batch API قياسي أو موصل OneRoster | **iSAMS** (`REST` + `Batch` + 200+ شريك) و**PowerSchool** (OneRoster sync) | **مرتفعة** |
| **قناة WhatsApp Business وأجهزة البصمة/RFID** | محرك إشعارات عام (`NotificationTemplate`, `NotificationRule`) دون موصلات خارجية جاهزة | **Vidyalaya** (WhatsApp Business + Biometric/RFID مرتبط بالرواتب) | **مرتفعة** |
| **بوابة التعلم/الواجبات + إدارة الحصص البديلة (Cover)** | بوابات أولية؛ لا توجد دورة واجبات/مواد تعليمية كاملة أو إحصاءات قراءة أو جدول بدائل المعلمين | **PowerSchool/Schoology** (Assignments + Grade Passback) و**iSAMS** (Cover + Read Stats) | متوسطة–مرتفعة |
| **تعدد المناهج (IB / Cambridge / AP / محلي)** | جداول `Curriculum` و`GradingScale` مرنة، لكن دون قوالب معايير تقييم دولية جاهزة | **iSAMS** و**PowerSchool** (Dual Curriculum K-12) | متوسطة |
| **التحليلات التنبؤية (Early Warning / MTSS)** | لوحات تقارير إحصائية أساسية (`reports-view.tsx`, `analytical-grading-view.tsx`) | **PowerSchool Unified Insights** (مؤشرات خطر الغياب والسلوك والدرجات) | متوسطة |
| **تطبيقات الجوال الأصلية (معلم / ولي أمر / سائق)** | تطبيق ويب متجاوب فقط (`apps/web`) | **Vidyalaya** و**Rainbow ERP** و**iSAMS** | متوسطة–مرتفعة (خارطة لاحقة) |
| **أدوات AI سياقية اختيارية** | غير مفعّلة حالياً (خارج النطاق ما لم تُطلب صراحة) | **PowerBuddy** و10 أدوات AI في Vidyalaya | اختيارية (مستقبلية) |

---

## 4. خارطة الإجراءات المقترحة لمشروع **Momken ERP**

تلتزم التوصيات بمبدأ **Zero Core Coupling** الموثق في `AGENTS.md` و`docs/roadmap/01-implementation-roadmap.md`، بحيث تبقى كل الإضافات المدرسية داخل `modules/school` و`packages/messaging` وموصلات التكامل دون تلويث نواة `packages/kernel`.

### المرحلة A — إضافات تشغيلية عالية الأثر (المدى القريب)
1. **النقل الذكي المباشر (`modules/school` — Transport Live):**
   - إضافة كيانات `TransportTrip`, `TripLocationPing`, `TripStudentBoarding` مرتبطة بـ `Vehicle` و`TransportRoute`.
   - نقاط API لحالة رحلة السائق (`scheduled -> active -> completed`) وحساب ETA وإرسال تنبيهات الاقتراب/الركوب عبر `OutboxEvent`.
2. **موصلات الاتصال والبصمة (`packages/messaging` + `apps/worker`):**
   - موصل **WhatsApp Business API** (معالجة القوالب المعتمدة لحالات الغياب، الفواتير، وتتبع الحافلة).
   - نقطة استيعاب **Biometric / RFID Webhook** موحّدة تُحوّل السجلات إلى `Attendance` و`EmployeeAttendance` وتُغذّي الرواتب تلقائياً.
3. **إدارة الحصص البديلة وإحصاءات قراءة التعميمات:**
   - إضافة `TeacherSubstitution` مرتبطة بـ `Timetable` و`LeaveRequest` لتغطية غياب المعلمين دون تعارضات.
   - إضافة `AnnouncementReadReceipt` داخل بوابة ولي الأمر والطالب (على غرار iSAMS) لقياس التفاعل.

### المرحلة B — الانفتاح المؤسسي والامتثال الدولي (المدى المتوسط)
4. **بنية التكامل المزدوجة (`REST` + `Batch API` + `OneRoster`):**
   - توسيع `apps/api` بتصدير **OpenAPI** موثّق وبوابة مطورين ومفاتيح تكامل **OAuth 2.0 Client Credentials** مقيدة بالنطاقات (`scopes`).
   - مسار تصدير **Batch CSV/JSON** مجدول عبر `apps/worker` ومعيار **OneRoster** للمزامنة مع Google Classroom وMS Teams وCanvas/Moodle.
5. **أطر المناهج المتعددة ومؤشرات الإنذار المبكر:**
   - حزم `GradingScale` جاهزة (IB DP/MYP، Cambridge IGCSE/A-Level، GPA الأمريكي، المنهج الوطني).
   - خدمة **Early Warning Scoring** داخل `modules/school` تجمع معدلات الغياب المتكرر وتراجع الدرجات وسجلات السلوك في لوحة قيادة استباقية.

### المرحلة C — التوسّع وتجربة المستخدم (المدى الأبعد)
6. **فصل البوابات والتوثيق الموحّد (نموذج iSAMS):** تنظيم المسارات والنطاقات الفرعية عند الإطلاق الإنتاجي (`identity`, `portal`, `developer`, `status`).
7. **واجهات جوال مخصصة (PWA / React Native / Flutter):** تغطي المعلم (الحضور السريع، الدرجات، البدائل)، ولي الأمر (الرسوم، الحضور، ETA الحافلة)، والسائق (إدارة الرحلات).

---

## 5. متابعة التحقق عبر `craft-anything-cli`

لتجاوز حجب البوتات في **PowerSchool** أو فحص لوحات تحكم مسجّلة الدخول لاحقاً على جهاز التطوير المحلي:

```bash
# 1. شغّل متصفح Chrome على جهازك المحلي بمنفذ تصحيح أخطاء محلي
google-chrome --remote-debugging-port=9222

# 2. اتصل بالمتصفح المفتوح من craft-anything-cli (خادم MCP أو التول مباشرة)
craft-anything-cli --allow-run --deep web-site-open \
  --url "https://www.powerschool.com/" \
  --cdp-endpoint "http://127.0.0.1:9222"
```
