import {
	CUSTOM_ICONS,
	type CustomIconId,
	type IconPath,
	PHOSPHOR_ICONS,
	type PhosphorIconId,
} from "./icons-data";

export type IconId = PhosphorIconId | CustomIconId;

export function getIconPaths(name: IconId): readonly IconPath[] {
	if (Object.hasOwn(CUSTOM_ICONS, name)) {
		return CUSTOM_ICONS[name as CustomIconId];
	}
	return PHOSPHOR_ICONS[name as PhosphorIconId];
}
