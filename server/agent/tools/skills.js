// Skill tools: let the agent discover and follow the brand's skills (playbooks) and docs.
import { registerTool } from '../registry.js';
import { listSkills, loadSkill, readSkillFile, listBrandDocs, readBrandDoc } from '../../lib/skills.js';

registerTool({
  name: 'list_skills',
  label: 'Checked skills',
  group: 'Skills',
  description: 'List the skills (step-by-step guides with reference files and examples) available for this brand, plus the brand docs (hard rules and any notes on the brand, its customers and its proof). Call this when unsure which skill fits a request.',
  parameters: { type: 'object', properties: {} },
  async run(_args, ctx) {
    const skills = listSkills(ctx.brandId);
    const docs = listBrandDocs(ctx.brandId);
    return {
      summary: `${skills.length} skills, ${docs.length} brand docs`,
      content: (skills.length ? '## Skills\n' + skills.map((s) => `- ${s.name} (${s.source}): ${s.description.replace(/\s+/g, ' ').slice(0, 400)}`).join('\n') : 'No skills linked.')
        + (docs.length ? '\n\n## Brand docs (read with read_brand_doc)\n' + docs.map((d) => `- ${d.path}`).join('\n') : ''),
    };
  },
});

registerTool({
  name: 'use_skill',
  label: 'Skill',
  picker: true,
  group: 'Skills',
  pickerDescription: 'Follow one of your brand skills step by step',
  description: 'Load a skill\'s full instructions (SKILL.md) so you can follow it exactly. Always call this before doing work a skill covers (for example video scripts, storyboards, static ad briefs or headlines). After loading, follow its steps, open the reference files it names with read_skill_file, and obey the brand docs it points to (they win over the skill).',
  parameters: {
    type: 'object',
    properties: { name: { type: 'string', description: 'Skill name from the catalog, e.g. "drama-script".' } },
    required: ['name'],
  },
  async run({ name }, ctx) {
    const s = loadSkill(ctx.brandId, name);
    if (!s) {
      const names = listSkills(ctx.brandId).map((x) => x.name).join(', ');
      throw new Error(`No skill named "${name}". Available: ${names || 'none'}`);
    }
    return {
      summary: s.name,
      content: `# Skill: ${s.name} (${s.source})\n\n${s.text}\n\n---\nFiles in this skill (open with read_skill_file): ${s.files.join(', ') || 'none'}`,
    };
  },
});

registerTool({
  name: 'read_skill_file',
  label: 'Read skill file',
  group: 'Skills',
  description: 'Read a reference, example or script file inside a skill folder (e.g. "references/hooks.md", "examples/scripts.md").',
  parameters: {
    type: 'object',
    properties: { skill: { type: 'string' }, path: { type: 'string', description: 'Path relative to the skill folder.' } },
    required: ['skill', 'path'],
  },
  async run({ skill, path }, ctx) {
    return { summary: `${skill}/${path}`, content: readSkillFile(ctx.brandId, skill, path) };
  },
});

registerTool({
  name: 'read_brand_doc',
  label: 'Read brand doc',
  group: 'Skills',
  description: 'Read a text file in the brand workspace folder: CLAUDE.md (the brand\'s hard rules), the markdown docs in context/ and proof/ (brand notes, customer words, evidence), or any other text file such as past briefs and scripts. Use list_skills to see the docs. Pass a folder path to list its files.',
  parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
  async run({ path }, ctx) {
    return { summary: path, content: readBrandDoc(ctx.brandId, path) };
  },
});
