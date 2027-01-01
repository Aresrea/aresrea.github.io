import { useMemo } from "react"
import { GCM_CLASSIFICATION } from "@/model/climate/gcm/classification"
import { GcmClimateLegendItem } from "@/ui/gcm/GcmClimateLegendItem"
import { GCM_PERIOD_VIEW } from "@/ui/gcm/period-view"
import type { GcmClimateLegendProps } from "@/ui/gcm/types"

export function GcmClimateLegend({
	readClasses,
	scheme,
	selectedClass,
	colorOverrides,
	nameOverrides,
	onSelectClass,
	onColorChange,
	onNameChange,
}: GcmClimateLegendProps) {
	const classes = readClasses()
	const definition = GCM_CLASSIFICATION.definition(scheme)
	const entries = useMemo(
		() => (classes ? GCM_PERIOD_VIEW.climateEntries(classes) : []),
		[classes],
	)
	return (
		<div className="flex flex-wrap gap-x-3 gap-y-1">
			{entries
				.map(({ classId }) => {
					const name = nameOverrides.get(classId) ?? definition.name(classId)
					return {
						classId,
						name,
						displayName: nameOverrides.has(classId)
							? name
							: definition.code(classId),
						color: colorOverrides.get(classId) ?? definition.color(classId),
					}
				})
				.toSorted((left, right) =>
					left.displayName.localeCompare(right.displayName),
				)
				.map(({ classId, name, displayName, color }) => (
					<GcmClimateLegendItem
						key={classId}
						classId={classId}
						code={definition.code(classId)}
						name={name}
						color={color}
						displayName={displayName}
						selected={selectedClass === classId}
						onSelectClass={onSelectClass}
						onColorChange={onColorChange}
						onNameChange={onNameChange}
					/>
				))}
		</div>
	)
}
