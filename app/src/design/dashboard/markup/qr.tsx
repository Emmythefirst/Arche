// A QR code drawn as one SVG path, so a phone wallet can scan the account's address.
import qrcode from "qrcode-generator";

export function Qr({ text, label, size: pixels = 148 }: { text: string; label: string; size?: number }) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  const margin = 4; // the quiet zone scanners need around the code
  let path = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (code.isDark(row, col)) path += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  const total = size + margin * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${total} ${total}`}
      width={pixels}
      height={pixels}
      shapeRendering="crispEdges"
      style={{ flex: "none", borderRadius: "10px", border: "1px solid var(--line)" }}
    >
      <rect width={total} height={total} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
