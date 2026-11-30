# מומנטום: לו״ז שבועי והרגלים נגד דחיינות

PWA (React + TypeScript + Vite) שמנהלת לו״ז שבועי בבלוקי זמן ועוקבת אחרי הרגלים. היא בנויה סביב שלוש בעיות:

| הבעיה | מה האפליקציה עושה |
|---|---|
| מתכנן ולא נצמד לתכנון | כל בלוק שהתחיל מקבל סימון: בוצע, חלקי או פוספס. בלוק שפוספס עובר בלחיצה לחלון הפנוי הבא, והמקורי נשאר "פוספס" כדי שהסטטיסטיקה תישאר כנה. יש מכסה של שעות מתוכננות ביום, ואם העמידה בתכנון נמוכה ממנה, מסך הסיכום מציע להוריד אותה. |
| עובד רק מול דדליין | משימה + דדליין + הערכת שעות: שעות העבודה מתפזרות **מהיום** עד דדליין פנימי (הדדליין האמיתי פחות ימי באפר). ימי הבאפר משמשים רק אם אין מקום לפניהם. |
| לא נצמד לאימונים | הרגל עם יעד שבועי (למשל 3), רצף שנספר בשבועות שעמדת בהם ביעד, התראות "בסיכון" ו"לא מפספסים פעמיים", ושיבוץ אוטומטי בשעה המועדפת בימים מפוזרים. |

## הרצה

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # בדיקות למנוע השיבוץ, להרגלים ולסטטיסטיקה (vitest)
npm run build      # build לפרודקשן ב-dist/
```

כדי לנסות בטלפון באותה רשת: `npm run dev -- --host`.
להתקנה כאפליקציה צריך HTTPS, לכן הכי פשוט לפרוס ל-Vercel/Netlify (תיקיית `dist`), לפתוח בטלפון ולבחור "הוסף למסך הבית".

## מבנה

```
src/
  types.ts            מודל הנתונים (Block, Habit, Task, BusyEvent, Settings)
  store.ts            zustand + persist ל-localStorage
  actions.ts          פעולות שמחברות store + מנוע שיבוץ + Google
  lib/
    scheduler.ts      חלונות פנויים, planTask, planHabitWeek, findRescheduleSlot
    habits.ts         סטטוס שבועי, רצפים, "לא מפספסים פעמיים"
    stats.ts          עמידה בתכנון, שעות לפי תחום
    gcal.ts           Google Calendar בצד הלקוח (GIS + REST)
    *.test.ts
  components/         DayTimeline, BlockCard, BlockForm, Toast, ui
  screens/            Today, Week, Tasks, Habits, Review, Settings
public/               manifest, service worker, אייקונים
```

כל הלוגיקה ב-`lib/` היא פונקציות טהורות שמקבלות `now`, ולכן קל לבדוק אותן.

## Google Calendar

החיבור רץ כולו בדפדפן ואין צורך בשרת. אירועים עם שעה מהיומן הראשי נכנסים כזמן תפוס (מוצגים באפור, והשיבוץ עוקף אותם). אפשר גם לייצא את הבלוקים ליומן.

1. ב-[Google Cloud Console](https://console.cloud.google.com/) יוצרים פרויקט ומפעילים את **Google Calendar API**.
2. ב-**OAuth consent screen**: סוג External, מוסיפים את עצמך כ-Test user.
3. ב-**Credentials**: Create credentials, OAuth client ID, סוג **Web application**.
   ב-Authorized JavaScript origins מוסיפים את `http://localhost:5173` ואת כתובת הפריסה.
4. מדביקים את ה-Client ID בהגדרות (⚙) או שמים אותו ב-`.env.local`:
   ```
   VITE_GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   ```

ה-token מחזיק כשעה ונשמר רק בזיכרון, לכן הסנכרון ידני (כפתור ⟳). האירועים האחרונים נשמרים מקומית, כך שהשיבוץ עובד גם בלי חיבור.

## רעיונות להמשך

- **התראות**: Web Push או Notifications API ("הבלוק מתחיל בעוד 5 דק׳", "לא סימנת את הבלוק של 14:00").
- **סנכרון בין מכשירים**: Supabase או Firebase במקום localStorage. ה-store כבר מבודד, אז זה שינוי בקובץ אחד.
- **גרירה** של בלוקים בתצוגה השבועית.
- **לימוד הערכות**: להשוות שעות שהוערכו לשעות שבוצעו בפועל לכל משימה, ולתקן הערכות עתידיות.
- **טקס תכנון שבועי**: ביום ראשון בבוקר המסך הראשון הוא "סיכום שבוע שעבר ← תכנון השבוע".
