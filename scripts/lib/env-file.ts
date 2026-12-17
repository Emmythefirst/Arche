/**
 * Sets `KEY=value` lines in the text of a .env file, leaving every other line
 * (comments, unrelated keys) as it was.
 */
export function upsertEnv(text: string, updates: Record<string, string>): string {
  const lines = text === "" ? [] : text.replace(/\n$/, "").split("\n");

  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    const index = lines.findIndex((existing) => existing.startsWith(`${key}=`));
    if (index === -1) lines.push(line);
    else lines[index] = line;
  }

  return lines.join("\n") + "\n";
}
