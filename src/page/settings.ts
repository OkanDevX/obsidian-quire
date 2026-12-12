export type CoverStyle = "full" | "inset";
export type FadeCurve = "smooth" | "linear";

/** Settings of the page header: the cover, the page icon and where they show. */
export interface PageSettings {
	/** Cover height in pixels. */
	height: number;
	style: CoverStyle;
	/** How much of the cover, from the bottom, fades out (0–100 %). 0 turns the fade off. */
	fadeSize: number;
	/** How transparent the bottom edge gets (0–100 %). */
	fadeStrength: number;
	fadeCurve: FadeCurve;
	iconSize: number;
	showInReading: boolean;
	showInLivePreview: boolean;
	showInSource: boolean;
	/** Show "Add cover" and "Add icon" when hovering the top of a note. */
	showAddButtons: boolean;
	/** Hide the cover and icon keys in the Properties view. */
	hideProperties: boolean;
	/** Icons picked lately, newest first, as stored in `icon`. */
	recentIcons: string[];
	/** Skin tone for emoji that have one: 0 = default yellow, 1–5 = light to dark. */
	skinTone: number;
	/** Last color picked for line icons. */
	iconColor: string;
}

export const DEFAULT_PAGE_SETTINGS: PageSettings = {
	height: 240,
	style: "full",
	fadeSize: 45,
	fadeStrength: 100,
	fadeCurve: "smooth",
	iconSize: 72,
	showInReading: true,
	showInLivePreview: true,
	showInSource: false,
	showAddButtons: true,
	hideProperties: true,
	recentIcons: [],
	skinTone: 0,
	iconColor: "default",
};
