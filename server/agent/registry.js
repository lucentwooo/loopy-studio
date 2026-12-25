// Agent tool registry. Each tool file in server/agent/tools calls registerTool(...).
//
// registerTool({
//   name: 'create_images',                 // snake_case, the name the model sees
//   label: 'Static Ads',          // human label (tool picker / progress list)
//   picker: true,                          // show in the composer Tools menu
//   description: '...',                    // for the model
//   parameters: { type:'object', properties:{...}, required:[...] },
//   ask: (args, ctx) => 'Make 3 images, about $0.24' | null,  // needs a yes from the user before it runs
//   run: async (args, ctx) => result,      // result: string | object; may include { assets:[...], summary }
// })
// ctx: { runId, chatId, brandId, brand, signal, emit(type,data), progress(text) }

const tools = new Map();

export function registerTool(t) {
  if (!t.name || !t.run) throw new Error('tool needs name and run');
  tools.set(t.name, { picker: false, parameters: { type: 'object', properties: {} }, ...t });
}
export const getTool = (name) => tools.get(name);
export const allTools = () => [...tools.values()];

export function toolSchemas(names) {
  return allTools()
    .filter((t) => !names || names.includes(t.name))
    .map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
}

export function pickerTools() {
  return allTools().filter((t) => t.picker).map((t) => ({ name: t.name, label: t.label, group: t.group || 'Research', description: t.pickerDescription || t.description.split('.')[0], options: t.pickerOptions || null }));
}
