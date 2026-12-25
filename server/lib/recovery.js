// Work left half-done by the last shutdown. Runs once, after this process owns the port (server/index.js),
// so a second copy started by mistake never marks the first copy's live work as failed.
import { db, now } from './db.js';
import { recoverPages } from './pages-generator.js';

const safely = (label, fn) => { try { fn(); } catch (e) { console.error(`[recover] ${label}: ${e.message}`); } };

export function recoverAfterRestart() {
  safely('runs', () => db.prepare("UPDATE runs SET status='failed', error='Interrupted by a server restart', finished_at=? WHERE status IN ('queued','running')").run(now()));
  safely('products', () => db.prepare("UPDATE products SET status='failed', error='The import stopped when Loopy Studio restarted. Refresh to try again.', updated_at=? WHERE status='importing'").run(now()));
  safely('pages', () => recoverPages());
  // A publish interrupted by a restart cannot resume; surface it so the user can check Ads Manager and retry.
  safely('launches', () => db.prepare(`UPDATE launches SET status='failed', result=json_object('error','Interrupted by a server restart. Check Ads Manager before retrying.') WHERE status='publishing'`).run());
  // Director renders pick up where they left off (their provider jobs keep polling); assembly cannot.
  import('./video-director.js').then((m) => m.resumeRenders()).catch((e) => console.error(`[recover] director: ${e.message}`));
}
