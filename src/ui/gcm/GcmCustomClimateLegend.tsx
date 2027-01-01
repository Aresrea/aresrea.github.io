import { useMemo } from "react"
import { GcmClimateLegendItem } from "@/ui/gcm/GcmClimateLegendItem"
import type { GcmCustomClimateLegendProps } from "@/ui/gcm/types"

export function GcmCustomClimateLegend({
	classes,
	legend,
	selectedClass,
	colorOverrides,
	nameOverrides,
	mapNameOverrides,
	onSelectClass,
	onColorChange,
	onMapNameChange,
	onLegendNameChange,
}: GcmCustomClimateLegendProps) {
	const visible = useMemo(() => {
		if (!classes) return []
		const ids = new Set(classes)
		return legend.filter(({ id }) => ids.has(id))
	}, [classes, legend])
	return (
		<div className="flex flex-wrap gap-x-3 gap-y-1">
			{visible
				.map(({ id, code, name: initialName, color: initialColor }) => {
					const name = nameOverrides.get(id) ?? initialName
					return {
						id,
						code,
						name,
						mapName: mapNameOverrides.get(id) ?? initialName,
						displayName: nameOverrides.has(id) ? name : code,
						color: colorOverrides.get(id) ?? initialColor,
					}
				})
				.toSorted((left, right) =>
					left.displayName.localeCompare(right.displayName),
				)
				.map(({ id, code, name, mapName, displayName, color }) => (
					<GcmClimateLegendItem
						key={id}
						classId={id}
						code={code}
						name={name}
						color={color}
						displayName={displayName}
						mapName={mapName}
						selected={selectedClass === id}
						onSelectClass={onSelectClass}
						onColorChange={onColorChange}
						onMapNameChange={onMapNameChange}
						onLegendNameChange={onLegendNameChange}
					/>
				))}
		</div>
	)
}
