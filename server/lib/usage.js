// Spend ledger + daily budget guard. Costs are estimates unless a provider returns actuals.
import { db, id, now, insert } from './db.js';
import { config } from './env.js';
import { HttpError } from './http.js';

export function record({ provider, model, kind, units, unit, cost_usd = 0, job_id, run_id, brand_id }) {
  insert('usage', { id: id('u_'), provider, model, kind, units, unit, cost_usd, job_id, run_id, brand_id, created_at: now() });
}

export function spentToday() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return db.prepare('SELECT COALESCE(SUM(cost_usd),0) s FROM usage WHERE created_at >= ?').get(start.toISOString()).s;
}

/** Estimated cost of jobs accepted but not finished yet (they are recorded in usage only when they succeed). */
export function pendingToday() {
  return db.prepare("SELECT COALESCE(SUM(est_cost_usd),0) s FROM jobs WHERE status IN ('queued','running')").get().s;
}

export function assertBudget(estimate) {
  const cap = config.dailyBudgetUsd();
  const spent = spentToday() + pendingToday();
  if (spent + estimate > cap) throw new HttpError(402, `Daily budget reached: $${spent.toFixed(2)} of $${cap.toFixed(2)} spent or in progress today (this job needs about $${estimate.toFixed(2)}). Raise LB_DAILY_BUDGET_USD in Settings to continue.`);
}

export function summary(days = 30) {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const byDay = db.prepare("SELECT substr(created_at,1,10) day, provider, kind, SUM(cost_usd) cost, COUNT(*) n FROM usage WHERE created_at>=? GROUP BY day, provider, kind ORDER BY day").all(since);
  const total = db.prepare('SELECT COALESCE(SUM(cost_usd),0) s FROM usage WHERE created_at>=?').get(since).s;
  return { byDay, total, today: spentToday(), dailyBudget: config.dailyBudgetUsd() };
}
