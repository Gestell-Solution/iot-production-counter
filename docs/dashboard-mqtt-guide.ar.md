# 📘 الدليل الشامل للـ Dashboard والـ MQTT والنشر (مرجع التيم — عربي)

<div align="center">

![Status](https://img.shields.io/badge/Status-Active-green)
![Audience](https://img.shields.io/badge/Audience-Engineering_Team-blue)
![Stack](https://img.shields.io/badge/Stack-HTML_CSS_JS_%7C_Docker_Mosquitto_%7C_Tailscale_Funnel_%7C_GitHub_Pages-orange)
![License](https://img.shields.io/badge/License-Gestell-orange)

**شرح تفصيلي لكل قرار هندسي، كل ملف، كل أمر، وكل مشكلة وحلها — من كتابة المتطلبات حتى تشغيل الـ Dashboard أونلاين مع سيرفر معزول**

*Smart Production Counter — Gestell Company*

> 🌐 **اللغة:** **العربية** | [English Guide](./dashboard-mqtt-guide.md)

</div>

---

## 📋 فهرس المحتويات

- [1. الصورة الكاملة للمعمارية](#-1-الصورة-الكاملة-للمعمارية)
- [2. القرارات الهندسية (ليه اخترنا كل أداة؟)](#-2-القرارات-الهندسية-ليه-اخترنا-كل-أداة)
- [3. المرحلة الأولى — كتابة المتطلبات قبل الكود (`dashboard/docs/`)](#-3-المرحلة-الأولى--كتابة-المتطلبات-قبل-الكود-dashboarddocs)
- [4. المرحلة الثانية — بنية الـ Dashboard ونظام الدخول والاختبارات (`dashboard/firmware/`)](#-4-المرحلة-الثانية--بنية-الـ-dashboard-ونظام-الدخول-والاختبارات-dashboardfirmware)
- [5. المرحلة الثالثة — عزل سيرفر Mosquitto داخل Docker (`mosquitto/`)](#-5-المرحلة-الثالثة--عزل-سيرفر-mosquitto-داخل-docker-mosquitto)
- [6. المرحلة الرابعة — رابط `wss://` ثابت للأبد عبر Tailscale Funnel](#-6-المرحلة-الرابعة--رابط-wss-ثابت-للأبد-عبر-tailscale-funnel)
- [7. المرحلة الخامسة — النشر التلقائي على GitHub Pages](#-7-المرحلة-الخامسة--النشر-التلقائي-على-github-pages)
- [8. المرحلة السادسة — ربط فيرموير الـ ESP32 وقواعد شغل التيم](#-8-المرحلة-السادسة--ربط-فيرموير-الـ-esp32-وقواعد-شغل-التيم)
- [9. مصفوفة القرارات للمشاريع القادمة (ملخص المذاكرة)](#-9-مصفوفة-القرارات-للمشاريع-القادمة-ملخص-المذاكرة)
- [10. أوامر التشغيل اليومي وحل الأعطال](#-10-أوامر-التشغيل-اليومي-وحل-الأعطال)

---

## 🏗️ 1. الصورة الكاملة للمعمارية

في مشروع **Smart Production Counter** فصلنا بين 4 أجزاء مستقلين عن بعض عشان كل جزء يبقى خفيف وآمن وسهل التطوير:

```text
┌───────────────────────────┐   MQTT TCP (1883)    ┌──────────────────────────────┐
│  جهاز ESP32               │ ───────────────────► │  Docker: spc-mosquitto       │
│  (config/include/         │ ◄─────────────────── │  • بورت 1883 (MQTT TCP)      │
│   secrets.h)              │   أوامر new_shift /  │  • بورت 9001 (WebSockets)    │
└───────────────────────────┘   set_target         │  • حماية: passwd + ACL       │
                                                   └──────────────┬───────────────┘
                                                                  │ شبكة Docker المعزولة: spc-net
                                                                  │ http://spc-mosquitto:9001
                                                                  ▼
┌───────────────────────────┐   WSS (TLS 443)      ┌──────────────────────────────┐
│  داشبورد GitHub Pages     │ ◄──────────────────► │  Docker: spc-tailscale       │
│  (HTTPS على الإنترنت)     │   mqtt.min.js        │  • Tailscale Funnel (HTTPS)  │
│  • صفر أسرار في الكود     │                      │  • رابط *.ts.net ثابت للأبد  │
└───────────────────────────┘                      └──────────────────────────────┘
```

### ليه فيه بورتين (`1883` و `9001`)؟
- **جهاز الـ ESP32 بيكلم `1883` (MQTT TCP):** لأنه متحكم دقيق بيفتح اتصال TCP مباشر وخفيف على الشبكة المحلية (`mqtt://<IP>:1883`).
- **المتصفح بيكلم `9001` (WebSockets) ومن بره `443` (`wss://`):** متصفحات الويب ممنوع فيها فتح اتصال TCP خام على `1883`؛ فلازم بروتوكول **MQTT over WebSockets** (`ws://` في الشبكة الداخلية، و **`wss://`** مشفّر لما الموقع يكون مرفوع على `https://`).

---

## 🧠 2. القرارات الهندسية (ليه اخترنا كل أداة؟)

دي الخلاصة اللي تفهم بيها **ليه** اختار التيم الطريقة دي دون غيرها، عشان تطبّق نفس التفكير في المشاريع الجاية:

| القرار | البدائل اللي كانت مطروحة | اللي اخترناه وسببه |
| :--- | :--- | :--- |
| **تشغيل الـ Dashboard** | 1) صفحة ويب محروقة جوه Flash الـ ESP32<br>2) تطبيق ويب مستقل يتصل بالـ MQTT Broker | **تطبيق ويب مستقل** — مبيحملش RAM أو Flash الـ ESP32، يسمح لعدد لا نهائي من المشاهدين في نفس الوقت (مدير + مشرف + شاشة مصنع)، يشتغل بـ Demo Simulator بدون هاردوير، وجاهز للتوسع لعدة ماكينات في Phase 2. |
| **تقنية الواجهة** | 1) React / Vue + Vite<br>2) Vanilla HTML5 + CSS3 + ES Modules بدون Build | **Vanilla HTML/CSS/JS بدون Build** — صفر تعقيد (`npm install` أو `build` مش مطلوبين)، يترفع كملفات Static على أي استضافة، مع تضمين الخط (`inter.woff2`) ومكتبة `mqtt.min.js` محلياً عشان يشتغل حتى في مصنع بدون إنترنت. |
| **استضافة السيرفر (Broker)** | 1) كل مبرمج يسطب Mosquitto في `/etc/` (Multi-server)<br>2) Cloud جاهز (HiveMQ/EMQX)<br>3) سيرفر Mosquitto واحد معزول في Docker | **Docker Mosquitto واحد معزول** — بيمنع تشتت السيرفرات بين التيم، مبيبهدلش `/etc/` على جهازك ولا بيتعارض مع أي مشروع تاني، ومجاني 100% وتحكمه بالكامل معاك (ومخفي بـ `.gitignore`). |
| **إتاحة السيرفر أونلاين (`wss://`)** | 1) Cloudflare Quick Tunnel (`trycloudflare.com`)<br>2) `ngrok` مجاني<br>3) نقل DNS الدومين الرئيسي `gestell-co.com`<br>4) **Tailscale Funnel جوه Docker** | **Tailscale Funnel جوه Docker** — حلّ كل المشاكل سوا:<br>• رابط `wss://` **ثابت للأبد** حتى بعد قفل اللابتوب وفتحه (عكس `trycloudflare.com` العشوائي).<br>• مبيطلعش صفحة تحذير HTML تكسر WebSocket (عكس `ngrok` المجاني `ERR_NGROK_6024`).<br>• مبيلمسش DNS موقع الشركة الرئيسي `gestell-co.com`. |
| **حماية دومين الشركة** | نقل الـ Nameservers بتاعة `gestell-co.com` لـ Cloudflare | **سيبنا `gestell-co.com` زي ما هو في Namecheap** — عشان نحمي موقع الشركة (`@`, `www`, `apply`, SPF/DMARC) من أي توقف. ولو حبينا نربط الداشبورد بـ `counter.gestell-co.com` نضيف سطر `CNAME` واحد فقط. |

---

## 📋 3. المرحلة الأولى — كتابة المتطلبات قبل الكود (`dashboard/docs/`)

قبل كتابة أي كود، كتبنا 5 ملفات مواصفات (`REQ`) داخل [`dashboard/docs/`](../dashboard/docs/) عشان يبقى فيه عقد واضح بين الفريقين (Dashboard & Firmware):

| الملف | وظيفته | أهم ما تم تحديده فيه |
| :--- | :--- | :--- |
| [REQ-01-PRD.md](../dashboard/docs/REQ-01-PRD.md) | متطلبات المنتج | الشخصيات المستهدفة، حدود Phase 1 و Phase 2، استبعاد أنظمة OEE الكاملة، المتطلبات الوظيفية `FR-01`..`FR-17` وغير الوظيفية `NFR-01`..`NFR-06`. |
| [REQ-02-ARCHITECTURE.md](../dashboard/docs/REQ-02-ARCHITECTURE.md) | المعمارية التقنية | فصل طبقة الاتصال (`adapters/`) عن الواجهة، حالات التوافر (`ONLINE` / `OFFLINE` / `STALE` بعد `15s`)، وتحديد حجم الذاكرة لشاشات العرض المستمرة 24 ساعة. |
| [REQ-03-DATA-CONTRACT.md](../dashboard/docs/REQ-03-DATA-CONTRACT.md) | عقد البيانات و MQTT | المواضيع الـ 4 (`telemetry`, `event`, `status`, `cmd`)، حقول الـ JSON الـ 13 بالوحدات والأنواع، وصيغة أوامر `new_shift` و `set_target`. |
| [REQ-04-UI-UX-SPEC.md](../dashboard/docs/REQ-04-UI-UX-SPEC.md) | مواصفات الواجهة | التصميم الصناعي (Dark افتراضي + Light)، شعار Gestell، ألوان الحالات المطابقة للـ LEDs، نوافذ التأكيد، والتجاوب مع الموبايل والشاشات. |
| [REQ-05-TEST-ACCEPTANCE.md](../dashboard/docs/REQ-05-TEST-ACCEPTANCE.md) | الاختبار والقبول | اختبارات الوحدة (`UT-01`..`UT-05`)، اختبارات MQTT (`E2E-01`..`E2E-08`)، واختبارات الأعطال (`RF-01`..`RF-05`). |

> **درس مهم للتيم:** توثيق `REQ-03-DATA-CONTRACT.md` من البداية خلى فريق الـ Dashboard وفريق الـ ESP32 يقدروا يشتغلوا بالتوازي من غير اختلافات في أسماء الحقول أو الـ Topics.

---

## 💻 4. المرحلة الثانية — بنية الـ Dashboard ونظام الدخول والاختبارات (`dashboard/firmware/`)

### 4.1 تقسيم الملفات ووظيفة كل ملف

```text
dashboard/firmware/
├── index.html                   # شاشة الدخول (#loginView)، هيكل الداشبورد (#appShell)، والنوافذ المنبثقة
├── styles/main.css              # متغيرات الألوان (Dark افتراضي + [data-theme=light])، وتنسيق الشبكة المتجاوبة
├── start.bat                    # تشغيل سريع على Windows بنقرة واحدة (http://localhost:8000)
├── package.json                 # لتشغيل اختبارات Node كـ ES Modules
├── assets/
│   ├── gestell-logo.png         # لوجو Gestell الكامل (في شاشة الدخول)
│   ├── gestell-mark.png         # علامة Gestell المختصرة (في الهيدر وأيقونة التبويب)
│   └── vendor/
│       ├── inter.woff2          # الخط مدمج محلياً (يعمل بدون إنترنت)
│       └── mqtt.min.js          # مكتبة mqtt.js 5.10.1 محلياً (تعمل بدون إنترنت)
├── js/
│   ├── config.js                # إعدادات ما قبل الرفع: brokerUrl, baseTopic, allowDemoMode (بدون باسوردات!)
│   ├── main.js                  # تشغيل التطبيق، إدارة جلسة الدخول والخروج، الثيم، وعداد الـ Stale كل ثانية
│   ├── adapters/
│   │   ├── mqttAdapter.js       # الاتصال بالـ Broker عبر WebSockets والتحقق من CONNACK وإعادة المحاولة
│   │   └── simulatorAdapter.js  # محاكي مدمج يولد داتا وأحداث كل 5 ثواني للتجربة بدون هاردوير
│   ├── domain/domain.js         # دوال نقية لتحليل الـ JSON والتحقق من الروابط والأخطاء وحساب النسب والأزمنة
│   ├── state/store.js           # مخزن الحالة + Buffers محدودة (720 قراءة، 100 حدث، 100 إشعار) لمنع تسريب الذاكرة
│   └── ui/render.js             # رسم الواجهة بـ textContent (حماية ضد XSS)، الرسم البياني SVG، والخط الزمني
└── tests/dashboard.test.js      # 8 اختبارات وحدة (Node test runner)
```

### 4.2 إزاي شاشة الـ Login / Logout بتشتغل بأمان في موقع Static؟
لإن كود JavaScript بتاع أي موقع Static مكشوف لأي حد يفتح المتصفح:
1. **ممنوع كتابة أي باسورد في `config.js`:** ملف `config.js` بيحمل بس رابط السيرفر العام (`brokerUrl`) واسم الخط (`baseTopic`).
2. **التحقق الحقيقي عند Mosquitto (`CONNACK`):**
   - أول ما تفتح الصفحة بيظهر `#loginView` فقط ويفضل `#appShell` مخفي (`hidden`).
   - لما تضغط **Sign in**، المتصفح بيفتح اتصال MQTT فعلي باليوزر والباسورد؛ الداشبورد **لا تفتح** إلا لما السيرفر يرد بقبول الدخول (`connect` / `CONNACK`).
   - لو اليوزر أو الباسورد غلط، `isMqttAuthError` بيمسك الرفض ويرجع رسالة `"Invalid username or password."`.
3. **حفظ الجلسة وزر Logout:**
   - اختيار *Keep me signed in* بيحفظ البيانات في `localStorage`؛ بدونه بتتحفظ في `sessionStorage` (تتمسح أول ما تقفل التبويب).
   - زر **Logout** بيقطع الاتصال ويمسح التخزينين ويرجع شاشة الدخول مع مسح خانة الباسورد.
4. **حماية HTTPS:** دالة `validateBrokerUrl` بتمنع استخدام `ws://` غير المشفر لو الموقع مفتوح على `https://`.

### 4.3 التشغيل والاختبار المحلي
```bash
# تشغيل سيرفر HTTP محلي (لأن ES Modules لا تعمل بـ file://)
cd dashboard/firmware
python3 -m http.server 8000     # افتح http://localhost:8000

# تشغيل اختبارات الوحدة
node --test tests/*.test.js
```

---

## 🐳 5. المرحلة الثالثة — عزل سيرفر Mosquitto داخل Docker (`mosquitto/`)

عشان نحقق **العزل الكامل** (ولا ملف يتكتب في `/etc/mosquitto/`) و**سيرفر واحد للتيم**، حطينا السيرفر كله جوه مجلد `mosquitto/` واستثنيناه من Git في `.gitignore` (`/mosquitto/`) عشان يفضل على جهاز المالك فقط.

### 5.1 مكونات مجلد `mosquitto/`
- `config/mosquitto.conf`:
  - `listener 1883 0.0.0.0` (`protocol mqtt`) لاتصال الـ ESP32 على الشبكة المحلية.
  - `listener 9001 0.0.0.0` (`protocol websockets`) لاتصال المتصفح.
  - `allow_anonymous false` + `password_file /mosquitto/config/passwd` + `acl_file /mosquitto/config/acl`.
  - `persistence true` لحفظ الرسائل المحتجزة (Retained / LWT) داخل `mosquitto/data/`.
- `config/acl`:
  - حساب `esp32-line-a`: مسموح له الكتابة في `telemetry` و`event` و`status`، والقراءة فقط من `cmd`.
  - حساب `dash-supervisor`: مسموح له القراءة من `factory/+/telemetry|event|status`، والكتابة فقط في `factory/+/cmd`.
- `config/passwd`: ملف كلمات السر المشفرة (`mosquitto_passwd` بصلاحية `600`).
- `start.sh`: بيعمل شبكة Docker معزولة اسمها `spc-net` ويشغّل حاوية `spc-mosquitto` بخيار `--restart unless-stopped`.
- `stop.sh`: يوقف الحاويات (`spc-tailscale`, `spc-mosquitto`) ويمسح شبكة `spc-net` مع الحفاظ على ملفات الـ `data/` والـ `tailscale/state/`.
- `users.sh`: لتغيير أو إضافة مستخدم جديد (`./mosquitto/users.sh <username>`).

### 5.2 مشكلة تعارض البورت على الجهاز وحلها
أول مرة شغلنا `start.sh`، بورت `1883` كان محجوز من خدمة `mosquitto` بتاعة Ubuntu نفسه، وDocker كان محتاج صلاحية المستخدم. الحل اللي اتنفذ:
```bash
sudo usermod -aG docker $USER
newgrp docker                     # أو تسجيل خروج ودخول
sudo systemctl stop mosquitto
sudo systemctl disable mosquitto  # عشان ما تشتغلش بعد الريستارت وتضرب مع الدوكر
./mosquitto/start.sh
```

---

## 🔒 6. المرحلة الرابعة — رابط `wss://` ثابت للأبد عبر Tailscale Funnel

### 6.1 ليه احتجنا `wss://` وليه Tailscale Funnel هو اللي كسب؟
- موقع GitHub Pages بيشتغل بـ `https://`، والمتصفح بيمنع أي اتصال `ws://` غير مشفر.
- أداة `trycloudflare.com` السريعة بتغير الرابط عشوائياً مع كل تشغيل.
- أداة `ngrok` المجانية بتعرض صفحة تحذير HTML (`ERR_NGROK_6024`) قدام طلب الـ WebSocket فبتوقع `mqtt.js`.
- **Tailscale Funnel داخل Docker (`tailscale/tailscale:stable`)** حل المشاكل التلاتة:
  1. شغال بالكامل جوه Docker على شبكة `spc-net` (`TS_USERSPACE=true` و `TS_SERVE_CONFIG=/config/serve.json`).
  2. بيحفظ هوية الجهاز وشهادة SSL في `mosquitto/tailscale/state/` — وبالتالي رابط **`wss://spc-mosquitto.<tailnet>.ts.net` يفضل ثابت للأبد** حتى لو قفلت اللابتوب وفتحته تاني.
  3. بيحوّل `HTTPS :443` داخلياً إلى `http://spc-mosquitto:9001` بسلاسة تامة (`HTTP/1.1 101 Switching Protocols` + `MQTT CONNACK`).

### 6.2 خطوات الإعداد اللي تمت
1. في لوحة Tailscale (`login.tailscale.com`):
   - من تبويب **DNS**: اتأكدنا إن **MagicDNS** شغال، وفعلنا **HTTPS Certificates** (`Enable HTTPS`).
   - من **Settings → Keys**: عملنا **Reusable Auth Key** وحفظناه في `mosquitto/.tailscale-authkey` بصلاحية `600`.
2. شغلنا `./mosquitto/funnel.sh`، وضغطنا على رابط تفعيل Funnel اللي ظهر في اللوجز لأول مرة.
3. تأكدنا من التشغيل:
   - `docker exec spc-tailscale tailscale funnel status` طبع `Funnel on` → `proxy http://spc-mosquitto:9001`.
   - جربنا الدخول الفعلي من المتصفح على `wss://spc-mosquitto.tail196284.ts.net` واشتغل `Live MQTT` و`Device ONLINE` بنجاح.

---

## 🚀 7. المرحلة الخامسة — النشر التلقائي على GitHub Pages

ملف الـ Workflow: [`.github/workflows/deploy-dashboard.yml`](../.github/workflows/deploy-dashboard.yml)

### إزاي بيشتغل؟
1. بيشتغل أوتوماتيك عند أي Push على `Master` يعدّل `dashboard/firmware/**` أو ملف الـ Workflow نفسه (أو يدوياً عبر `workflow_dispatch`).
2. بيسحب الكود باستخدام **`actions/checkout@v6`** مع `ref: Master` و `fetch-depth: 0` *(لاحظنا إن `checkout@v4` فشل في البداية بـ `exit code 128` / `couldn't find remote ref` مع SHA fetch وطلع تحذير Node 20؛ التحديث لـ `v6` مع تحديد `ref: Master` حل المشكلة تماماً)*.
3. بيشغّل اختبارات الوحدة `node --test tests/*.test.js` على Node 22 قبل الرفع.
4. يرفع محتويات **`dashboard/firmware`** فقط عبر `actions/upload-pages-artifact@v3` وينشرها بـ `actions/deploy-pages@v4`.
5. في إعدادات الـ Repo (**Settings → Pages → Source**) اخترنا **`GitHub Actions`**.
6. رابط الداشبورد الرسمي: `https://gestell-solution.github.io/iot-production-counter/`.

### (اختياري) ربطها بـ `counter.gestell-co.com` بدون لمس موقع الشركة
1. في **Namecheap → Advanced DNS**: أضف سجل `CNAME` واحد فقط (`Host = counter`، `Value = gestell-solution.github.io.`).
2. في GitHub **Settings → Pages → Custom domain**: اكتب `counter.gestell-co.com` واضغط **Save** ثم فعّل **Enforce HTTPS**.

---

## 🔧 8. المرحلة السادسة — ربط فيرموير الـ ESP32 وقواعد شغل التيم

### 8.1 ملفات إعدادات الفيرموير (`config/include/`)
- [`counter_defaults.h`](../firmware/Src/esp32-iot-smart-production-counter/config/include/counter_defaults.h): يحتوي على الـ Topics الـ 4 وثوابت العد والتوقيت، ويستدعي `secrets.h` تلقائياً بـ `__has_include` لو موجود.
- [`secrets.h.example`](../firmware/Src/esp32-iot-smart-production-counter/config/include/secrets.h.example): قالب آمن مرفوع على Git بدون أسرار.
- `secrets.h` *(مستبعد بـ `.gitignore`)*: يحتوي على بيانات الواي فاي وعنوان السيرفر المحلي (`mqtt://<LAN_IP>:1883`) وحساب `esp32-line-a`.

### 8.2 قواعد العمل بين التيم
- **زمايلك في مدينة تانية (مثل إسكندرية):** مش محتاجين يسطبوا أي حاجة؛ يفتحوا رابط GitHub Pages ويدخلوا بحساب `dash-supervisor`. ولو بيجربوا بيانات وهمية منفصلة على نفس السيرفر يغيروا **Base topic** إلى `factory/dev-<name>`.
- **لا تعديل في الكود عند إيقاف/تشغيل السيرفر:** لما تقفل اللابتوب أو تشغّل `./mosquitto/funnel.sh` تاني، رابط `wss://spc-mosquitto.tail196284.ts.net` يفضل ثابت بدون أي تعديل في `config.js`.
- **الحاجة الوحيدة اللي ممكن تتغير:** الـ IP المحلي للابتوب على شبكة الواي فاي (`192.168.1.5`) الخاص بالـ ESP32 لو الراوتر غيره — ويفضل تثبيته من إعدادات الراوتر (DHCP Reservation).

---

## 🧭 9. مصفوفة القرارات للمشاريع القادمة (ملخص المذاكرة)

استخدم الجدول ده في بداية أي مشروع IoT جديد عشان تختار المعمارية المناسبة في 5 دقايق:

| سيناريو المشروع | نوع الـ MQTT Broker المناسب | طريقة الإتاحة أونلاين | استضافة الـ Dashboard |
| :--- | :--- | :--- | :--- |
| **1. عرض سريع للواجهة بدون هاردوير** | `simulatorAdapter.js` المدمج | مش محتاج | سيرفر محلي أو GitHub Pages |
| **2. تطوير التيم / لابتوبك كسيرفر** | **Docker Mosquitto معزول** (`mosquitto/`) | **Docker Tailscale Funnel** (`wss://` ثابت، صفر تسطيب) | **GitHub Pages** (`actions/upload-pages-artifact`) |
| **3. تشغيل تجاري 24/7 واللابتوب مقفول** | Docker Mosquitto على **VPS** (أو EMQX/HiveMQ Cloud) | Nginx / Caddy بـ SSL (`wss://`) على دومين السيرفر | Cloudflare Pages / GitHub Pages / Nginx |
| **4. شبكة مصنع داخلية بدون إنترنت** | Docker Mosquitto على جهاز/Raspberry Pi بالمصنع (`ws://192.168.x.x:9001`) | مش محتاج (LAN فقط) | Nginx أو سيرفر Static محلي على نفس الجهاز |

---

## 🩺 10. أوامر التشغيل اليومي وحل الأعطال

| العملية / المشكلة | الأمر / الحل |
| :--- | :--- |
| **تشغيل السيرفر + الرابط الثابت** | `./mosquitto/funnel.sh` |
| **إيقاف السيرفر والـ Funnel بأمان** | `./mosquitto/stop.sh` |
| **إضافة مستخدم أو تغيير باسورد** | `./mosquitto/users.sh <username>` ثم `./mosquitto/start.sh` |
| **التأكد من الحاويات الشغالة** | `docker ps` (لازم تشوف `spc-mosquitto` و `spc-tailscale`) |
| **التأكد من حالة الـ Funnel** | `docker exec spc-tailscale tailscale funnel status` |
| **مراقبة لوجز Mosquitto** | `docker logs -f spc-mosquitto` |
| **إرسال رسالة اختبار من التيرمنال** | `mosquitto_pub -h 127.0.0.1 -p 1883 -u esp32-line-a -P "<PASS>" -t "factory/line-a/status" -r -m "online"` |
| **مسح رسالة محتجزة (Retained)** | `mosquitto_pub -h 127.0.0.1 -p 1883 -u esp32-line-a -P "<PASS>" -t "factory/line-a/status" -r -n` |
| **تفتح محلياً وتفشل على `https://`** | تأكد إن `brokerUrl` بيبدأ بـ `wss://` (مش `ws://`) وإن حالة Funnel ظاهر فيها `(Funnel on)` |

---

[⬅️ العودة لفهرس التوثيق](./README.md) · [📊 دليل الـ Dashboard](../dashboard/README.md) · [🇬🇧 English Guide](./dashboard-mqtt-guide.md)
