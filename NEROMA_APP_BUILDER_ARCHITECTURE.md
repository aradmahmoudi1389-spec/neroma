# NEROMA_APP_BUILDER_ARCHITECTURE

سند معماری Neroma به‌عنوان AI Application Builder. این سند بر اساس کد واقعی مخزن (شاخه `product/mvp-core`، کامیت `0404707`) و نتایج تست‌های اجراشده نوشته شده است. هر ادعا با یکی از برچسب‌های زیر مشخص شده است:

- **[تست‌شده]**: با اجرای واقعی تأیید شده است.
- **[نوشته‌شده]**: کد وجود دارد، ولی اجرای واقعی آن (روی Production یا در مسیر کاربر) تأیید نشده است.
- **[فعال در Production]**: روی Liara (`neroma.liara.run`) در دسترس است.
- **[استنباط]**: نتیجه‌گیری از کد، بدون اجرا.
- **[پیشنهاد]**: تصمیم معماری که هنوز اجرا نشده است.

---

## ۱. وضعیت واقعی پروژه فعلی

### ۱.۱ وضعیت Production (مهم)
- آخرین دیپلوی موفق روی Liara مربوط به کامیت `4ba16be` است. **[فعال در Production]**
- هیچ‌یک از کارهای بک‌اند بعد از آن (احراز هویت، پایگاه داده، محدودیت نرخ، تست‌ها) روی Production نیست. **[استنباط از تاریخچه دیپلوی]**
- هات‌فیکس `7a51162` روی `origin/main` است: `/api/chat` با `POST` روی Production پاسخ `503` می‌دهد و AI بسته است. نسخه‌ی Production از نظر کامیت با Liara CLI تأیید نشده است. **[فعال در Production: POST → 503، تأییدشده]**
- شاخه‌ی `product/mvp-core` با `origin/main` ادغام شده است. ادغام فقط در فایل `src/app/api/chat/route.ts` تداخل داشت و گیت AI همراه با بررسی نشست و نرخ نگه داشته شد. **[تست‌شده: lint، typecheck، unit، integration، HTTP و build]**
- **push و deploy انجام نشده است.** فعال‌سازی AI در Production فقط با تصمیم صریح مالک و پس از استقرار نسخه‌ی ادغام‌شده مجاز است.
- Liara به‌صورت خودکار از GitHub دیپلوی نمی‌کند؛ دیپلوی دستی با CLI است. تلاش دیپلوی خودکار قبلاً به build شکست خورده رسید. **[مشاهده‌شده]**

### ۱.۲ معماری Frontend
- Next.js 16.4.6 (App Router)، React 19.3.0، Tailwind 4.3.3 با PostCSS. بیشتر استایل‌ها CSS دستی است. **[تست‌شده: build]**
- Route Groups: صفحات بازاریابی (`/`، `/product`، `/pricing`، `/templates`، `/trust`، `/guides`)، ورود (`/auth`)، داشبورد (`/dashboard`)، استودیو (`/studio/*`)، موبایل (`/mobile`). **[نوشته‌شده]**
- **داده‌ی Frontend هنوز از localStorage است.** کلیدهای `neroma-projects`، `neroma-chat-history`، `neroma-first-<id>`، `neroma-msg-count`، `neroma-theme` در `dashboard/page.tsx`، `Studio.tsx`، `studio/chat/page.tsx`، `DashNav.tsx`، `StudioNav.tsx`، `Header.tsx` و `layout.tsx` استفاده می‌شوند. **[مشاهده‌شده]**
- صفحه‌ی `/auth` هنوز کد OTP را با API نمی‌سنجد؛ `router.push` مستقیم است و کامنت TODO دارد. **[مشاهده‌شده در آخرین بررسی کد]**

### ۱.۳ Project و ProjectFile
- مدل‌های `Project`، `ProjectMember`، `ProjectFile`، `ProjectVersion` در Supabase هستند و Migration `0001_init` و `0002_rate_limit` اعمال شده‌اند. **[تست‌شده]**
- API کامل CRUD پروژه، فایل‌ها، نسخه‌ها و بازگردانی وجود دارد. **[تست‌شده: ۲۹ تست HTTP]**
- **اما UI از این APIها استفاده نمی‌کند.** ویرایشگر کد فقط state محلی را به‌روز می‌کند و به `/api/projects/[id]/files` ذخیره نمی‌کند. **[مشاهده‌شده]**
- نمایش تاریخچه نسخه‌ها در UI وجود ندارد. **[مشاهده‌شده]**

### ۱.۴ Conversation و Message
- مدل‌های `Conversation` و `Message` در دیتابیس هستند و API ایجاد، فهرست، خواندن و حذف دارند. **[تست‌شده]**
- `/api/chat` در حالت `conversationId` پیام کاربر و پاسخ دستیار را ذخیره می‌کند و `tokensIn`/`tokensOut` را ثبت می‌کند. **[تست‌شده: مسیر ذخیره در تست‌ها پوشش داده شد؛ اتصال واقعی AI تست‌نشده است]**
- صفحه‌ی `/studio/chat` هنوز گفتگوها را در localStorage نگه می‌دارد. **[مشاهده‌شده]**

### ۱.۵ مدل‌های Prisma و دیتابیس
- ده مدل: `User`، `Session`، `OtpCode`، `Project`، `ProjectMember`، `ProjectFile`، `ProjectVersion`، `Conversation`، `Message`، `RateLimitEvent`. **[تست‌شده: prisma validate و drift صفر]**
- **مدل‌های کیف پول، اعتبار (credit)، اشتراک (subscription) و پلن وجود ندارند.** صفحه‌ی `/studio/billing` داده‌ی نمایشی است. **[مشاهده‌شده]**
- جدول Skills در دیتابیس وجود ندارد؛ `prisma/seed.ts` فقط لاگ می‌کند و لیست در `src/lib/skills-registry.ts` است. **[مشاهده‌شده]**
- اتصال از طریق Supabase session pooler (پورت `5432`). این pooler حداکثر ۱۵ اتصال هم‌زمان دارد. **[تست‌شده: خطای EMAXCONNSESSION]**

### ۱.۶ APIها و احراز هویت
| Route | وضعیت |
|---|---|
| `/api/auth/send-otp`، `verify-otp`، `me`، `logout` | نوشته‌شده، تست‌شده (HTTP)؛ SMS تنظیم نشده |
| `/api/projects*` (ایجاد، خواندن، ویرایش، حذف، فایل، نسخه، بازگردانی) | نوشته‌شده، تست‌شده (HTTP)؛ UI وصل نیست |
| `/api/conversations*` | نوشته‌شده، تست‌شده (HTTP)؛ UI وصل نیست |
| `/api/chat` | نوشته‌شده، تست‌شده (گیت، نشست، نرخ، مالکیت گفتگو، ۴۰۱/۴۰۴/۴۲۹/۵۰۲/۵۰۳)؛ گیت AI در Production بسته است |
| `/api/connections/github` | نوشته‌شده، تست‌شده (احراز هویت و مجوز)؛ توکن ذخیره نمی‌شود |
| `/api/security/audit` | نوشته‌شده، تست‌شده (احراز هویت)؛ اسکنر الگویی است |
| `/api/health` | نوشته‌شده، تست‌شده |

احراز هویت سمت سرور: OTP با HMAC، یک‌بارمصرف، ۵ تلاش، cooldown و قفل advisory. Session تصادفی با هش SHA-256 در دیتابیس و کوکی `__Host-`. **[تست‌شده]**

### ۱.۷ اتصال AI
- `src/app/api/chat/route.ts`: فراخوانی `fetch` به TARS با fallback به AvalAI، timeout ۲۵ ثانیه، بدون streaming، بدون tool calling. **[مشاهده‌شده]**
- **خروجی AI فقط متن است.** هیچ کدی پاسخ را به فایل تبدیل نمی‌کند؛ هیچ parser یا applier فایلی وجود ندارد. **[مشاهده‌شده]**
- سیستم‌پرامپت بر اساس مهارت‌های انتخاب‌شده ساخته می‌شود. **[مشاهده‌شده]**
- **ترتیب کنترل‌ها در `/api/chat`:** (۱) گیت `AI_CHAT_ENABLED` فقط با مقدار دقیق `"true"` باز می‌شود، وگرنه `503`؛ (۲) نشست معتبر، وگرنه `401`؛ (۳) محدودیت نرخ هر کاربر، ۲۰ درخواست در دقیقه، پیش از هر فراخوانی provider، `429` با `Retry-After`؛ خطای limiter یعنی `503`؛ (۴) اعتبارسنجی بدنه؛ (۵) مالکیت گفتگو، وگرنه `404`؛ (۶) فراخوانی provider. **[تست‌شده: HTTP و بررسی گیت با پرچم unset و `TRUE`]**
- **محدودیت per-IP** فقط وقتی فعال است که `TRUSTED_CLIENT_IP_HEADER` به یک هدر تک‌IP تأییدشده اشاره کند. `X-Forwarded-For` هرگز مورد اعتماد نیست. **[تست‌شده]**
- سقف مصرف مبتنی بر اعتبار یا مالی هنوز وجود ندارد. **[مشاهده‌شده]**
- پشتیبانی TARS/AvalAI از structured output یا tool calling **تأیید نشده است**. **[استنباط، نیاز به تأیید مستندات]**

### ۱.۸ GitHub integration
- `POST /api/connections/github` با GitHub Contents API (`PUT /repos/{owner}/{repo}/contents/{path}`) فایل‌ها را پوش می‌کند. هر فایل یک commit جدا می‌سازد. **[تست‌شده: مجوز و اعتبارسنجی؛ پوش واقعی روی مخزن آزمایشی انجام نشد]**
- توکن فقط برای همان درخواست استفاده و ذخیره نمی‌شود. **[مشاهده‌شده]**
- `src/lib/crypto.ts` (AES-256-GCM) نوشته شده ولی هیچ جایی استفاده نمی‌شود. **[مشاهده‌شده]**
- **ذخیره‌ی توکن برای هر کاربر وجود ندارد**، پس پوش خودکار ممکن نیست. **[استنباط]**

### ۱.۹ Preview و اجرای پروژه
- Preview فعلی `iframe` با `srcDoc` و `sandbox="allow-scripts"` است؛ `sandbox` بدون `allow-same-origin` یعنی iframe origin جدا دارد. **[مشاهده‌شده]** این الگوی درست است.
- `buildPreview` فقط `index.html` و `styles.css` را inline می‌کند. هیچ runtime برای React، Node یا بسته‌های npm وجود ندارد. **[مشاهده‌شده]**
- Visual Inspect در دو جا پیاده شده است: `INSPECT_SCRIPT` در `src/lib/studio.ts` (در UI استفاده می‌شود) و `src/lib/preview-bridge.ts` (فقط از بک‌اند GitHub و صفحه‌ی connections import می‌شود، ولی در UI preview استفاده نمی‌شود). **[مشاهده‌شده]** این تکرار باید یکی شود.
- `src/lib/inspect-tagger.ts` تگ `data-neroma-loc` را اضافه می‌کند؛ این تگ‌ها هنوز به فایل ذخیره‌شده تزریق نمی‌شوند و `cleanExport` در مسیرهای خروجی اجرا می‌شود. **[مشاهده‌شده]**

### ۱.۱۰ زیرساخت Liara
- برنامه `neroma`، پلن `medium-g2`، `scale 1`، پلتفرم `node`، پورت `3000`، build location `germany`، بدون disk. **[مشاهده‌شده از CLI]**
- اجرای standalone با `scripts/start.mjs` و کپی استاتیک در زمان build (چون runtime فایل‌سیستم فقط‌خواندنی است). **[تست‌شده: خطای EROFS قبلی]**
- ساخت دیتابیس Liara انجام نشده؛ از Supabase استفاده می‌شود. **[مشاهده‌شده]**
- متغیرهای SMS (`SMS_API_KEY`، `SMS_PATTERN_CODE`، `SMS_SENDER_LINE`)، `OTP_SECRET` و `DATABASE_URL` روی Liara تنظیم نشده‌اند. **[مشاهده‌شده]**

### ۱.۱۱ تست و CI
- ۱۹ تست واحد، ۱۱ تست سرویس، ۲ تست cooldown، ۲۹ تست HTTP. **[تست‌شده]**
- ابزار اجرا: `tsx` (devDependency). **[تست‌شده]**
- فایل CI (`.github/workflows/ci.yml`) روی GitHub نیست و محلی و untracked است، چون توکن فعلی scope `workflow` ندارد. **[مشاهده‌شده]**
- Build روی Windows با heap پیش‌فرض گاهی OOM می‌دهد؛ با `--max-old-space-size=8192` پاس می‌شود. Build روی Linux هنوز تست نشده است. **[تست‌شده با شرط]**

### ۱.۱۲ آنچه قابل استفاده مجدد است و آنچه باید بازطراحی شود

| بخش | وضعیت | تصمیم |
|---|---|---|
| OTP، Session، کوکی، قفل، cooldown، rate limit | تست‌شده | **استفاده مجدد** |
| مدل مالکیت و نقش (`checkAccess`، ۴۰۳/۴۰۴) | تست‌شده | **استفاده مجدد** |
| `project-store` (فایل، نسخه، بازگردانی، prune) | تست‌شده | **استفاده مجدد**، با افزودن diff |
| `validation.ts` (مسیر فایل، اندازه، نام) | تست‌شده | **استفاده مجدد** |
| `sms/farazsms.ts` | تست‌شده با mock | **استفاده مجدد**، تا تأیید ارسال واقعی |
| Prisma schema و Migrations | تست‌شده | **استفاده مجدد** و گسترش |
| `api/chat` (fallback، ذخیره پیام) | تست‌شده جزئی | **بازطراحی**: خروجی ساختاریافته، quota، صف |
| `studio.ts` (`buildPreview`) و UI ویرایشگر | نوشته‌شده | **بازطراحی**: ذخیره از API، runtime |
| `preview-bridge.ts` و `INSPECT_SCRIPT` | تکراری | **یکی کردن** |
| `security-audit.ts` | الگویی | **گسترش** (تحلیل وابستگی و الگوهای بیشتر) |
| `crypto.ts` | نوشته‌شده، استفاده‌نشده | **استفاده** برای توکن GitHub و Liara |
| صفحات Dashboard/Studio/Billing | localStorage یا نمایشی | **بازطراحی داده**، ظاهر حفظ شود |
| `skills-registry.ts` | ثابت در کد | **انتقال به دیتابیس** وقتی Prisma آمد |
| کیف پول، اعتبار، پلن | وجود ندارد | **ساخت از صفر** |

---

## ۲. معماری هدف

اصل راهنما: **Neroma هیچ کدی را بدون اعتبارسنجی اعمال نمی‌کند، و هیچ کد کاربر را روی سرور اصلی اجرا نمی‌کند.**

```
            ┌──────────────────────────── Frontend (Next.js) ───────────────────────────┐
            │ Dashboard | Projects | Workspace (chat, editor, preview, tabs) | Settings │
            └──────────┬───────────────────────────────┬──────────────────┬────────────┘
                       │ REST (session cookie)          │ postMessage      │ iframe (sandbox)
                       ▼                                ▼                  ▼
          ┌──────────────────────────┐        ┌──────────────┐   ┌──────────────────────┐
          │  API Gateway (Route      │        │ Inspect/Edit │   │ Preview Runtime      │
          │  Handlers, auth, quota)  │        │ bridge       │   │ (static MVP; runner  │
          └──┬──────┬──────┬────────┘        └──────────────┘   │  later, isolated)    │
             │      │      │                                    └──────────────────────┘
   ┌─────────▼─┐ ┌──▼─────┐ ┌▼──────────────┐
   │ AI        │ │ Build  │ │ Project Store │◄─── Version Control (ProjectVersion, diff)
   │ Orchestr. │ │ Queue  │ │ (files, meta) │
   └─┬───────┬─┘ │ (DB)   │ └───────────────┘
     │       │   └──┬─────┘
     ▼       ▼      ▼
 Planning  Code Gen  Execution Runner ── Test & Repair ── Preview
 Engine    Engine   (isolated, limits)                  
                       │
                       ▼
       Deployment Engine ──► GitHub (per-user token, encrypted)
                       └────► Liara app per user project (CLI/API, verified first)
   Database Engine ──► per-project schema on Postgres (pooler, per-app role)
   Billing ledger ──► credits, usage per AI call, settlement
```

**مسئولیت هر جزء**

| جزء | مسئولیت | ورودی | خروجی | وابستگی | فناوری پیشنهادی |
|---|---|---|---|---|---|
| AI Orchestrator | تبدیل درخواست به job و مراحل، مدیریت agent‌ها و بودجه | درخواست کاربر، وضعیت پروژه | `BuildJob` با مراحل | Planner، CodeGen، Runner، Billing | جدول `BuildJob` + worker درون‌فرآیندی با قفل `FOR UPDATE SKIP LOCKED` |
| Project Understanding | فهرست فایل‌ها، `package.json`، وابستگی‌ها، ساختار Route و جدول | `ProjectFile` فعلی | خلاصه‌ی ساختاری کش‌شده با شماره نسخه | Store | پارس ساده بدون ابزار جدید |
| Planning Engine | برنامه‌ی ساخت و ترتیب تغییرات، قبل از کدنویسی | خلاصه‌ی پروژه، درخواست | `Plan` با مراحل؛ تأیید کاربر | Orchestrator | مدل AI با خروجی JSON اعتبارسنجی‌شده |
| Code Generation | تولید عملیات فایل (create/update/delete/rename) | `Plan`، فایل‌های مرتبط | `FileOperation[]` | Validator، Store | مدل AI با خروجی ساختاریافته |
| Operation Applier | اعتبارسنجی و اعمال عملیات، ساخت نسخه | `FileOperation[]` | نسخه جدید یا خطا | Store، Versions | تابع خالص + تراکنش |
| Database Engine | طراحی schema پروژه و Migration | مدل داده‌ی `Plan` | SQL و Migration برای schema پروژه | Store | ایزوله‌سازی per-project (بخش ۴) |
| Backend Engine | تولید Route Handler، منطق و احراز هویت | `Plan` | فایل‌های `src/app/api/...` | Code Gen، DB | همان Code Gen با قالب‌های امن |
| Execution Runner | اجرای ایزوله‌ی `npm ci`، build، test | فایل‌های نسخه | نتیجه، لاگ کوتاه | محدودیت‌ها (بخش ۴) | **تصمیم باز** (بخش ۹) |
| Preview Engine | نمایش زنده | فایل‌های نسخه | URL یا `srcDoc` | Runner یا static | دو سطح (بخش ۵) |
| Testing & Repair | اجرای lint/test/build، اصلاح حداکثر ۳ بار | خروجی Runner | عملیات اصلاحی | Orchestrator | حلقه‌ی محدود |
| Version Control | ثبت، diff و بازگردانی نسخه | عملیات اعمال‌شده | نسخه و diff | Store | `ProjectVersion` موجود + endpoint diff |
| Deployment Engine | Push به GitHub و دیپلوی Liara | نسخه‌ی انتخاب‌شده | commit و آدرس | Secrets، GitHub، Liara | Contents API، Liara (تصمیم باز) |

---

## ۳. نمودار ارتباط اجزا (جریان یک درخواست)

```
کاربر: «یک اپ مدیریت مشتری با ورود و فرم ثبت بساز»
  │
  ▼ POST /api/projects/:id/jobs   (auth + quota + balance check)
BuildJob(queued)  ── worker ──►  BuildJob(running)
  │
  ├─ Understand(project)        → خلاصه‌ی ساختار (کش)
  ├─ Plan(request, summary)     → Plan{steps, files, tables}  ──► کاربر تأیید می‌کند
  ├─ Generate(step_i)           → FileOperation[] (JSON اعتبارسنجی‌شده)
  ├─ Validate(ops)              → مسیرها، اندازه، محدودیت‌ها، تحلیل امنیتی
  ├─ Apply(ops)                 → ProjectFile + ProjectVersion (تراکنش)
  ├─ Preview/Run(version)       → Runner یا static preview
  ├─ Test&Repair(errors) ≤ 3    → عملیات اصلاحی  (اگر شکست: BuildJob(failed) با علت)
  └─ Settle(usage)              → کسر اعتبار در ledger
BuildJob(succeeded)  ──► UI: نسخه‌ی جدید، diff، پیش‌نمایش
```

---

## ۴. ساختار پیشنهادی پروژه

```
prisma/
  schema.prisma                # + BuildJob, BuildStep, AiUsage, CreditLedger, AppSecret, DeployTarget
  migrations/                  # فقط افزودنی؛ هر تغییر مخرب با تأیید صریح
src/
  app/
    (marketing)/...            # بدون تغییر
    auth/                      # اتصال به API
    dashboard/                 # Projects، Create New App
    studio/[id]/               # Workspace: Chat | Live Preview | Code | Database | Backend | Integrations | Deployments
    api/
      auth/*                   # موجود
      projects/*               # موجود + /diff و /jobs
      jobs/[id]/route.ts       # وضعیت و لغو job
      jobs/[id]/events/route.ts# SSE برای پیشرفت (بعداً)
      chat/route.ts            # موجود؛ به‌تدریج به Orchestrator منتقل شود
      preview/[versionId]/...  # static preview (فاز ۱)
      deploy/...               # فاز ۵
  lib/
    orchestrator/              # job state machine، worker، budget
    planning/                  # پرامپت و اعتبارسنجی Plan
    codegen/                   # FileOperation schema، validator، applier
    understanding/             # خلاصه‌ساز پروژه
    runner/                    # کلاینت Runner (فاز ۳+)
    billing/                   # ledger، quota، هزینه‌ی هر تماس AI
    crypto.ts                  # موجود؛ برای secrets
    security-audit.ts          # موجود؛ گسترش
    project-store.ts           # موجود
    validation.ts              # موجود
    rate-limit.ts              # موجود
  components/studio/           # بازطراحی داده، ظاهر حفظ شود
tests/
  unit/ integration/ http/ e2e/
docs/
  NEROMA_APP_BUILDER_ARCHITECTURE.md
```

---

## ۵. طراحی جریان ساخت اپلیکیشن

### ۵.۱ قرارداد خروجی AI (مهم‌ترین تصمیم)
مدل **فقط** یک شیء JSON با شکل زیر برمی‌گرداند. هر چیز دیگر رد می‌شود:

```json
{
  "summary": "string (≤ 300 کاراکتر)",
  "operations": [
    { "op": "create" | "update" | "delete" | "rename", "path": "src/app/x/page.tsx", "from": "optional", "content": "optional" }
  ]
}
```

**قواعد اعتبارسنجی (پیاده‌سازی نشده، طراحی):**
- `path` با همان `isValidPath` موجود بررسی می‌شود. مسیر `..`، مسیر مطلق و فایل خارج از allowlist رد می‌شود.
- `content` از `MAX_FILE_BYTES` بزرگ‌تر نباشد.
- حداکثر ۴۰ عملیات در هر مرحله.
- فایل‌های `.env*`، `package-lock.json` و `next.config.*` فقط با تأیید صریح تغییر می‌کنند.
- هیچ عملیاتی روی فایل‌های سیستم (`scripts/`، `prisma/migrations/`) مجاز نیست، مگر در job با نوع خاص.
- عملیات `update` با جایگزینی کل فایل یا بلوک `search/replace` (تعداد تطابق باید دقیقاً ۱ باشد).

### ۵.۲ مراحل
1. **Understand**: خلاصه‌ی ساختار از فایل‌ها و نسخه‌ی فعلی ساخته و کش می‌شود.
2. **Plan**: مدل برنامه‌ی ساخت را می‌دهد (مراحل، فایل‌ها، جداول). کاربر **تأیید** می‌کند؛ بدون تأیید، هیچ تغییری اعمال نمی‌شود.
3. **Generate**: برای هر مرحله `operations` تولید می‌شود.
4. **Validate**: قواعد بالا و تحلیل امنیتی (`security-audit`) اجرا می‌شود.
5. **Apply**: در یک تراکنش، فایل‌ها تغییر و `ProjectVersion` جدید ساخته می‌شود.
6. **Run/Preview**: بسته به سطح preview (بخش ۶).
7. **Test & Repair**: خطاها به مدل برمی‌گردند؛ حداکثر ۳ بار.
8. **Settle**: هزینه‌ی واقعی از `tokensIn/tokensOut` کسر می‌شود.

### ۵.۳ مدیریت خطا
- خروجی JSON نامعتبر: تا ۲ بار تلاش مجدد با خطای اعتبارسنجی؛ سپس job با علت شکست می‌خورد.
- عملیات نامعتبر: هیچ‌کدام اعمال نمی‌شود (تمام یا هیچ).
- شکست در Apply: تراکنش rollback می‌شود.

---

## ۶. معماری اجرای امن و Preview

### ۶.۱ سطح ۱: Static Preview (فاز ۱، قابل اجرا با معماری فعلی)
- فقط HTML/CSS/JS کلاینت، با `srcDoc` و `sandbox="allow-scripts"` (بدون `allow-same-origin`، بدون `allow-forms` برای ناوبری بیرونی).
- هیچ دسترسی به cookie، localStorage یا API اصلی نیست (origin جدا).
- Visual Inspect از طریق `postMessage` با پیام‌های نوع‌دار؛ پیام‌ها فقط تگ، متن و rect را می‌دهند.
- محدودیت: بدون backend و بدون npm.

### ۶.۲ سطح ۲: Isolated Runner (فاز ۳، نیاز به تصمیم زیرساخت)
برای اپ‌هایی با Next.js یا Node واقعی:
- **هرگز** روی همان کانتینر یا فرآیند اپ اصلی Neroma اجرا نشود.
- هر job در محیط جدا (container یا microVM) با:
  - CPU: ۰٫۵ هسته، RAM: ۵۱۲ مگابایت، زمان: ۱۰ دقیقه برای build و ۳۰ دقیقه برای سرویس، disk: ۵۰۰ مگابایت.
  - شبکه: فقط خروج به registry npm و API مدل‌ها؛ بدون دسترسی به شبکه‌ی داخلی یا metadata سرویس.
  - بدون secret اصلی Neroma؛ فقط secretهای خود پروژه، آن هم فقط در زمان اجرا.
  - فایل‌سیستم: فقط پوشه‌ی پروژه، بدون mount از میزبان.
  - `pids`، `nofile` و `nproc` محدود.
- پیش‌پیش‌بین: هیچ کد کاربر بدون محدودیت اجرا نشود، حتی برای build.

### ۶.۳ دسترسی پروژه‌ها به یکدیگر
- فایل‌ها: با `projectAccess` در همه‌ی مسیرها (موجود و تست‌شده).
- دیتابیس: هر پروژه schema جدا با role جدا (بخش ۷).
- Runner: هر job کانتینر جدا؛ بدون volume مشترک.
- Preview URL: توکن کوتاه‌عمر و امضاشده، نه شناسه‌ی قابل حدس.

---

## ۷. دیتابیس، Secrets، Pooling

### ۷.۱ دیتابیس برای پروژه‌های کاربران
**تصمیم پیشنهادی:** هر پروژه کاربر یک **schema جدا** در همان Postgres (مثلاً `app_<projectId>`)، با role جدا که فقط به همان schema دسترسی دارد. Migration هر پروژه توسط Database Engine ساخته و فقط در schema خودش اجرا می‌شود.
- مزیت: هزینه‌ی کم، مرزبندی مشخص.
- ریسک: تعداد زیاد schema روی یک Postgres کند می‌شود؛ حد مشخص باید تعیین شود (تصمیم باز).
- جایگزین: یک Supabase project جدا برای هر پروژه (گران، اما ایزوله‌ی کامل).

### ۷.۲ Secrets و Environment Variables
- جدول `AppSecret` با مقدار رمزنگاری‌شده (`encryptSecret`) و نام، `projectId`، زمان ایجاد.
- مقدار secret هرگز در پاسخ API برنمی‌گردد؛ فقط نام و زمان.
- هنگام اجرا، فقط secrets همان پروژه در محیط Runner تزریق می‌شوند.
- توکن GitHub و Liara کاربر هم همین‌جا با `AES-256-GCM` ذخیره می‌شوند (کد `crypto.ts` آماده است).
- کلید اصلی `ENCRYPTION_KEY` فقط در محیط سرور؛ چرخش کلید (key rotation) باید با نسخه‌ی `v1.` در payload پشتیبانی شود (در حال حاضر نسخه ثابت است).

### ۷.۳ Connection Pool
- وضعیت فعلی: session pooler با حداکثر ۱۵ اتصال. **[تست‌شده: خطا در بار موازی]**
- **پیشنهاد:** برای مقیاس، transaction pooler (پورت ۶۵۴۳) با `?pgbouncer=true` در Prisma و `directUrl` جدا برای Migration. این تغییر باید با تست بار و بررسی سازگاری prepared statementها (Prisma در حالت transaction pooler نیاز به تنظیم دارد) انجام شود.
- هر پروژه‌ی کاربر از همان pool استفاده نمی‌کند؛ روی اپ‌های تولیدشده، connection limit per role تنظیم می‌شود.

---

## ۸. صف کارهای طولانی، هزینه و مقیاس

### ۸.۱ صف
- جدول `BuildJob` با وضعیت `queued | planning | generating | applying | testing | succeeded | failed | cancelled`.
- Worker با `SELECT ... FOR UPDATE SKIP LOCKED` کار را برمی‌دارد؛ قفل job را به هر کدام یک worker می‌دهد.
- محدودیت‌ها: ۱ job فعال per user، ۱۰ job در صف per user، سقف کلی هم‌زمانی (مثلاً ۴).
- Liara با scale 1 یک فرآیند دارد؛ worker درون‌فرآیندی برای MVP کافی است. برای چند نمونه، worker جدا.
- لغو: `cancelled` با بررسی در هر مرحله.

### ۸.۲ مصرف توکن و هزینه
- هر تماس AI یک ردیف `AiUsage` می‌سازد: `jobId`، `model`، `tokensIn`، `tokensOut`، `costCents`، `provider`.
- قبل از شروع job: موجودی کافی بررسی و **مبلغ تخمینی رزرو** می‌شود (hold).
- بعد از پایان: هزینه‌ی واقعی کسر و مابه‌التفاوت برگردانده می‌شود (settle).
- سقف per job (مثلاً هزینه‌ی برآوردی ۱۰۰۰ تومان) و سقف روزانه per user.
- قیمت‌ها در پیکربندی جدا؛ هیچ نرخ در کد هاردکد نمی‌شود.
- **بازار نیاز به تأیید:** نرخ دقیق ارائه‌دهندگان و امکان دریافت شمارش توکن برای همه‌ی مدل‌ها باید بررسی شود.

### ۸.۳ مقیاس‌پذیری کاربران
- Frontend و API استateless هستند (session در دیتابیس)، پس افقی‌شدن ساده است.
- گلوگاه‌ها: connection pool، worker هم‌زمانی، و Runner.
- ترتیب: اول pooler و صف، بعد چند نمونه‌ی Liara، و بعد Runner توزیع‌شده.

---

## ۹. طراحی تجربه کاربری

### ۹.۱ ساختار مفهومی
| بخش | هدف | وضعیت فعلی |
|---|---|---|
| Dashboard | فهرست پروژه‌ها، ایجاد سریع | `/dashboard` با localStorage |
| Projects | جدول پروژه‌ها با وضعیت و نسخه | داده از localStorage |
| Create New App | ورودی ایده، انتخاب نوع اپ | ورودی ساده وجود دارد |
| AI Builder Workspace | چت، برنامه، تأیید | چت با localStorage و بدون تغییر فایل |
| Live Preview | نمایش زنده | static، بدون backend |
| Code / Files | درخت فایل، ادیتور، diff | ادیتور بدون ذخیره‌ی سرور |
| Database | مدل‌ها و جداول پروژه | وجود ندارد |
| Backend & APIs | Routeها، تست درخواست | وجود ندارد |
| Integrations | GitHub، Liara، SMS | فرم‌های نمایشی |
| Deployments | تاریخچه‌ی انتشار | وجود ندارد |
| Usage & Credits | مصرف و موجودی | نمایشی |
| Settings | پروفایل، امنیت، secrets | بخشی |

### ۹.۲ مسیر کاربر (هدف)
1. **ورود** با OTP (`/auth`) → داشبورد.
2. **ثبت ایده** در «Create New App»: متن فارسی یا انگلیسی + انتخاب نوع (وب، پنل مدیریت، API).
3. **برنامه**: Neroma برنامه‌ی ساخت را نشان می‌دهد؛ کاربر تأیید یا ویرایش می‌کند.
4. **ساخت**: پیشرفت مرحله‌ای (Understand، Generate، Apply، Test) با پیام‌های قابل فهم.
5. **آزمایش**: Live Preview کنار چت. کلیک روی المان، دستور اصلاح کوتاه.
6. **کد و Diff**: فایل‌های تغییرکرده با diff، و امکان بازگردانی نسخه.
7. **داده و API**: تب Database و Backend برای دیدن جداول و Routeها.
8. **انتشار**: اتصال GitHub، انتخاب شاخه، push؛ سپس دیپلوی (فاز ۵).

### ۹.۳ اصول کم‌کردن شلوغی
- در هر لحظه فقط یک چیز اصلی روی صفحه: چت و پیش‌نمایش؛ بقیه در تب‌ها.
- ابزارهای کمکی در نوار شناور آیکونی (موجود).
- هیچ دکمه‌ی نمایشی یا بی‌عملکرد نباشد؛ اگر قابلیتی هنوز نیست، باید در UI «به‌زودی» و بدون دکمه‌ی فعال باشد.

---

## ۱۰. نقشه راه اجرایی

اولویت: **یک MVP واقعی و کامل**، نه ده قابلیت نیمه‌تمام. تعریف MVP: کاربر با یک متن فارسی، یک اپ کوچک با یک جدول داده و یک فرم ساخته، در preview ببیند، یک عنصر را ویرایش کند، نسخه‌ی جدید داشته باشد و بتواند آن را به GitHub پوش کند.

### فاز ۰: تثبیت پایه
- **هدف:** ادغام کارهای `product/mvp-core` در یک شاخه‌ی قابل اعتماد، CI روی GitHub، رفع OOM Build.
- **فایل‌ها:** `.github/workflows/ci.yml`، `next.config.ts`، `package.json`.
- **وابستگی:** توکن GitHub با scope `workflow`.
- **خروجی آزمون‌پذیر:** CI سبز روی Pull Request؛ Build روی Linux.
- **معیار پذیرش:** CI سبز؛ Build در CI بدون heap سفارشی پاس شود، یا علت OOM ریشه‌یابی و ثبت شود.
- **تست:** تمام suiteهای موجود.
- **ریسک:** Build روی Linux ممکن است رفتار دیگری داشته باشد.

### فاز ۱: اتصال UI به API (بدون قابلیت جدید)
- **هدف:** Dashboard، Studio و Chat داده را از API بگیرند؛ localStorage فقط برای theme.
- **فایل‌ها:** `src/app/dashboard/page.tsx`، `src/app/studio/[id]/`، `src/components/studio/Studio.tsx`، `src/app/studio/chat/page.tsx`، `src/app/auth/page.tsx`، `DashNav.tsx`، `StudioNav.tsx`.
- **وابستگی:** فاز ۰، و تنظیم `SMS_*` در Liara برای ورود واقعی.
- **خروجی:** ورود واقعی با OTP؛ پروژه پس از خروج و ورود مجدد باز می‌شود؛ ذخیره‌ی فایل از ادیتور به سرور.
- **معیار پذیرش:** در دو مرورگر جدا، پروژه‌ی کاربر A برای B دیده نمی‌شود؛ ویرایش ذخیره می‌شود.
- **تست:** E2E (با Playwright یا مشابه؛ نیاز به تأیید وابستگی)، و تست API موجود.
- **ریسک:** مهاجرت داده‌ی localStorage باید بدون از دست رفتن انجام شود.

### فاز ۲: موتور تولید واقعی (هسته‌ی AI App Builder)
- **هدف:** Orchestrator، Planning، Code Generation با خروجی ساختاریافته، Applier و نسخه.
- **فایل‌ها:** `src/lib/orchestrator/`، `src/lib/planning/`، `src/lib/codegen/`، `src/lib/understanding/`، `prisma/schema.prisma` (BuildJob، BuildStep)، `src/app/api/projects/[id]/jobs/`.
- **وابستگی:** فاز ۱. تأیید اینکه TARS یا AvalAI خروجی JSON یا tool calling قابل اعتماد دارند.
- **خروجی:** پرامپت → Plan → تأیید → عملیات → نسخه‌ی جدید با diff.
- **معیار پذیرش:** از ۲۰ درخواست نمونه، حداقل ۸۰٪ خروجی معتبر و قابل اعمال باشد؛ خروجی نامعتبر هیچ تغییری ندهد.
- **تست:** واحد برای validator و applier (fixtureهای نامعتبر)، integration برای job و نسخه، و یک مجموعه‌ی ارزیابی ثابت.
- **ریسک:** کیفیت مدل؛ هزینه؛ تزریق دستور در محتوای فایل.

### فاز ۳: Preview واقعی و Test & Repair
- **هدف:** Static preview با Visual Inspect یکپارچه؛ سپس Runner ایزوله برای Next.js.
- **فایل‌ها:** `src/lib/studio.ts` و `preview-bridge.ts` (یکی شوند)، `src/lib/runner/`، زیرساخت Runner.
- **وابستگی:** تصمیم زیرساخت Runner (بخش ۱۱.۲، مورد ۱).
- **خروجی:** preview زنده؛ در Runner: build و test نتیجه.
- **معیار پذیرش:** کد مخرب نمونه (حلقه‌ی بی‌نهایت، درخواست به شبکه‌ی داخلی، دسترسی به `/proc`) نتواند به میزبان یا پروژه‌ی دیگر دسترسی یابد، و محدودیت منابع اعمال شود.
- **تست:** تست امنیتی با نمونه‌های مخرب، تست محدودیت منابع، تست حلقه‌ی repair (حداکثر ۳).
- **ریسک:** بالاترین ریسک امنیتی پروژه؛ هزینه‌ی زیرساخت.

### فاز ۴: پایگاه داده و Backend برای اپ‌های کاربر
- **هدف:** Database Engine (schema per project، Migration جدا) و Backend Engine (Routeها).
- **فایل‌ها:** `src/lib/db-engine/`، `src/lib/backend-engine/`، مدل `AppSecret`.
- **وابستگی:** فاز ۲ و ۳.
- **معیار پذیرش:** اپ تولیدشده جدول می‌سازد، CRUD کار می‌کند، و role پروژه‌ی A نمی‌تواند داده‌ی B را بخواند.
- **تست:** integration با دو پروژه، تست ایزوله‌سازی role.
- **ریسک:** تعداد schema، و ریسک SQL تولیدشده.

### فاز ۵: GitHub و Deployment
- **هدف:** توکن ذخیره‌شده‌ی رمزنگاری‌شده، push خودکار از نسخه، و دیپلوی اپ کاربر.
- **فایل‌ها:** `src/app/api/connections/github/`، جدول `DeployTarget`، `src/lib/deploy/`.
- **وابستگی:** فاز ۲، تأیید API دیپلوی Liara برای ساخت اپ‌های جدا (تصمیم باز ۳).
- **معیار پذیرش:** از یک نسخه، commit در مخزن کاربر ساخته شود؛ دیپلوی یک اپ آزمایشی موفق باشد.
- **تست:** integration با مخزن آزمایشی؛ تست توکن نامعتبر و محدوده.
- **ریسک:** Liara ممکن است برای ساخت اپ برنامه‌ریزی‌شده محدودیت داشته باشد؛ هزینه‌ی هر اپ.

### فاز ۶: کیف پول، اعتبار و اشتراک
- **هدف:** ledger، hold/settle، پلن‌ها و پرداخت.
- **فایل‌ها:** `src/lib/billing/`، جدول‌های `CreditLedger`، `AiUsage`، صفحه‌ی `/studio/billing`.
- **وابستگی:** فاز ۲ (مصرف واقعی)، قرارداد درگاه پرداخت.
- **معیار پذیرش:** مجموع ledger با مانده برابر باشد؛ شارژ تکراری با `refId` یکتا رد شود.
- **تست:** واحد برای محاسبه‌ی هزینه، integration برای hold/settle در شکست وسط کار.
- **ریسک:** مالی؛ نیاز به ممیزی.

### فاز ۷: مقیاس و سخت‌سازی
- transaction pooler، صف کامل با چند worker، پایش، و بازیابی از خطا.

---

## ۱۱. ریسک‌ها و تصمیم‌های حل‌نشده

### ۱۱.۱ ریسک‌های موجود (فوری)
1. **فعال‌سازی AI در Production** (`/api/chat`). وضعیت فعلی: گیت بسته و هات‌فیکس روی `origin/main` است. قبل از باز کردن گیت باید نسخه‌ی ادغام‌شده deploy، `AI_CHAT_ENABLED=true` در Production تنظیم، و یک بررسی دستی انجام شود. **تصمیم مالک لازم است.**
2. **کلیدهای منتشرشده باید rotate شوند**: توکن‌های GitHub، رمز پایگاه داده Supabase، توکن پیامک، Liara auth و کلید TARS در متغیرهای محیطی ویندوز. **[باز: اقدام مالک]**
3. **`npm audit`: ۴ آسیب‌پذیری high در زنجیره‌ی Prisma CLI** (`prisma`، `@prisma/config`، `effect`، `deepmerge-ts`). این بسته‌ها در runtime سرور استفاده نمی‌شوند، ولی رفع آن‌ها تغییر major نسخه‌ی Prisma است. **[باز]**
2. **تست ۱۲ (پروژه) یک بار شکست خورد** و علت آن پیدا نشد. **[باز]**
3. **OOM پیش‌فرض Build روی Windows.** **[باز]**
4. **رمز دیتابیس، توکن پیامک و توکن‌های GitHub** در گفتگو آمده‌اند و باید تعویض شوند. **[باز، اقدام کاربر]**
5. **Visual Inspect تکراری** در دو فایل. **[باز]**

### ۱۱.۲ تصمیم‌های فنی حل‌نشده (نیاز به تصمیم شما)
1. **Runner برای کد کاربر:** (الف) container روی VM جدا، (ب) Liara app جدا برای هر پروژه، (ج) برای MVP فقط static و client-side، و Runner در فاز بعد. **پیشنهاد من: ج برای MVP، سپس الف.** چون (ب) نیاز به تأیید API ساخت اپ Liara دارد که هنوز بررسی نشده.
2. **مدل قرارداد خروجی AI:** آیا TARS یا AvalAI از JSON schema یا tool calling پشتیبانی واقعی دارند؟ **[تأیید نشده]**
3. **دیتابیس اپ‌های کاربر:** schema جدا در Postgres (پیشنهاد) یا project Supabase جدا.
4. **Connection pooler:** انتقال به transaction pooler و مدیریت `prepared statements` در Prisma.
5. **مدل تجاری:** پلن‌ها، نرخ هر credit، و آیا هزینه‌ی hosting هر اپ به کاربر منتقل می‌شود.
6. **انتخاب ارائه‌دهنده‌ی پیامک:** FarazSMS انتخاب شده؛ ارسال واقعی هنوز تنظیمات می‌خواهد.
7. **Liara:** آیا برای ساخت خودکار اپ‌های جدا API یا CLI پایدار دارد؟ **[تأیید نشده؛ مستندات Liara در دسترس نبود]**
8. **Build روی Linux:** باید در CI یا یک ماشین Linux تست شود تا علت OOM مشخص شود.

### ۱۱.۳ آنچه در این سند تأیید نشده
- هیچ قابلیت تولید کد واقعی (Orchestrator، Codegen) هنوز پیاده‌سازی نشده است. **[نوشته‌نشده]**
- پیشنهادهای فاز ۲ تا ۶ فقط طراحی هستند و **[پیشنهاد]** محسوب می‌شوند.
- هیچ تغییری در کد، دیتابیس، Production یا GitHub در این مأموریت انجام نشد.

---

## ۱۲. جمع‌بندی برای تصمیم‌گیری
- **پایه‌ی محکم است:** احراز هویت، مالکیت، ذخیره‌سازی، و APIهای پروژه تست‌شده‌اند.
- **شکاف اصلی:** AI فعلاً متن تولید می‌کند ولی فایل تغییر نمی‌دهد، و UI هنوز از localStorage استفاده می‌کند.
- **گام بعدی پیشنهادی:** فاز ۰ (CI و OOM) و فاز ۱ (اتصال UI به API) به ترتیب، سپس فاز ۲ (موتور فایل) پیش از هر قابلیت دیگری.
- **تصمیم فوری:** زمان و شرایط باز کردن گیت AI در Production (فقط با تأیید مالک).
