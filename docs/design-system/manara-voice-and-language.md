# Manara Voice & UX Language

## Voice

Manara communicates with **clarity, composure, and accountability**. It is a trusted operations workspace, not a marketing campaign.

- Direct: say what the control does.
- Respectful: guide without blaming.
- Specific: name the record, status, cause, and next step.
- Calm: reserve urgency for genuinely urgent situations.
- Consistent: use one Arabic and English term for each domain concept.

## Bilingual terminology

| Concept | العربية | English |
|---|---|---|
| Workspace | مساحة العمل | Workspace |
| Branch | الفرع | Branch |
| Student record | ملف الطالب | Student record |
| Applicant | مقدم الطلب | Applicant |
| Enrollment | القيد | Enrollment |
| Attendance | الحضور | Attendance |
| Fee | الرسوم | Fee |
| Invoice | فاتورة | Invoice |
| Payment | دفعة | Payment |
| Approval | اعتماد | Approval |
| Workflow | مسار العمل | Workflow |
| Activity history | سجل النشاط | Activity history |
| Audit log | سجل التدقيق | Audit log |
| Related records | السجلات المرتبطة | Related records |
| Save | حفظ | Save |
| Cancel | إلغاء | Cancel |
| Retry | إعادة المحاولة | Retry |
| No results | لا توجد نتائج | No results |

Use domain-specific terms consistently. Where local regulation or institution policy defines an official term, that approved term takes precedence.

## Microcopy patterns

### Success
- AR: **تم حفظ التغييرات.**
- EN: **Changes saved.**

### Validation
- AR: **أدخل رقم الطالب للمتابعة.**
- EN: **Enter the student number to continue.**

### Error with recovery
- AR: **تعذر تحميل سجل الحضور. تحقق من الاتصال ثم أعد المحاولة.**
- EN: **Attendance could not be loaded. Check your connection and try again.**

### Empty state
- AR: **لا توجد سجلات حضور لهذه الفترة. غيّر الفترة أو أضف سجلاً جديداً.**
- EN: **There are no attendance records for this period. Change the period or add a record.**

### Confirmation
- AR: **سيتم نقل الطالب إلى الفرع المحدد. يمكنك مراجعة التفاصيل قبل التأكيد.**
- EN: **The student will be transferred to the selected branch. Review the details before confirming.**

## Rules

- Buttons start with an action verb.
- Labels describe the data, not the implementation.
- Do not expose API, database, queue, or internal system terminology to operators.
- Avoid “Oops”, “Great!”, “Amazing”, emoji, and exclamation marks in operational UI.
- Use Arabic punctuation and natural sentence order in Arabic; do not concatenate English fragments into Arabic labels unless the term is a recognized product name.
- Use explicit date, number, and currency formatting based on organization locale and currency.
