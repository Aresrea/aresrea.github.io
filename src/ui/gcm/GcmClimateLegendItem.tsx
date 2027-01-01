import { useEffect, useState } from "react"
import { cx } from "@/ui/components/lib"
import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type { GcmClimateLegendItemProps } from "@/ui/gcm/types"
import { hexToRgb, rgbToCss, rgbToHex } from "@/ui/genesis/shared/ui-format"
import { I18N } from "@/ui/i18n"

export function GcmClimateLegendItem({
	classId,
	code,
	name,
	color,
	displayName,
	selected,
	onSelectClass,
	onColorChange,
	onNameChange,
}: GcmClimateLegendItemProps) {
	const [draftName, setDraftName] = useState(name)
	useEffect(() => setDraftName(name), [name])
	const label = I18N.t("Highlight {climate} and change its color", {
		climate: name,
	})
	return (
		<span className="inline-flex items-center gap-1">
			<button
				type="button"
				title={label}
				aria-label={label}
				aria-pressed={selected}
				className={cx(
					"inline-flex cursor-pointer items-center gap-1",
					uiTokens.type.valueSm,
					selected ? uiTokens.text.primary : uiTokens.text.muted,
				)}
				onClick={() => onSelectClass({ classId })}
			>
				<Swatch color={rgbToCss(color)} size="md" />
				{displayName}
			</button>
			{selected && (
				<>
					<input
						type="text"
						aria-label={I18N.t("Displayed name for {climate}", {
							climate: code,
						})}
						title={I18N.t("Edit climate name")}
						className={cx(
							"w-28 border px-1 py-0.5",
							uiTokens.radius.sm,
							uiTokens.border.default,
							uiTokens.type.valueSm,
						)}
						value={draftName}
						onChange={(event) => {
							const nextName = event.currentTarget.value
							setDraftName(nextName)
							if (nextName.trim()) onNameChange({ classId, name: nextName })
						}}
					/>
					<input
						type="color"
						aria-label={I18N.t("Change color for {climate}", { climate: name })}
						title={I18N.t("Change climate color")}
						className={cx(
							"h-5 w-8 cursor-pointer border p-0",
							uiTokens.radius.sm,
							uiTokens.border.default,
						)}
						value={rgbToHex(color)}
						onChange={(event) =>
							onColorChange({
								classId,
								color: hexToRgb(event.currentTarget.value),
							})
						}
					/>
				</>
			)}
		</span>
	)
}
