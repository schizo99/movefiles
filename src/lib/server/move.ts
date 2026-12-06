import { createReadStream, createWriteStream } from 'node:fs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export interface MoveStatus {
	state: 'running' | 'completed' | 'failed';
	moved: number;
	total: number;
	error?: string;
}

interface MoveEntry {
	source: string;
	destination: string;
}

let status: MoveStatus | null = null;

export function getMoveStatus(): MoveStatus | null {
	return status ? { ...status } : null;
}

async function getEntrySize(source: string): Promise<number> {
	const stats = await fs.lstat(source);
	if (stats.isFile()) return stats.size;
	if (!stats.isDirectory()) throw new Error(`Unsupported entry type: ${source}`);

	let total = 0;
	for (const entry of await fs.readdir(source)) {
		total += await getEntrySize(path.join(source, entry));
	}
	return total;
}

async function copyEntry(
	source: string,
	destination: string,
	onChunkCopied: (bytes: number) => void
): Promise<void> {
	const stats = await fs.lstat(source);
	if (stats.isDirectory()) {
		await fs.mkdir(destination, { recursive: true });
		for (const entry of await fs.readdir(source)) {
			await copyEntry(path.join(source, entry), path.join(destination, entry), onChunkCopied);
		}
		return;
	}
	if (!stats.isFile()) throw new Error(`Unsupported entry type: ${source}`);

	const progress = new Transform({
		transform(chunk: Buffer, _encoding, callback) {
			onChunkCopied(chunk.length);
			callback(null, chunk);
		}
	});
	await pipeline(createReadStream(source), progress, createWriteStream(destination));
}

async function runMove(entries: MoveEntry[], job: MoveStatus): Promise<void> {
	try {
		let totalBytes = 0;
		for (const entry of entries) totalBytes += await getEntrySize(entry.source);
		console.log(`[moveFiles] start total=${entries.length} files bytes=${totalBytes}`);

		let movedBytes = 0;
		let nextProgressLogAt = 75 * 1024 * 1024;
		for (const entry of entries) {
			await fs.mkdir(path.dirname(entry.destination), { recursive: true });
			await copyEntry(entry.source, entry.destination, (bytes) => {
				movedBytes += bytes;
				if (movedBytes >= nextProgressLogAt) {
					console.log(`[moveFiles] progress ${movedBytes}/${totalBytes} bytes`);
					nextProgressLogAt += 75 * 1024 * 1024;
				}
			});
			await fs.rm(entry.source, { recursive: true });
			job.moved += 1;
			console.log(`[moveFiles] file_done ${job.moved}/${job.total} file=${entry.source}`);
		}
		job.state = 'completed';
		console.log(`[moveFiles] done moved=${job.moved} bytes=${movedBytes}`);
	} catch (error) {
		console.error('[moveFiles] Background move failed:', error);
		job.error = error instanceof Error ? error.message : String(error);
		job.state = 'failed';
	}
}

export function startMove(entries: MoveEntry[]): MoveStatus {
	if (status?.state === 'running') throw new Error('A move is already in progress.');
	if (entries.length === 0) throw new Error('Select at least one source item.');

	const job: MoveStatus = { state: 'running', moved: 0, total: entries.length };
	status = job;
	void runMove(entries, job);
	return { ...job };
}
