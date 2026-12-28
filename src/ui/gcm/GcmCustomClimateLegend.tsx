import { useMemo } from "react"
import { GcmClimateLegendItem } from "@/ui/gcm/GcmClimateLegendItem"
import type { GcmCustomClimateLegendProps } from "@/ui/gcm/types"

export function GcmCustomClimateLegend({
	classes,
	legend,
	selectedClass,
	colorOverrides,
	onSelectClass,
	onColorChange,
}: GcmCustomClimateLegendProps) {
	const visible = useMemo(() => {
		if (!classes) return []
		const ids = new Set(classes)
		return legend.filter(({ id }) => ids.has(id))
	}, [classes, legend])
	return (
		<div className="flex flex-wrap gap-x-3 gap-y-1">
			{visible.map(({ id, code, name, color: initialColor }) => {
				const color = colorOverrides.get(id) ?? initialColor
				return (
					<GcmClimateLegendItem
						key={id}
						classId={id}
						code={code}
						name={name}
						color={color}
						selected={selectedClass === id}
						onSelectClass={onSelectClass}
						onColorChange={onColorChange}
					/>
				)
			})}
		</div>
	)
}
