import { Interface } from 'readline/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { log } from '../logger';
import { SimpleResponse } from '../model';
import { client } from '../openrouter';

export async function askForInput(terminal: Interface): Promise<string> {
  return terminal.question('\nYou> ');
}

export function displayAnswer(response: SimpleResponse): void {
  log.success('Chatbot', response.answer);
}


