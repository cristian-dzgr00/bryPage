import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Quote } from '@bryball/core';
import type { LeadInput } from '../schemas';

export interface Lead extends Omit<LeadInput, 'quote'> {
  id: string;
  createdAt: string;
  quote?: Quote;
}

/** Contrato de persistencia: cámbialo por Postgres, Supabase, etc. sin tocar las rutas. */
export interface LeadsRepository {
  create(data: Omit<Lead, 'id' | 'createdAt'>): Promise<Lead>;
  list(): Promise<Lead[]>;
}

export class InMemoryLeadsRepository implements LeadsRepository {
  private items: Lead[] = [];
  async create(data: Omit<Lead, 'id' | 'createdAt'>): Promise<Lead> {
    const lead = { ...data, id: randomUUID(), createdAt: new Date().toISOString() };
    this.items.push(lead);
    return lead;
  }
  async list(): Promise<Lead[]> {
    return [...this.items];
  }
}

/** Guarda las solicitudes en un archivo JSON con escritura atómica y cola serializada. */
export class JsonFileLeadsRepository implements LeadsRepository {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private readonly file: string) {}

  async list(): Promise<Lead[]> {
    try {
      return JSON.parse(await readFile(this.file, 'utf8')) as Lead[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw err;
    }
  }

  create(data: Omit<Lead, 'id' | 'createdAt'>): Promise<Lead> {
    const task = this.queue.then(async () => {
      const items = await this.list();
      const lead: Lead = { ...data, id: randomUUID(), createdAt: new Date().toISOString() };
      items.push(lead);
      await mkdir(dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      await writeFile(tmp, JSON.stringify(items, null, 2));
      await rename(tmp, this.file);
      return lead;
    });
    this.queue = task.catch(() => undefined);
    return task;
  }
}
