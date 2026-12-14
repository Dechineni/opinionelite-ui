// FILE: src/lib/project-managers.ts
// Project manager names offered in the Project Manager drop-down.
export const PROJECT_MANAGERS = [
  "Shreyas",
  "Akhilesh",
  "Denzil",
  "Lalit",
  "Sarat",
  "Clemencia",
  "Nabil",
  "Aditya",
  "Sakshi",
  "Prajwal",
  "Rajesh",
  "Sanjay",
] as const;

/** Names for the drop-down; an older saved value not in the list is kept as an extra choice. */
export function managerOptions(current?: string | null): string[] {
  const cur = String(current ?? "").trim();
  const list: string[] = [...PROJECT_MANAGERS];
  if (cur && !list.some((n) => n.toLowerCase() === cur.toLowerCase())) list.push(cur);
  return list;
}
