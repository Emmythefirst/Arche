/** A style the design builds as CSS text. */
export const inlineStyle = (text: string): Record<string, string> =>
  Object.fromEntries(
    text
      .split(";")
      .filter(Boolean)
      .map((rule) => {
        const [property, ...value] = rule.split(":");
        return [property!.trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), value.join(":").trim()];
      }),
  );
