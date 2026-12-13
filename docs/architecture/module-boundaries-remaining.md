# الحدود المتبقية بين وحدات الخلفية

القياس: 13 ديسمبر 2026 على مرشح الاستعادة المحلي المبني على `201fd0d014de8aa230f7507eb6554f40a237dcd6`. لا يثبت هذا المستند قبول دمج أو نشر أو صحة مسار مالي. الأداة: `pnpm check:backend-boundaries`؛ المصدر `scripts/check-backend-boundaries.mjs`؛ لم يُوسّع `scripts/backend-boundaries-baseline.json`.

## ما قيس فعلًا

| المقياس | القيمة |
|---|---:|
| اتجاهات الاستيراد بين الوحدات | 27 |
| عبارات الاستيراد بين الوحدات / الملفات المختلفة | 192 / 120 |
| الأزواج ذات الاستيراد في الاتجاهين | 2 |
| الاستيراد العكسي من common أو infrastructure إلى modules | 0 |
| مواضع الكتابة العابرة المكتشفة، بما فيها المشترك | 87 |
| الكتابة إلى activityLog وoutboxEvent المشتركتين، مسموحة صراحة | 39 |
| مواضع الكتابة العابرة دون ops / قيود الكتابة المميزة ملفًا ونموذجًا | 48 / 44 |
| عبارات SQL الحرفية المعدّلة المكتشفة (داخل الملكية) | 7 |
| مجموع قيود baseline | 200 |

عدد الملفات ليس عدد عبارات الاستيراد؛ 19/13 و6/9 المذكورة في سجل نوفمبر أعداد ملفات. القياس الحالي يميّز الاثنين:

| الزوج | عبارات الاتجاه الأول / ملفاته | عبارات الاتجاه العكسي / ملفاته | سبب بقائه |
|---|---:|---:|---|
| bookings ↔ finance | 27 / 19 | 15 / 13 | الحجز يستدعي دفتر الفوترة وسياسة الاسترداد؛ المالية تستهلك أحداث الحجز ودفتر أرصدة الباقات. |
| finance ↔ org-experience | 11 / 6 | 9 / 9 | المالية تقرأ كتالوج الباقات وتسعير مجموعاتها؛ الكتالوج يستخدم تحويل المال `toHalalas`. |

أمثلة قابلة للمراجعة:

- `modules/bookings/bookings.module.ts` يستورد `FinanceModule`، و`complete-booking/complete-booking.handler.ts` يستدعي `BookingFinanceLedgerService` بدل كتابة جدول المالية مباشرة.
- `modules/finance/finance.module.ts` يستورد `PackageLedgerModule` و`OrgExperienceModule`؛ لا يستورد `BookingsModule`. دورة الاستيرادات المصدرية ليست دليلًا على دورة Nest DI.
- `modules/finance/package-purchases/refund-package-purchase/refund-package-purchase.handler.ts` يطلب إبطال الأرصدة من `PackageLedgerService`؛ عبارة `UPDATE "PackageCredit"` نفسها في `modules/bookings/package-ledger/package-ledger.service.ts`، داخل الوحدة المالكة. لا تخفيها عبارة «صفر كتابة بين الحجز والمالية»؛ انتقلت الملكية وبقي ترتيب المعاملة مسؤولية مشتركة تحتاج تحققًا ماليًا.
- `modules/finance/package-purchases/package-group-purchase-snapshot.ts` يعتمد على عقد/تسعير الكتالوج وعلى نوع دفتر الأرصدة. بعض الاستيرادات أنواع فقط؛ القياس يحسب النوع والقيمة معًا.
- `modules/org-experience/session-packages/package-constraints.helper.ts` و`create-session-package/create-session-package.handler.ts` يعتمدان على `finance/money.helper.ts`. إزالة هذه الحافة تحتاج قرارًا واضحًا عن مالك قاعدة التحويل؛ لا يُنقل منطق الأعمال إلى common لمجرد خفض الرقم.

لا تُحذف هذه الحواف آليًا. أي فصل لاحق يحتاج واجهة منشورة ومسؤولية محددة عن المال والأرصدة، مع اختبارات الإلغاء والاسترداد والتزامن وبقاء ترتيب الأقفال والعمليات داخل المعاملة. فحص الحدود وحده لا يغلق ذلك العمل.

## حدود الأداة والاستثناءات

الفاحص نصّي، ولا يثبت خلو المستودع من كل اقتران أو كتابة عابرة. يرصد استيرادات relative و`@/`، عمليات Prisma المباشرة عبر `prisma/tx/client/db/trx`، والأسماء البديلة البسيطة بـ`const` بما فيها `as`، وكتابات SQL الحرفية في tagged templates أو `Prisma.sql` ذات `UPDATE … SET` أو `INSERT INTO` أو `DELETE FROM`. لا يحتسب `SELECT … FOR UPDATE` تعديل بيانات.

لا يحل أسماء النماذج/الجداول الديناميكية، alias خاصًا بـdelegate، destructuring، إعادة الإسناد، SQL مبنيًا في دالة أو متغير مستقل، أو جميع صيغ PostgreSQL. ولا يحلل نطاقات المتغيرات كما يفعل TypeScript؛ أسماؤه قياس تقريبي يحتاج مراجعة بشرية. بعض `$executeRawUnsafe` يستقبل string SQL بدل template، فلا يشمله القياس الحرفي. عمليات الأقفال والقراءة الخام ليست صفرًا ولا تعني الاستقلال عن بيانات الوحدة الأخرى. استثناء `activityLog/outboxEvent` صريح، وليس اقترانًا أزيل.

المراجعة اليدوية شملت مسار استرداد الباقات ودفتر إبطال أرصدتها، وكذلك `txAny` المصبوبة في إنشاء/تعديل الباقات (كتابات داخل `org-experience`). اختبارات الحارس تثبت الحالات القابلة للرصد والحالات الديناميكية غير المدعومة؛ baseline بقي 200 قيد ولم يُرفع لإخفاء نتائج.

## عقد الإشعارات

`common/notification-intent/capture.contract.ts` هو مرجع معرّفات مستهلكي التسجيل وإصدار الحمولة ومفتاح المصدر. `comms/notification-outbox/notification-outbox.types.ts` يشتق قيمه منه. القيم المخزنة تبقى `comms.client-enrolled-client.v2` و`comms.client-enrolled-staff.v2` و`payloadVersion=1` و`client-enrolled:<clientId>`؛ لا ترحيل بيانات. اختبار `enrollment-capture-compatibility.spec.ts` يلتقط كل نوع ويعيد تشغيله ثم يمرره للمستهلك الحالي، ويثبت صف intent وإشعارًا واحدًا لكل مستهلك. هذا اختبار محاكاة داخل الذاكرة وليس إثبات تزامن قاعدة حقيقية أو تسليم مزود خارجي.
