<script lang="ts">
	interface FileItem {
		name: string;
		isFile?: boolean;
		isDirectory?: boolean;
	}

	interface Props {
		title: string;
		files: FileItem[];
		isSelected?: (file: FileItem) => boolean;
		isCheckboxChecked?: (file: FileItem) => boolean;
		showCheckbox?: boolean;
		onSelectionToggle?: (file: FileItem, checked: boolean) => void;
		hoverClass?: string;
		selectedClass?: string;
		onItemClick?: (file: FileItem) => void;
		onItemDblClick?: (file: FileItem) => void;
		onNavigateUp?: () => void;
	}

	let {
		title,
		files,
		isSelected = () => false,
		isCheckboxChecked = isSelected,
		showCheckbox = false,
		onSelectionToggle,
		hoverClass = 'hover:bg-blue-300',
		selectedClass = 'bg-blue-200',
		onItemClick,
		onItemDblClick,
		onNavigateUp
	}: Props = $props();
</script>

<div
	class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl shadow-black/20"
>
	<div class="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
		<div class="flex items-center gap-3">
			<div
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300"
				aria-hidden="true"
			>
				<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none">
					<path
						d="M4 7.5A1.5 1.5 0 0 1 5.5 6h4l2 2h7A1.5 1.5 0 0 1 20 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-10Z"
						stroke="currentColor"
						stroke-width="1.7"
						stroke-linejoin="round"
					/>
				</svg>
			</div>
			<div>
				<h2 class="text-sm font-semibold text-white">{title}</h2>
				<p class="mt-0.5 text-xs text-slate-500">
					{title === 'Source' ? 'Select items to organize' : 'Choose where to move them'}
				</p>
			</div>
		</div>
		<span class="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-400">
			{files.length}
		</span>
	</div>
	<ul class="max-h-[34rem] min-h-72 space-y-1 overflow-y-auto bg-slate-950/30 p-3 text-sm">
		{#if onNavigateUp}
			<li
				role="option"
				aria-selected="false"
				class={`flex cursor-pointer items-center rounded-lg px-3 py-2.5 font-medium text-slate-400 transition ${hoverClass}`}
				onclick={onNavigateUp}
				onkeydown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') onNavigateUp();
				}}
			>
				<span class="mr-2 text-base" aria-hidden="true">↰</span>
				Up one level
			</li>
		{/if}
		{#each files as file (file.name)}
			<li
				role="option"
				aria-selected={isSelected(file)}
				class={`flex items-center justify-between rounded-lg px-3 py-2.5 text-slate-300 transition ${hoverClass} ${file.isDirectory ? 'font-medium' : ''} ${isSelected(file) ? selectedClass : ''}`}
			>
				<div
					role="option"
					aria-selected={isSelected(file)}
					tabindex={onItemClick ? 0 : -1}
					class={`flex min-w-0 flex-1 items-center gap-2.5 ${onItemClick ? 'cursor-pointer' : ''}`}
					onclick={() => onItemClick?.(file)}
					onkeydown={(e) => {
						if (e.key === 'Enter' || e.key === ' ') onItemClick?.(file);
					}}
				>
					{#if showCheckbox}
						<input
							type="checkbox"
							checked={isCheckboxChecked(file)}
							aria-label={`Select ${file.name}`}
							class="h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-800 accent-blue-500 focus:ring-2 focus:ring-blue-400"
							onclick={(e) => e.stopPropagation()}
							onchange={(e) =>
								onSelectionToggle?.(file, (e.currentTarget as HTMLInputElement).checked)}
						/>
					{/if}
					<svg
						class={`h-4 w-4 shrink-0 ${file.isDirectory ? 'text-amber-300' : 'text-slate-500'}`}
						viewBox="0 0 24 24"
						fill="none"
						aria-hidden="true"
					>
						{#if !file.isFile}
							<path
								d="M3.75 7.5A1.75 1.75 0 0 1 5.5 5.75h4l2 2h7A1.75 1.75 0 0 1 20.25 9.5v7A1.75 1.75 0 0 1 18.5 18.25h-13A1.75 1.75 0 0 1 3.75 16.5v-9Z"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linejoin="round"
							/>
						{:else}
							<path
								d="M6.75 3.75h7l4.5 4.5v12h-11.5v-16.5Z"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linejoin="round"
							/>
							<path
								d="M13.5 4v4.5H18M9.5 13h6m-6 3.5h6"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						{/if}
					</svg>
					<span class="flex min-w-0">
						{#if !file.isFile}
							<span class="truncate">{file.name}</span>
						{:else}
							<span class="truncate">{file.name.slice(0, -4)}</span><span class="shrink-0"
								>{file.name.slice(-4)}</span
							>
						{/if}
					</span>
				</div>
				{#if file.isDirectory && onItemDblClick}
					<button
						class="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-700 hover:text-white focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
						aria-label="Open {file.name}"
						onclick={() => onItemDblClick(file)}
					>
						<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
							<path
								d="m9 18 6-6-6-6"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				{/if}
			</li>
		{/each}
	</ul>
</div>
