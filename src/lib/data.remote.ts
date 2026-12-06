import { command, query } from '$app/server';
import { env } from '$env/dynamic/public';
import * as v from 'valibot';
import fs from 'fs';
import path from 'path';
import { getMoveStatus, startMove } from '$lib/server/move';

// env vars are validated in hooks.server.ts before the app starts
function getSourceDir(): string {
	return path.join(env.PUBLIC_SHARE as string, env.PUBLIC_SOURCE_DIR_PREFIX ?? 'rdtclient');
}

function getDestDir(): string {
	return path.join(env.PUBLIC_SHARE as string, env.PUBLIC_DEST_DIR_PREFIX ?? 'tvshows');
}

function resolveWithinBase(base: string, target: string): string {
	const resolvedBase = path.resolve(base);
	const resolvedTarget = path.resolve(base, target);
	if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
		throw new Error(`Path escapes base directory: ${target}`);
	}
	return resolvedTarget;
}

export interface FileEntry {
	name: string;
	isFile: boolean;
	isDirectory: boolean;
}

function listFilesInDirectory(dirPath: string): FileEntry[] {
	try {
		const items = fs.readdirSync(dirPath);
		return items.map((item) => {
			const fullPath = path.join(dirPath, item);
			const stats = fs.statSync(fullPath);
			return { name: item, isFile: stats.isFile(), isDirectory: stats.isDirectory() };
		});
	} catch (error) {
		console.error(
			`Error reading directory: ${error instanceof Error ? error.message : String(error)}`
		);
		return [];
	}
}

export const listDir = query(
	v.object({ dirpath: v.string(), nonce: v.optional(v.number()) }),
	({ dirpath }: { dirpath: string; nonce?: number }): FileEntry[] => {
		const fullPath = path.join(getSourceDir(), dirpath);
		console.log(`[listDir] scanning: ${fullPath}`);
		const files = listFilesInDirectory(fullPath);
		console.log(`[listDir] Listed directory: ${dirpath}, found ${files.length} items`);
		return files;
	}
);

export const listFiles = query(v.optional(v.number()), (_nonce?: number): FileEntry[] => {
	return listFilesInDirectory(getSourceDir()).sort((a, b) => {
		if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
		return a.name.localeCompare(b.name);
	});
});

export const destDirectories = query((): { name: string }[] => {
	return (env.PUBLIC_DEST_DIRS ?? '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean)
		.map((name) => ({ name }));
});

export const moveStatus = query(v.optional(v.number()), () => getMoveStatus());

export const moveFiles = command(
	v.object({ files: v.array(v.string()), dest: v.string(), dirpath: v.optional(v.string()) }),
	({ files, dest, dirpath }: { files: string[]; dest: string; dirpath?: string }) => {
		const srcBase = resolveWithinBase(getSourceDir(), dirpath ?? '');
		const destinations = (env.PUBLIC_DEST_DIRS ?? '').split(',').map((name) => name.trim());
		if (!dest || !destinations.includes(dest)) {
			throw new Error('Invalid destination.');
		}
		if (
			new Set(files).size !== files.length ||
			files.some((file) => !file || file === '.' || file === '..' || path.basename(file) !== file)
		) {
			throw new Error('Invalid source items.');
		}
		const destBase = resolveWithinBase(getDestDir(), dest);
		return startMove(
			files.map((file) => {
				const source = resolveWithinBase(srcBase, file);
				const destination = resolveWithinBase(destBase, file);
				if (
					source === destination ||
					destination.startsWith(`${source}${path.sep}`) ||
					source.startsWith(`${destination}${path.sep}`)
				) {
					throw new Error('Source and destination must not overlap.');
				}
				return { source, destination };
			})
		);
	}
);

export const deleteSourceEntries = query(
	v.object({ entries: v.array(v.string()), dirpath: v.optional(v.string()) }),
	({ entries, dirpath }: { entries: string[]; dirpath?: string }): { deleted: number } => {
		if (getMoveStatus()?.state === 'running') {
			throw new Error('Cannot delete items while a move is in progress.');
		}
		const srcBase = resolveWithinBase(getSourceDir(), dirpath ?? '');
		let deleted = 0;
		for (const entry of entries) {
			const targetPath = resolveWithinBase(srcBase, entry);
			if (!fs.existsSync(targetPath)) {
				continue;
			}
			const stats = fs.lstatSync(targetPath);
			if (stats.isDirectory()) {
				fs.rmSync(targetPath, { recursive: true, force: true });
			} else {
				fs.unlinkSync(targetPath);
			}
			deleted += 1;
		}
		console.log(`[deleteSourceEntries] done deleted=${deleted} base=${srcBase}`);
		return { deleted };
	}
);
