/**
 * A scrolling grid of cells with section headings that only keeps the rows
 * in view (and a few around them) in the page.
 *
 * The emoji picker has about 1,900 emoji and the icon picker about 1,900
 * icons. Drawing them all makes the picker slow to open, to search and to
 * scroll, mostly because color emoji are slow to paint. Here every row has a
 * fixed height, so the position of any row is known without drawing it:
 * scrolling only swaps the few rows that enter and leave the view.
 */

export type GridEntry<T> = { heading: string; id?: string } | { item: T };

export interface VirtualGridOptions<T> {
	/** Smallest cell width; cells stretch to fill the row. */
	minCell: number;
	/** Cell height, and the gap between cells. */
	cellHeight: number;
	gap: number;
	headingHeight: number;
	cellClass: string;
	/** Fills a cell. Called whenever its row comes into view. */
	renderCell(item: T, cell: HTMLElement): void;
	onPick(item: T): void;
}

type Row<T> = { heading: string; id?: string; top: number } | { items: T[]; first: number; top: number };

/** Rows drawn above and below the visible ones, so fast scrolling shows no gaps. */
const BUFFER_ROWS = 4;

export class VirtualGrid<T> {
	private readonly spacer: HTMLElement;
	private readonly drawn = new Map<number, HTMLElement>();
	private readonly resizeObserver: ResizeObserver;
	private entries: GridEntry<T>[] = [];
	private items: T[] = [];
	private rows: Row<T>[] = [];
	private columns = 0;
	private frame = 0;

	constructor(
		private readonly scroller: HTMLElement,
		private readonly options: VirtualGridOptions<T>,
	) {
		scroller.addClass("quire-virtual-scroll");
		this.spacer = scroller.createDiv({ cls: "quire-virtual-spacer" });
		scroller.addEventListener("scroll", this.onScroll, { passive: true });
		// One listener for every cell, instead of one per cell.
		this.spacer.addEventListener("click", (e) => {
			const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-index]");
			const item = cell ? this.items[Number(cell.dataset.index)] : undefined;
			if (item !== undefined) options.onPick(item);
		});
		this.resizeObserver = new ResizeObserver(() => {
			if (this.columnCount() !== this.columns) this.layout();
		});
		this.resizeObserver.observe(scroller);
	}

	/** Replaces the content and scrolls back to the top. */
	setEntries(entries: GridEntry<T>[]): void {
		this.entries = entries;
		this.items = [];
		for (const entry of entries) if ("item" in entry) this.items.push(entry.item);
		this.scroller.scrollTop = 0;
		this.layout();
	}

	/** The first item, for picking it with Enter. */
	firstItem(): T | undefined {
		return this.items[0];
	}

	scrollToHeading(id: string): void {
		const row = this.rows.find((r) => "heading" in r && r.id === id);
		if (row) this.scroller.scrollTo({ top: row.top, behavior: "smooth" });
	}

	destroy(): void {
		cancelAnimationFrame(this.frame);
		this.resizeObserver.disconnect();
		this.scroller.removeEventListener("scroll", this.onScroll);
	}

	private readonly onScroll = () => {
		cancelAnimationFrame(this.frame);
		this.frame = requestAnimationFrame(() => this.draw());
	};

	private columnCount(): number {
		const width = this.spacer.clientWidth || this.scroller.clientWidth;
		const { minCell, gap } = this.options;
		return Math.max(1, Math.floor((width + gap) / (minCell + gap)));
	}

	/** Splits the entries into rows for the current width, then draws the visible ones. */
	private layout(): void {
		const { cellHeight, gap, headingHeight } = this.options;
		this.columns = this.columnCount();
		this.rows = [];
		let top = 0;
		let pending: T[] = [];
		let first = 0;
		let index = 0;
		const flush = () => {
			for (let i = 0; i < pending.length; i += this.columns) {
				this.rows.push({ items: pending.slice(i, i + this.columns), first: first + i, top });
				top += cellHeight + gap;
			}
			pending = [];
		};
		for (const entry of this.entries) {
			if ("heading" in entry) {
				flush();
				this.rows.push({ heading: entry.heading, id: entry.id, top });
				top += headingHeight;
			} else {
				if (pending.length === 0) first = index;
				pending.push(entry.item);
				index++;
			}
		}
		flush();
		this.spacer.style.height = `${top}px`;
		for (const el of this.drawn.values()) el.remove();
		this.drawn.clear();
		this.draw();
	}

	/** Draws the rows in view and removes the ones that left it. */
	private draw(): void {
		const { cellHeight, gap } = this.options;
		const margin = BUFFER_ROWS * (cellHeight + gap);
		const from = this.scroller.scrollTop - margin;
		const to = this.scroller.scrollTop + this.scroller.clientHeight + margin;

		const wanted = new Set<number>();
		// Rows are sorted by `top`, so find the first one in view by bisection.
		let lo = 0;
		let hi = this.rows.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (this.rows[mid].top + cellHeight < from) lo = mid + 1;
			else hi = mid;
		}
		for (let i = lo; i < this.rows.length && this.rows[i].top <= to; i++) wanted.add(i);

		for (const [i, el] of this.drawn) {
			if (wanted.has(i)) continue;
			el.remove();
			this.drawn.delete(i);
		}
		for (const i of wanted) {
			if (!this.drawn.has(i)) this.drawn.set(i, this.drawRow(this.rows[i]));
		}
	}

	private drawRow(row: Row<T>): HTMLElement {
		const { cellHeight, gap, headingHeight, cellClass, renderCell } = this.options;
		const el = this.spacer.createDiv({ cls: "quire-virtual-row" });
		el.style.transform = `translateY(${row.top}px)`;
		if ("heading" in row) {
			el.addClass("quire-section-title");
			el.style.height = `${headingHeight}px`;
			el.setText(row.heading);
			return el;
		}
		el.addClass("is-cells");
		el.style.height = `${cellHeight}px`;
		el.style.gap = `${gap}px`;
		el.style.gridTemplateColumns = `repeat(${this.columns}, minmax(0, 1fr))`;
		row.items.forEach((item, i) => {
			const cell = el.createEl("button", { cls: cellClass });
			cell.dataset.index = String(row.first + i);
			renderCell(item, cell);
		});
		return el;
	}
}
