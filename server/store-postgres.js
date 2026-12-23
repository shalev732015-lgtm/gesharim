// אחסון ב-Neon Postgres דרך HTTP. כל שאילתה עם פרמטרים, אף פעם לא חיבור מחרוזות.
// הממשק זהה ל-store-memory.js, ו-tests/server-store.test.mjs בודק את שניהם.
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { KEEP_DAYS, homeOf, studentOf } from './store-shared.js';

const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const SCHEMA_LOCK = 732_015; // מספר שרירותי ל-advisory lock
const TIMEOUT_MS = 7000;
const UNIQUE_VIOLATION = '23505';

const CLASS_FIELDS = 'id, name, code, open, created_at';
const STUDENT_FIELDS = 'id, nickname, joined_at, last_seen, skills, stats';

const iso = (value) => new Date(value).toISOString();
const classOf = (row) => row && { id: row.id, name: row.name, code: row.code, open: row.open, createdAt: iso(row.created_at) };
const studentRow = (row) => studentOf({ ...row, joinedAt: iso(row.joined_at), lastSeen: iso(row.last_seen) });
const assignmentOf = ({ id, kind, target, title, due }) => ({ id, kind, target, title, due });

const violates = (error, constraint) => error?.code === UNIQUE_VIOLATION && error.constraint === constraint;

export function createPostgresStore(url, { now = () => new Date() } = {}) {
  let connection;
  let ready;

  const sql = () => (connection ??= neon(url));
  const options = () => ({ fetchOptions: { signal: AbortSignal.timeout(TIMEOUT_MS) } });
  const transaction = (queries) =>
    sql().transaction(queries.map(([text, params = []]) => sql().query(text, params)), options());

  // פעם אחת לכל מופע. המנעול מונע התנגשות בין שני מופעים שעולים יחד על מסד ריק.
  function prepare() {
    ready ??= transaction([
      ['SELECT pg_advisory_xact_lock($1)', [SCHEMA_LOCK]],
      ...SCHEMA.replace(/^--.*$/gm, '').split(/;\s*$/m).filter((part) => part.trim()).map((part) => [part]),
    ]).catch((error) => {
      ready = undefined;
      throw error;
    });
    return ready;
  }

  async function query(text, params) {
    await prepare();
    return sql().query(text, params, options());
  }

  async function all(queries) {
    await prepare();
    return transaction(queries);
  }

  const time = () => now().toISOString();
  const daysAgo = (days) => new Date(now().getTime() - days * 86_400_000).toISOString();

  return {
    async ping() {
      await query('SELECT 1', []);
    },

    // ---- כיתות ----

    async createClass({ id, name, code, keyHash }) {
      try {
        const [row] = await query(
          `INSERT INTO classes (id, name, code, key_hash, created_at, last_active)
           VALUES ($1, $2, $3, $4, $5, $5) RETURNING ${CLASS_FIELDS}`,
          [id, name, code, keyHash, time()],
        );
        return classOf(row);
      } catch (error) {
        if (violates(error, 'classes_code_unique')) return 'code_taken';
        throw error;
      }
    },

    // last_active מתעדכן לכל היותר פעם ביום, כדי לא לכתוב למסד בכל קריאה.
    async classByTeacher(keyHash) {
      const [, [row]] = await all([
        ['UPDATE classes SET last_active = $2 WHERE key_hash = $1 AND last_active < $3', [keyHash, time(), daysAgo(1)]],
        [`SELECT ${CLASS_FIELDS} FROM classes WHERE key_hash = $1`, [keyHash]],
      ]);
      return classOf(row) ?? null;
    },

    async classByCode(code) {
      const [row] = await query('SELECT name, open FROM classes WHERE code = $1', [code]);
      return row ?? null;
    },

    async classDetails(classId) {
      const [students, assignments, results] = await all([
        [`SELECT ${STUDENT_FIELDS} FROM students WHERE class_id = $1 ORDER BY joined_at, id`, [classId]],
        ['SELECT * FROM assignments WHERE class_id = $1 ORDER BY created_at, id', [classId]],
        ['SELECT student_id, assignment_id, correct, total, at FROM results WHERE class_id = $1 ORDER BY at, student_id', [classId]],
      ]);
      const byAssignment = Map.groupBy(results, (row) => row.assignment_id);
      return {
        students: students.map(studentRow),
        assignments: assignments.map((row) => ({
          ...assignmentOf(row),
          createdAt: iso(row.created_at),
          results: (byAssignment.get(row.id) ?? []).map(({ student_id: studentId, correct, total, at }) =>
            ({ studentId, correct, total, at: iso(at) })),
        })),
      };
    },

    async updateClass(classId, { name = null, open = null, code = null }) {
      try {
        const [row] = await query(
          `UPDATE classes SET name = COALESCE($2::text, name), open = COALESCE($3::boolean, open), code = COALESCE($4::text, code)
           WHERE id = $1 RETURNING ${CLASS_FIELDS}`,
          [classId, name, open, code],
        );
        return classOf(row) ?? null;
      } catch (error) {
        if (violates(error, 'classes_code_unique')) return 'code_taken';
        throw error;
      }
    },

    async deleteClass(classId) {
      await query('DELETE FROM classes WHERE id = $1', [classId]);
    },

    // ---- תלמידים ----

    // נעילת שורת הכיתה גורמת לספירה להיות מדויקת גם כשכיתה שלמה מצטרפת יחד.
    async join({ code, id, nickname, nicknameKey, keyHash }, limit) {
      try {
        const [[found], [added]] = await all([
          ['SELECT name, open FROM classes WHERE code = $1 FOR UPDATE', [code]],
          [`INSERT INTO students (id, class_id, nickname, nickname_key, key_hash, joined_at, last_seen)
            SELECT $2::uuid, c.id, $3::text, $4::text, $5::text, $6::timestamptz, $6::timestamptz FROM classes c
            WHERE c.code = $1 AND c.open AND (SELECT count(*) FROM students s WHERE s.class_id = c.id) < $7::int
            RETURNING id`, [code, id, nickname, nicknameKey, keyHash, time(), limit]],
        ]);
        if (!found) return { status: 'not_found' };
        if (!found.open) return { status: 'closed' };
        return added ? { status: 'joined', className: found.name } : { status: 'full' };
      } catch (error) {
        if (violates(error, 'students_nickname_unique')) return { status: 'taken' };
        throw error;
      }
    },

    async studentByKey(keyHash) {
      const [, [row]] = await all([
        [`UPDATE classes SET last_active = $2
          WHERE id = (SELECT class_id FROM students WHERE key_hash = $1) AND last_active < $3`, [keyHash, time(), daysAgo(1)]],
        [`SELECT s.id, s.class_id, s.nickname, c.name AS class_name
          FROM students s JOIN classes c ON c.id = s.class_id WHERE s.key_hash = $1`, [keyHash]],
      ]);
      return row ? { id: row.id, classId: row.class_id, nickname: row.nickname, className: row.class_name } : null;
    },

    async studentHome({ id, classId }) {
      const [[row], assignments] = await all([
        ['UPDATE students SET last_seen = $2 WHERE id = $1 RETURNING skills, stats, save', [id, time()]],
        [`SELECT a.*, r.student_id IS NOT NULL AS done FROM assignments a
          LEFT JOIN results r ON r.class_id = a.class_id AND r.assignment_id = a.id AND r.student_id = $2
          WHERE a.class_id = $1 ORDER BY a.created_at, a.id`, [classId, id]],
      ]);
      return homeOf(row, assignments.map((item) => ({ ...assignmentOf(item), done: item.done })));
    },

    async renameStudent(classId, id, { nickname, nicknameKey }) {
      try {
        const [row] = await query(
          `UPDATE students SET nickname = $3, nickname_key = $4 WHERE class_id = $1 AND id = $2 RETURNING ${STUDENT_FIELDS}`,
          [classId, id, nickname, nicknameKey],
        );
        return row ? studentRow(row) : null;
      } catch (error) {
        if (violates(error, 'students_nickname_unique')) return 'taken';
        throw error;
      }
    },

    async removeStudent(classId, id) {
      return (await query('DELETE FROM students WHERE class_id = $1 AND id = $2 RETURNING id', [classId, id])).length > 0;
    },

    async saveState(id, { skills, stats, save }) {
      await query(
        'UPDATE students SET skills = $2::jsonb, stats = $3::jsonb, save = $4, last_seen = $5 WHERE id = $1',
        [id, JSON.stringify(skills), JSON.stringify(stats), save, time()],
      );
    },

    // ---- משימות ותוצאות ----

    async addAssignment(classId, { id, kind, target, title, due }, limit) {
      const [, [row]] = await all([
        ['SELECT id FROM classes WHERE id = $1 FOR UPDATE', [classId]],
        [`INSERT INTO assignments (id, class_id, kind, target, title, due, created_at)
          SELECT $2::uuid, c.id, $3::text, $4::text, $5::text, $6::text, $7::timestamptz FROM classes c
          WHERE c.id = $1 AND (SELECT count(*) FROM assignments a WHERE a.class_id = c.id) < $8::int
          RETURNING *`, [classId, id, kind, target, title, due, time(), limit]],
      ]);
      return row ? { ...assignmentOf(row), createdAt: iso(row.created_at), results: [] } : null;
    },

    async removeAssignment(classId, id) {
      return (await query('DELETE FROM assignments WHERE class_id = $1 AND id = $2 RETURNING id', [classId, id])).length > 0;
    },

    // תוצאה חדשה מחליפה את הקודמת. משימה מכיתה אחרת לא נמצאת, ולכן מוחזר false.
    async addResult({ id, classId }, { assignmentId, correct, total }) {
      const rows = await query(
        `INSERT INTO results (class_id, student_id, assignment_id, correct, total, at)
         SELECT a.class_id, $2::uuid, a.id, $4::int, $5::int, $6::timestamptz FROM assignments a WHERE a.class_id = $1 AND a.id = $3
         ON CONFLICT (class_id, student_id, assignment_id)
         DO UPDATE SET correct = EXCLUDED.correct, total = EXCLUDED.total, at = EXCLUDED.at RETURNING at`,
        [classId, id, assignmentId, correct, total, time()],
      );
      return rows.length > 0;
    },

    // ---- הגבלת קצב וניקוי ----

    // הסדר הקבוע מונע deadlock בין שתי בקשות שמעדכנות את אותם מונים.
    async hit(buckets) {
      const at = now().getTime();
      const rows = await query(
        `INSERT INTO rate_limits AS r (bucket, count, expires_at)
         SELECT * FROM unnest($1::text[], $2::int[], $3::timestamptz[]) AS t (bucket, count, expires_at) ORDER BY bucket
         ON CONFLICT (bucket) DO UPDATE SET
           count = CASE WHEN r.expires_at <= $4::timestamptz THEN EXCLUDED.count ELSE r.count + EXCLUDED.count END,
           expires_at = CASE WHEN r.expires_at <= $4::timestamptz THEN EXCLUDED.expires_at ELSE r.expires_at END
         RETURNING bucket, count`,
        [
          buckets.map((item) => item.bucket),
          buckets.map((item) => item.by),
          buckets.map((item) => new Date(at + item.seconds * 1000).toISOString()),
          time(),
        ],
      );
      return new Map(rows.map((row) => [row.bucket, row.count]));
    },

    async daySalt(day, candidate) {
      const [added, [row]] = await all([
        ['INSERT INTO rate_salts (day, salt) VALUES ($1, $2) ON CONFLICT (day) DO NOTHING RETURNING day', [day, candidate]],
        ['SELECT salt FROM rate_salts WHERE day = $1', [day]],
      ]);
      return { salt: row.salt, fresh: added.length > 0 };
    },

    async cleanup(day) {
      await all([
        ['DELETE FROM classes WHERE last_active < $1', [daysAgo(KEEP_DAYS)]],
        ['DELETE FROM rate_limits WHERE expires_at < $1', [time()]],
        ['DELETE FROM rate_salts WHERE day < $1', [day]],
      ]);
    },
  };
}
