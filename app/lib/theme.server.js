/**
 * Detect whether our app embed is switched on in the live (MAIN) theme by
 * reading config/settings_data.json. Needs the read_themes scope.
 *
 * Returns true / false, or null when it can't be determined (so the UI never
 * shows a false warning).
 */
export const EMBED_HANDLE = "whatsapp-button";

const QUERY = `#graphql
  query MainThemeSettings {
    themes(first: 1, roles: [MAIN]) {
      nodes {
        files(filenames: ["config/settings_data.json"], first: 1) {
          nodes {
            body {
              ... on OnlineStoreThemeFileBodyText { content }
              ... on OnlineStoreThemeFileBodyUrl { url }
            }
          }
        }
      }
    }
  }`;

/** settings_data.json may start with a /* ... *\/ comment block. */
function parseThemeJson(text) {
  const cleaned = text.replace(/^\s*\/\*[\s\S]*?\*\//, "");
  return JSON.parse(cleaned);
}

export async function isEmbedEnabled(admin) {
  try {
    const res = await admin.graphql(QUERY);
    const { data } = await res.json();
    const body = data?.themes?.nodes?.[0]?.files?.nodes?.[0]?.body;
    if (!body) return null;
    const text = body.content ?? (body.url ? await (await fetch(body.url)).text() : null);
    if (!text) return null;

    const blocks = parseThemeJson(text)?.current?.blocks ?? {};
    // App embeds look like shopify://apps/<app>/blocks/<handle>/<uuid>
    return Object.values(blocks).some(
      (b) =>
        typeof b?.type === "string" &&
        b.type.includes(`/blocks/${EMBED_HANDLE}/`) &&
        b.disabled !== true,
    );
  } catch {
    return null;
  }
}
