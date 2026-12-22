// file: engine/math/Color.js
// Manipulação de cores RGB/HSL/Hex (itens 70–74).

export class Color {
  constructor(r = 1, g = 1, b = 1, a = 1) {
    this.r = r; this.g = g; this.b = b; this.a = a;
  }

  clone() { return new Color(this.r, this.g, this.b, this.a); }
  toArray() { return [this.r, this.g, this.b]; }
  toRGBA() { return [this.r, this.g, this.b, this.a]; }

  toHex() {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
    return `#${c(this.r)}${c(this.g)}${c(this.b)}`;
  }

  static rgb(r, g, b, a = 1) {
    const scale = (r > 1 || g > 1 || b > 1) ? 1 / 255 : 1;
    return new Color(r * scale, g * scale, b * scale, a);
  }

  static hsl(h, s, l, a = 1) {
    const hue = ((h % 360) + 360) % 360 / 360;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return new Color(f(hue + 1 / 3), f(hue), f(hue - 1 / 3), a);
  }

  static hex(str) {
    if (str instanceof Color) return str.clone();
    if (Array.isArray(str)) return new Color(str[0] ?? 1, str[1] ?? 1, str[2] ?? 1, str[3] ?? 1);
    const clean = String(str || '#ffffff').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean;
    const num = parseInt(full.slice(0, 6), 16) || 0;
    const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
    return new Color(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255, a);
  }

  static lerp(a, b, t) {
    return new Color(
      a.r + (b.r - a.r) * t,
      a.g + (b.g - a.g) * t,
      a.b + (b.b - a.b) * t,
      a.a + (b.a - a.a) * t
    );
  }

  static mix(a, b, ratio = 0.5) {
    return Color.lerp(a, b, ratio);
  }
}

export default Color;
