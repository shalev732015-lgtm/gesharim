-- הסכמה של גשרים. רצה פעם אחת בכל עלייה של הפונקציה ולא משנה טבלה קיימת.
-- כל משפט מסתיים בנקודה-פסיק בסוף שורה, כי store-postgres.js מפצל לפיו.
-- אין כאן דוא״ל, שם מלא או כתובת IP, ומפתחות נשמרים כ-SHA-256 בלבד.

CREATE TABLE IF NOT EXISTS classes (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  code text NOT NULL CONSTRAINT classes_code_unique UNIQUE,
  open boolean NOT NULL DEFAULT true,
  key_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL,
  last_active timestamptz NOT NULL
);

-- save הוא טקסט אטום של התלמיד, ולכן לא jsonb.
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY,
  class_id uuid NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  nickname text NOT NULL,
  nickname_key text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  joined_at timestamptz NOT NULL,
  last_seen timestamptz NOT NULL,
  skills jsonb,
  stats jsonb,
  save text,
  CONSTRAINT students_nickname_unique UNIQUE (class_id, nickname_key),
  UNIQUE (class_id, id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id uuid PRIMARY KEY,
  class_id uuid NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  kind text NOT NULL,
  target text NOT NULL,
  title text NOT NULL,
  due text,
  created_at timestamptz NOT NULL,
  UNIQUE (class_id, id)
);

-- המפתחות הזרים המשולבים מבטיחים שהתלמיד והמשימה באותה כיתה, גם אם יהיה באג בקוד.
CREATE TABLE IF NOT EXISTS results (
  class_id uuid NOT NULL,
  student_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  correct integer NOT NULL,
  total integer NOT NULL,
  at timestamptz NOT NULL,
  PRIMARY KEY (class_id, student_id, assignment_id),
  FOREIGN KEY (class_id, student_id) REFERENCES students (class_id, id) ON DELETE CASCADE,
  FOREIGN KEY (class_id, assignment_id) REFERENCES assignments (class_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text PRIMARY KEY,
  count integer NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_salts (
  day date PRIMARY KEY,
  salt text NOT NULL
);
