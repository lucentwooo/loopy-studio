// Ops tools for the chat agent: schedule a recurring task, and draft a Meta launch from creatives.
import { registerTool } from '../registry.js';
import { createSchedule } from '../../lib/scheduler.js';
import { createLaunchDraft } from '../../routes/launch.js';

const DAYS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

function parseTime(t = '09:00') {
  const m = String(t).trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) throw new Error(`Could not read the time "${t}". Use HH:MM (24h) or 9am.`);
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) throw new Error(`Invalid time "${t}"`);
  return { hour: h, minute: min };
}

registerTool({
  name: 'schedule_task',
  label: 'Schedule a task',
  description: 'Create a recurring scheduled task that runs a prompt in a chat automatically (e.g. "every Wednesday at 9am draft five fresh angles"). Use when the user asks to do something regularly, every day/week/month, or to schedule this. Confirm the plan in your reply with the schedule name and when it runs.',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Short schedule name, e.g. "Weekly Angles"' },
      task: { type: 'string', description: 'The full prompt each run should do, written as an instruction to Loopy' },
      frequency: { type: 'string', enum: ['hourly', 'daily', 'weekdays', 'weekly', 'monthly', 'custom'] },
      time: { type: 'string', description: 'Time of day, e.g. "09:00" or "9am" (ignored for hourly)' },
      weekday: { type: 'string', enum: Object.keys(DAYS), description: 'For weekly' },
      monthday: { type: 'number', description: 'Day of month 1-31, for monthly' },
      cron: { type: 'string', description: '5-field cron, only for custom' },
      timezone: { type: 'string', description: 'IANA time zone, e.g. America/New_York. Defaults to the server time zone.' },
      where: { type: 'string', enum: ['new_chat', 'this_chat'], description: 'new_chat: each run starts a new chat (default). this_chat: every run posts in this chat.' },
    },
    required: ['name', 'task', 'frequency'],
  },
  ask(args, ctx) {
    if (ctx.unattended) throw new Error('Scheduled runs cannot create schedules');
    const when = args.frequency === 'custom' ? `on the schedule ${args.cron}` : { hourly: 'every hour', daily: 'every day', weekdays: 'every weekday', weekly: `every ${args.weekday || 'monday'}`, monthly: 'every month' }[args.frequency] || args.frequency;
    return `Run this ${when}, without asking again? It can spend up to your daily budget. "${String(args.task || '').trim()}"`;
  },
  async run(args, ctx) {
    const { hour, minute } = parseTime(args.time || '09:00');
    const frequency = { freq: args.frequency, hour, minute, weekday: DAYS[String(args.weekday || 'monday').toLowerCase()] ?? 1, monthday: Math.min(31, Math.max(1, Number(args.monthday) || 1)), cron: args.cron };
    const s = createSchedule(ctx.brandId, {
      name: args.name, task: args.task, frequency,
      timezone: args.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      where: args.where === 'this_chat' ? 'one_chat' : 'new_chat',
      chat_id: args.where === 'this_chat' ? ctx.chatId : null,
    });
    const next = s.next_run_at ? new Date(s.next_run_at).toLocaleString('en-US', { timeZone: s.timezone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'not scheduled';
    return {
      summary: `Scheduled “${s.title}”: ${s.when}`,
      content: `Created schedule ${s.id} “${s.title}”. ${s.when} (${s.timezone}). Next run: ${next}. Results go to ${s.where === 'one_chat' ? 'this chat' : 'a new chat each time'}. The user can edit, pause or run it now at /schedule.`,
    };
  },
});

registerTool({
  name: 'launch_ads_draft',
  label: 'Prepare a launch',
  description: 'Create a Meta launch draft (campaign, ad sets, ads with copy) from generated image or video asset ids, ready to review at /launch. Ads are always created paused. Use when the user wants to launch, upload or export ads they made.',
  parameters: {
    type: 'object',
    properties: {
      asset_ids: { type: 'array', items: { type: 'string' }, description: 'Image or video asset ids to launch' },
      name: { type: 'string', description: 'Campaign name' },
      objective: { type: 'string', enum: ['OUTCOME_SALES', 'OUTCOME_TRAFFIC', 'OUTCOME_ENGAGEMENT', 'OUTCOME_AWARENESS'] },
      daily_budget: { type: 'number', description: 'Daily budget in USD (default 50)' },
    },
    required: ['asset_ids'],
  },
  async run(args, ctx) {
    const l = createLaunchDraft(ctx.brandId, { asset_ids: args.asset_ids || [], name: args.name, objective: args.objective || 'OUTCOME_SALES', daily_budget: args.daily_budget || 50 });
    const n = l.spec.ads.length;
    if (!n) return { summary: 'No launchable creatives', content: 'None of those asset ids are images or videos in this workspace, so no draft was made.' };
    const missing = l.spec.ads.filter((a) => !a.url).length;
    return {
      summary: `Launch draft “${l.name}” with ${n} ad${n === 1 ? '' : 's'}`,
      content: `Created launch draft ${l.id} “${l.name}” with ${n} ads (all paused). Review it at [/launch?launch=${l.id}](/launch?launch=${l.id}), then Export ZIP + CSV or Launch to Meta.${missing ? ` ${missing} ad(s) still need a website URL.` : ''}`,
    };
  },
});
