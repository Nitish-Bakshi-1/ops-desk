import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { classify } from './llm.js';

export class Store {
  constructor(file) { this.file = file; this.items = []; }
  async load() { try { this.items = JSON.parse(await readFile(this.file, 'utf8')); } catch { this.items = []; } return this; }
  async save() { if (this.file) await writeFile(this.file, JSON.stringify(this.items, null, 2)); }
  async ingest({ channel = 'email', from, text, receivedAt = new Date().toISOString() }, opts) {
    if (!from || !text) throw new Error('from and text are required');
    const ai = await classify(text, opts);
    const msg = { id: randomUUID(), channel, from, text, receivedAt, ...ai, resolvedAt: null };
    this.items.push(msg);
    await this.save();
    return msg;
  }
  resolve(id) {
    const m = this.items.find(x => x.id === id);
    if (!m) return null;
    m.resolvedAt = new Date().toISOString();
    return m;
  }
}
