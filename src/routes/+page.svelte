<script lang="ts">
	import {
		listFiles,
		destDirectories,
		listDir,
		moveFiles,
		moveStatus,
		deleteSourceEntries
	} from '$lib/data.remote';
	import type { FileEntry } from '$lib/data.remote';
	import type { MoveStatus } from '$lib/server/move';
	import { onDestroy, onMount } from 'svelte';
	import { browser } from '$app/environment';
	import FilePanel from '$lib/FilePanel.svelte';

	let files = $state<FileEntry[]>([]);
	let destDirs = $state<{ name: string }[]>([]);
	let currentPath = $state('');
	let selectedNames = $state<string[]>([]);
	let destDir = $state('');
	let move = $state<MoveStatus | null>(null);
	let startingMove = $state(false);
	let statusKnown = $state(false);
	let statusError = $state('');
	let moveError = $state('');
	let moving = $derived(startingMove || !statusKnown || move?.state === 'running');
	let deleting = $state(false);
	let showDeleteModal = $state(false);
	let refreshing = false;
	let checkingStatus = false;
	let statusVersion = 0;

	const sortEntries = (entries: FileEntry[]): FileEntry[] => {
		return [...entries].sort((a, b) => {
			if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
			return a.name.localeCompare(b.name);
		});
	};

	const sameEntries = (a: FileEntry[], b: FileEntry[]): boolean => {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i += 1) {
			if (
				a[i].name !== b[i].name ||
				a[i].isFile !== b[i].isFile ||
				a[i].isDirectory !== b[i].isDirectory
			) {
				return false;
			}
		}
		return true;
	};

	const refresh = async (): Promise<void> => {
		if (refreshing) return;
		refreshing = true;
		try {
			const nonce = Date.now();
			const nextFiles = sortEntries(
				await (currentPath ? listDir({ dirpath: currentPath, nonce }) : listFiles(nonce))
			);
			if (!sameEntries(files, nextFiles)) {
				files = nextFiles;
			}
		} finally {
			refreshing = false;
		}
	};

	const refreshMoveStatus = async (): Promise<void> => {
		if (checkingStatus) return;
		checkingStatus = true;
		const version = statusVersion;
		try {
			const nextMove = await moveStatus(Date.now());
			if (version !== statusVersion) return;
			move = nextMove;
			statusKnown = true;
			statusError = '';
		} catch (error) {
			if (version !== statusVersion) return;
			console.error('Unable to check move status:', error);
			statusKnown = false;
			statusError = 'Unable to check move status. Retrying…';
		} finally {
			checkingStatus = false;
		}
	};

	let interval: ReturnType<typeof setInterval> | undefined;
	const onFocus = (): void => {
		void refresh();
		void refreshMoveStatus();
	};
	onMount(() => {
		if (!browser) return;
		void refresh();
		void refreshMoveStatus();
		void destDirectories().then((d) => (destDirs = d));
		interval = setInterval(() => {
			void refresh();
			void refreshMoveStatus();
		}, 1000);
		window.addEventListener('focus', onFocus);
	});
	onDestroy(() => {
		if (!browser) return;
		clearInterval(interval);
		window.removeEventListener('focus', onFocus);
	});
	const handleMove = async (): Promise<void> => {
		if (!selectedNames.length || !destDir || moving) return;
		startingMove = true;
		moveError = '';
		statusVersion += 1;
		try {
			move = await moveFiles({ files: selectedNames, dest: destDir, dirpath: currentPath });
			statusKnown = true;
			selectedNames = [];
			destDir = '';
		} catch (error) {
			console.error('Unable to start move:', error);
			moveError = 'Unable to start the move. Check the move status and server logs.';
			statusKnown = false;
		} finally {
			startingMove = false;
			void refreshMoveStatus();
		}
	};

	const openDeleteModal = (): void => {
		if (!selectedNames.length) return;
		showDeleteModal = true;
	};

	const confirmDelete = async (): Promise<void> => {
		if (!selectedNames.length) {
			showDeleteModal = false;
			return;
		}
		if (moving) {
			showDeleteModal = false;
			moveError = 'Cannot delete items while a move is in progress or its status is unavailable.';
			return;
		}
		deleting = true;
		try {
			await deleteSourceEntries({ entries: selectedNames, dirpath: currentPath });
			selectedNames = [];
			showDeleteModal = false;
			await refresh();
		} catch (error) {
			console.error('Unable to delete items:', error);
			showDeleteModal = false;
			moveError = 'Unable to delete items. Check the move status and server logs.';
			void refreshMoveStatus();
		} finally {
			deleting = false;
		}
	};

	const cancelDelete = (): void => {
		if (deleting) return;
		showDeleteModal = false;
	};
	const updateFiles = (file: { name: string; isDirectory?: boolean }): void => {
		if (file.isDirectory) {
			currentPath = currentPath ? `${currentPath}/${file.name}` : file.name;
			selectedNames = [];
			void refresh();
		}
	};
	const navigateUp = (): void => {
		const parts = currentPath.split('/').slice(0, -1);
		currentPath = parts.join('/');
		selectedNames = [];
		void refresh();
	};
</script>

<svelte:head>
	<title>RDT Move</title>
	<meta
		name="description"
		content="Organize downloaded files by moving them into their destination folders."
	/>
</svelte:head>

<main class="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 sm:py-12 lg:px-8">
	<div class="mx-auto max-w-6xl">
		<header class="mb-8 flex flex-col justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
			<div>
				<div class="mb-4 flex items-center gap-3">
					<div
						class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20"
						aria-hidden="true"
					>
						<svg class="h-6 w-6" viewBox="0 0 24 24" fill="none">
							<path
								d="M4 7.5A1.5 1.5 0 0 1 5.5 6h4l2 2h7A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-10Z"
								stroke="currentColor"
								stroke-width="1.7"
								stroke-linejoin="round"
							/>
							<path
								d="M12 11v5m0 0 2-2m-2 2-2-2"
								stroke="currentColor"
								stroke-width="1.7"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</div>
					<span class="text-xs font-semibold tracking-[0.2em] text-blue-300 uppercase"
						>RDT file manager</span
					>
				</div>
				<h1 class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
					Move your downloads
				</h1>
				<p class="mt-2 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
					Choose files from your source, pick a destination, and keep your library organized.
				</p>
			</div>
		</header>

		{#if statusError || moveError}
			<div
				class="mb-5 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200"
				role="alert"
			>
				{statusError || moveError}
			</div>
		{/if}

		{#if move}
			<div
				class="mb-5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-200"
				role="status"
			>
				{#if move.state === 'running'}
					<p class="font-medium text-blue-300">
						Moving files: {move.moved} of {move.total} completed
					</p>
					<p class="mt-1 text-slate-400">
						You can leave this page; the move continues on the server.
					</p>
				{:else if move.state === 'completed'}
					<p class="font-medium text-emerald-300">
						Move complete: {move.moved} of {move.total} items moved.
					</p>
				{:else}
					<p class="font-medium text-red-300">
						Move failed after {move.moved} of {move.total} items.
					</p>
					<p class="mt-1 text-slate-400">{move.error}</p>
				{/if}
			</div>
		{/if}

		<section
			class="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.85fr)]"
			aria-label="File locations"
		>
			<FilePanel
				title="Source"
				{files}
				showCheckbox={true}
				isSelected={(file) => selectedNames.includes(file.name)}
				isCheckboxChecked={(file) => selectedNames.includes(file.name)}
				onSelectionToggle={(file, checked) => {
					if (checked) {
						if (!selectedNames.includes(file.name)) selectedNames = [...selectedNames, file.name];
					} else {
						selectedNames = selectedNames.filter((f) => f !== file.name);
					}
				}}
				onItemClick={(file) => {
					if (selectedNames.includes(file.name)) {
						selectedNames = selectedNames.filter((f) => f !== file.name);
					} else {
						selectedNames = [...selectedNames, file.name];
					}
				}}
				onItemDblClick={updateFiles}
				onNavigateUp={currentPath ? navigateUp : undefined}
			/>
			<FilePanel
				title="Destination"
				files={destDirs}
				isSelected={(file) => destDir === file.name}
				hoverClass="hover:bg-emerald-400/10"
				selectedClass="bg-emerald-400/10 text-emerald-100 ring-1 ring-inset ring-emerald-400/25"
				onItemClick={(file) => (destDir = file.name)}
			/>
		</section>

		<section
			class="mt-5 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl shadow-black/10 sm:flex-row sm:items-center sm:justify-between sm:px-5"
			aria-label="File actions"
		>
			<div class="flex items-center gap-3">
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
					aria-hidden="true"
				>
					<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none">
						<path
							d="M7 7h10M7 12h10M7 17h6"
							stroke="currentColor"
							stroke-width="1.8"
							stroke-linecap="round"
						/>
					</svg>
				</div>
				<div>
					<p class="text-sm font-medium text-white">
						{selectedNames.length}
						{selectedNames.length === 1 ? 'item' : 'items'} selected
					</p>
					<p class="mt-0.5 text-xs text-slate-400">
						{destDir ? `Destination: ${destDir}` : 'Select a destination to move files'}
					</p>
				</div>
			</div>
			<div class="flex gap-2 sm:justify-end">
				<button
					class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-red-400/60 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
					disabled={selectedNames.length === 0 || moving || deleting}
					onclick={openDeleteModal}
				>
					Delete
				</button>
				<button
					class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-400 focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
					disabled={selectedNames.length === 0 || deleting || moving || !destDir}
					onclick={handleMove}
				>
					Move files
					<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
						<path
							d="M5 12h14m-6-6 6 6-6 6"
							stroke="currentColor"
							stroke-width="1.8"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</button>
			</div>
		</section>
	</div>
</main>

{#if showDeleteModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
	>
		<div
			class="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
			role="alertdialog"
			aria-modal="true"
			aria-labelledby="delete-title"
		>
			<h2 id="delete-title" class="text-lg font-semibold text-white">Delete source entries?</h2>
			<p class="mt-2 text-sm leading-6 text-slate-400">
				This will permanently delete {selectedNames.length} selected source
				{selectedNames.length === 1 ? ' item' : ' items'}.
			</p>
			<div class="mt-6 flex justify-end gap-2">
				<button
					class="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
					disabled={deleting}
					onclick={cancelDelete}
				>
					Cancel
				</button>
				<button
					class="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400 focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
					disabled={deleting}
					onclick={confirmDelete}
				>
					Delete items
				</button>
			</div>
		</div>
	</div>
{/if}
