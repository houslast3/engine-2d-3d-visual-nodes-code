// file: engine/ai/ResponseParser.js
// Parser tolerante para respostas JSON vindas de IAs (remove cercas markdown ```json).

export class ResponseParser {
  parse(text) {
    if (typeof text === 'object' && text !== null) return text;
    let raw = String(text || '').trim();
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) raw = fenced[1].trim();
    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      raw = raw.slice(firstBrace, lastBrace + 1);
    }
    const parsed = JSON.parse(raw);
    if (!this.validate(parsed)) {
      throw new Error('JSON inválido: esperado objeto com chave "scene", "graph" ou "code".');
    }
    return parsed;
  }

  validate(json) {
    return Boolean(json && typeof json === 'object' && (json.scene || json.graph || json.code || Array.isArray(json.nodes)));
  }
}

export default ResponseParser;
