// נקודת הכניסה היחידה ב-Vercel. כל /api/* מופנה לכאן (ראו vercel.json), והלוגיקה כולה ב-server/.
import { createApp } from '../server/app.js';
import { createPostgresStore } from '../server/store-postgres.js';

// בלי DATABASE_URL כל בקשה נכשלת בשגיאת שרת. לא עוברים בשקט לזיכרון, כי אז כיתות היו נעלמות.
const handle = createApp({ store: createPostgresStore(process.env.DATABASE_URL) });

export default { fetch: (request) => handle(request) };
