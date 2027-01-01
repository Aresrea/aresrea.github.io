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
	mapName,
	selected,
	onSelectClass,
	onColorChange,
	onMapNameChange,
	onLegendNameChange,
}: GcmClimateLegendItemProps) {
	const [draftMapName, setDraftMapName] = useState(mapName)
	const [draftLegendName, setDraftLegendName] = useState(name)
	useEffect(() => setDraftMapName(mapName), [mapName])
	useEffect(() => setDraftLegendName(name), [name])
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
					<label className="inline-flex items-center gap-1">
						<span className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}>
							{I18N.t("Above map")}
						</span>
						<input
							type="text"
							aria-label={I18N.t("Name above map for {climate}", {
								climate: code,
							})}
							title={I18N.t("Edit name above map")}
							className={cx(
								"w-28 border px-1 py-0.5",
								uiTokens.radius.sm,
								uiTokens.border.default,
								uiTokens.type.valueSm,
							)}
							value={draftMapName}
							onChange={(event) => {
								const nextName = event.currentTarget.value
								setDraftMapName(nextName)
								if (nextName.trim())
									onMapNameChange({ classId, name: nextName })
							}}
						/>
					</label>
					<label className="inline-flex items-center gap-1">
						<span className={cx(uiTokens.type.valueSm, uiTokens.text.muted)}>
							{I18N.t("Below map")}
						</span>
						<input
							type="text"
							aria-label={I18N.t("Name below map for {climate}", {
								climate: code,
							})}
							title={I18N.t("Edit name below map")}
							className={cx(
								"w-28 border px-1 py-0.5",
								uiTokens.radius.sm,
								uiTokens.border.default,
								uiTokens.type.valueSm,
							)}
							value={draftLegendName}
							onChange={(event) => {
								const nextName = event.currentTarget.value
								setDraftLegendName(nextName)
								if (nextName.trim())
									onLegendNameChange({ classId, name: nextName })
							}}
						/>
					</label>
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
