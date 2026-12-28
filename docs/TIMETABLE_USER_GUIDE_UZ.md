# UniFlow Timetable — Foydalanuvchi Qo'llanmasi

Ushbu qo'llanma **UniFlow Timetable** tizimida tezkor ishlash, xususan **oylik dars jadvalini (Schedule)** to'g'ri va xatosiz tuzish ketma-ketligini qisqa hamda tushunarli shaklda tushuntiradi.

---

## 1. Tizimga kirish va Rollar

Tizimda 4 ta asosiy rol mavjud:

| Rol | Kim yaratadi | Asosiy imkoniyatlari |
| --- | --- | --- |
| **Super Admin** | Server env orqali (1 ta) | Tizimning bosh egasi — Manager, Admin va O'qituvchilarni qo'shadi va rollarini boshqaradi |
| **Manager (Bosh yordamchi)** | Super Admin | Butun o'quv tizimini boshqaradi: dars jadvali tuzish, o'quvchilar, guruhlar, o'qituvchilar, xonalar va fanlar |
| **Admin (Texnik admin)** | Super Admin | Asosan dasturchilar uchun: texnik sozlamalar, API kalitlar va oddiy kundalik ishlar |
| **Teacher (O'qituvchi)** | Super Admin (`Users & Roles`) | Jadvallarni, o'z ish vaqtlari va darslarini ko'radi; davomat (`Attendance`) va baholarni (`Grades`) boshqaradi |

> **O'qituvchi birinchi marta kirganda:** Super Admin o'qituvchini qo'shishi bilan uning emailiga login va **vaqtinchalik parol** yuboriladi. O'qituvchi birinchi marta tizimga kirganda xavfsizlik uchun **yangi shaxsiy parol** o'rnatishi shart.

---

## 2. Dars jadvali (Schedule) tuzishdan oldin nimalar kerak?

Jadval tuzishdan oldin quyidagi **5 ta asosiy ma'lumot** tizimda tayyor bo'lishi kerak (tartib muhim):

### 1-qadam. Kohortlar va Guruhlar (`Academic`)
- **`Cohorts`**: o'quv yili / kurslar (masalan: `22`, `23`, `24`, `25`).
- **`Groups`**: dars o'tiladigan guruhlar (masalan: `24A`, `24B`, `N5A`) va ularning yo'nalishi (`Parent Group`: `IT`, `Japanese` va h.k.).

### 2-qadam. Xonalar (`Learning → Classrooms`)
- Dars o'tiladigan auditoriya va laboratoriyalarni kiriting (masalan: `A101`, `Lab-1`, `B201`) hamda sig'imini belgilang.

### 3-qadam. Fanlar (`Learning → Subjects`)
- Har bir fan uchun **nom**, **kod** (masalan: `IT-ALG`), **haftalik/umumiy dars soni** va tegishli **yo'nalish/kohort**ni kiriting.

### 4-qadam. O'qituvchilar va ularning ish vaqti (`Users & Roles → Teachers`)
- Super Admin `Users & Roles → Add teacher` orqali o'qituvchini yaratadi:
  1. Asosiy ma'lumotlar: ism, email, (ixtiyoriy staff raqami, telefon).
  2. **Kafedra va Fanlar**: o'qituvchi qaysi fanlardan dars berishini belgilang.
  3. **Ish kunlari va dars paralari (Availability)**: o'qituvchi haftaning qaysi kuni va qaysi parasida ishlay olishini belgilang.
     - *Muhim:* Ish vaqti belgilansa, AI va qo'lda jadval tuzishda darslar **faqat shu vaqtlarga** qo'yiladi.

### 5-qadam. Vaqt slotlari (`Time Slots`)
- Tizimda standart 6 ta para (`09:00–10:15` dan `16:40–17:55` gacha) oldindan tayyor bo'ladi.

---

## 3. Dars jadvalini tuzish (`Learning → Schedule`)

`Schedule` bo'limida jadval tuzishning **2 xil qulay usuli** bor:

### A) AI Avtomatik Jadval Generatori (`Schedule → Generate`) — Tavsiya etiladi
Katta hajmdagi oylik jadvalni bir necha soniyada to'qnashuvsiz tuzish uchun:

1. **Oy va Yil**ni tanlang (masalan: `2026-yil, Sentyabr`).
2. **Ish kunlari**ni belgilang (masalan: Dushanba–Juma yoki Dushanba–Shanba).
3. **Bayram / dam olish kunlari**ni belgilang (O'zbekiston rasmiy bayramlari avtomatik ko'rsatiladi).
4. **Dars talablari (Requirements)**ni kiriting:
   - **Guruh** + **Fan** + **O'qituvchi** + (ixtiyoriy **Xona**) + oydagi **darslar soni**.
5. **Generate** tugmasini bosing.

**Nima sodir bo'ladi?**
- Tizim ichidagi **Google OR-Tools CP-SAT** algoritmi barcha cheklovlarni (o'qituvchining ish kunlari/paralari, mavjud darslar, bayramlar va sig'im) hisoblab optimal jadval tuzadi.
- Agar qaysidir guruh yoki o'qituvchiga bo'sh slot yetmasa, tizim aniq sababini ko'rsatadi va bazaga chala ma'lumot yozmaydi.

---

### B) Qo'lda tuzish va tahrirlash (`Schedule → Manage`)
AI yaratgan jadvalni nozik sozlash yoki qo'lda dars qo'shish uchun:

- **Yangi dars qo'shish**: kerakli sana va para katakchasini bosing → Guruh, Fan, O'qituvchi, Xona tanlab saqlang.
- **Ko'chirish (Drag & Drop)**: dars kartochkasini sichqoncha bilan ushlab boshqa kun yoki paraga sudrab o'tkazing.
- **Tahrirlash / O'chirish**: mavjud dars ustiga bosib xona/o'qituvchini o'zgartiring yoki o'chiring.

---

## 4. Avtomatik To'qnashuv (Conflict) Himoyasi

Jadval tuzayotganda tizim **3 ta qoidani avtomatik tekshiradi** va xatolik bo'lsa saqlashga ruxsat bermaydi:

1. **O'qituvchi to'qnashuvi**: bir o'qituvchi bir sana va bir parada 2 ta darsda bo'la olmaydi.
2. **Guruh to'qnashuvi**: bir guruhda bir sana va bir parada 2 ta dars bo'la olmaydi.
3. **Xona to'qnashuvi**: bir xonada bir sana va bir parada 2 ta dars o'tilmaydi.

---

## 5. Jadvalni ko'rish va Tashqi tizimlarga ulashish

- **`Schedule → View`**: faqat ko'rish (`read-only`) rejimi — tasodifiy tahrir xavfisiz jadvalni tekshirish uchun.
- **`API keys`**: talaba portali, Telegram bot yoki monitoring ekranlari uchun xavfsiz, faqat o'qish huquqiga ega (`schedule`, `teachers`, `groups` va h.k.) API kalit yaratish mumkin (`GET /api/v1/schedule`).

---

## 6. Tezkor Cheklist (5 qadamda tayyor jadval)

- [ ] 1. `Academic → Groups` da guruhlar yaratilgan
- [ ] 2. `Learning → Classrooms` da xonalar kiritilgan
- [ ] 3. `Learning → Subjects` da fanlar kiritilgan
- [ ] 4. `Users & Roles → Teachers` da o'qituvchilar, ularning fanlari va ish vaqtlari belgilangan
- [ ] 5. `Learning → Schedule → Generate` orqali oylik jadval yaratilib, `Manage` da tekshirilgan
