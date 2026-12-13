import type { Prompt } from './App'

export function groupPrompts(prompts: Prompt[]) {
  const groups = new Map<string, Prompt[]>()
  for (const prompt of prompts) {
    const title = prompt.category || 'Other prompts'
    const entries = groups.get(title) ?? []
    entries.push(prompt)
    groups.set(title, entries)
  }

  return Array.from(groups, ([title, entries]) => ({
    title,
    prompts: entries.sort((a, b) => a.name.localeCompare(b.name)),
  })).sort((a, b) => a.title.localeCompare(b.title))
}
