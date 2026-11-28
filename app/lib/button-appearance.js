const elements = new Set(["svg", "g", "path", "circle", "ellipse", "rect", "line", "polygon", "polyline", "title", "desc"]);
const geometry = new Set(["viewBox", "width", "height", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "x2", "y1", "y2", "points", "stroke-width", "opacity", "fill-opacity", "stroke-opacity"]);
const colors = new Set(["fill", "stroke"]);
const styles = new Set(["fill-rule", "clip-rule", "stroke-linecap", "stroke-linejoin"]);
export const SVG_ICON_LIMIT = 12_000;

export function sanitizeButtonSvg(input) {
  if (typeof input !== "string" || input.length > SVG_ICON_LIMIT) return "";
  const svg = input.trim().replace(/^<\?xml\s[^?]*\?>\s*/i, "");
  if (!svg.startsWith("<svg") || !svg.endsWith("</svg>")) return "";
  const stack = [];
  let cursor = 0;
  for (const match of svg.matchAll(/<(\/?)([a-zA-Z]+)([^<>]*?)(\/?)>/g)) {
    const text = svg.slice(cursor, match.index);
    if (text.trim() && (!["title", "desc"].includes(stack.at(-1)) || /[<&]/.test(text))) return "";
    const [, closing, name, attributes, selfClosing] = match;
    if (!elements.has(name) || (!closing && name === "svg" && cursor !== 0)) return "";
    if (closing) {
      if (attributes.trim() || selfClosing || stack.pop() !== name) return "";
    } else {
      if (!stack.length && name !== "svg") return "";
      const rest = attributes.replace(/\s+([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, key, double, single) => {
        const value = double ?? single;
        const valid = (key === "xmlns" && name === "svg" && value === "http://www.w3.org/2000/svg") ||
          (geometry.has(key) && /^[\d.eE+\-,\sMLHVCSQTAZmlhvcsqtaz]+$/.test(value)) ||
          (colors.has(key) && /^(?:#[\da-f]{3,8}|[a-z]+)$/i.test(value)) ||
          (styles.has(key) && /^[a-z-]+$/.test(value));
        return valid ? "" : "invalid";
      });
      if (rest.trim()) return "";
      if (!selfClosing) stack.push(name);
    }
    cursor = match.index + match[0].length;
  }
  if (stack.length || cursor !== svg.length) return "";
  return /^<svg\b[^>]*\sxmlns\s*=/.test(svg) ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
}

export function sanitizeButtonAppearance(input) {
  const radius = Number(input?.radius);
  const color = typeof input?.color === "string" && /^#[\da-f]{6}$/i.test(input.color) ? input.color : "";
  return {
    color,
    ink: buttonInk(color),
    radius: input?.radius != null && input.radius !== "" && Number.isFinite(radius)
      ? Math.min(48, Math.max(0, Math.round(radius))) : null,
    svg: sanitizeButtonSvg(input?.svg),
    bubbles: input?.bubbles !== false,
  };
}

export function iconImageUrl(svg) {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function buttonInk(color) {
  if (typeof color !== "string" || !/^#[\da-f]{6}$/i.test(color)) return "";
  const [red, green, blue] = color.slice(1).match(/../g).map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (red * .2126 + green * .7152 + blue * .0722) > .179 ? "#172932" : "#fff";
}
