import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { getMoveStatus, startMove } from '../src/lib/server/move.ts';

async function waitForMove() {
	for (let attempts = 0; attempts < 500; attempts += 1) {
		const status = getMoveStatus();
		if (status && status.state !== 'running') return status;
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
	throw new Error('Move did not finish in time');
}

test('moves files and nested directories in the background and rejects a concurrent move', async () => {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), 'movefiles-test-'));
	try {
		const source = path.join(root, 'source');
		const destination = path.join(root, 'destination');
		await fs.mkdir(path.join(source, 'folder'), { recursive: true });
		await fs.writeFile(path.join(source, 'folder', 'nested.txt'), 'nested contents');
		await fs.writeFile(path.join(source, 'file.txt'), 'file contents');

		assert.deepEqual(
			startMove([
				{ source: path.join(source, 'folder'), destination: path.join(destination, 'folder') },
				{ source: path.join(source, 'file.txt'), destination: path.join(destination, 'file.txt') }
			]),
			{ state: 'running', moved: 0, total: 2 }
		);
		assert.throws(
			() => startMove([{ source: 'other', destination: 'other-destination' }]),
			/already in progress/
		);
		assert.deepEqual(await waitForMove(), { state: 'completed', moved: 2, total: 2 });
		assert.equal(
			await fs.readFile(path.join(destination, 'folder', 'nested.txt'), 'utf8'),
			'nested contents'
		);
		assert.equal(await fs.readFile(path.join(destination, 'file.txt'), 'utf8'), 'file contents');
		assert.deepEqual(await fs.readdir(source), []);
	} finally {
		await fs.rm(root, { recursive: true, force: true });
	}
});

test('reports background failures and leaves the failed source intact', async () => {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), 'movefiles-test-'));
	try {
		const source = path.join(root, 'source.txt');
		const blocked = path.join(root, 'not-a-directory');
		await fs.writeFile(source, 'keep me');
		await fs.writeFile(blocked, 'block');
		startMove([{ source, destination: path.join(blocked, 'source.txt') }]);
		const status = await waitForMove();
		assert.equal(status.state, 'failed');
		assert.equal(status.moved, 0);
		assert.ok(status.error);
		assert.equal(await fs.readFile(source, 'utf8'), 'keep me');
	} finally {
		await fs.rm(root, { recursive: true, force: true });
	}
});
