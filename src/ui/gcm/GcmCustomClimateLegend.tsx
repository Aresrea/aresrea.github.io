import { useMemo } from "react"
import { cx } from "@/ui/components/lib"
import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiTokens } from "@/ui/components/tokens"
import type { GcmCustomClimateLegendProps } from "@/ui/gcm/types"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"

export function GcmCustomClimateLegend({
	classes,
	legend,
}: GcmCustomClimateLegendProps) {
	const visible = useMemo(() => {
		if (!classes) return []
		const ids = new Set(classes)
		return legend.filter(({ id }) => ids.has(id))
	}, [classes, legend])
	return (
		<div className="flex flex-wrap gap-x-3 gap-y-1">
			{visible.map(({ id, code, name, color }) => (
				<span
					key={id}
					title={name}
					className={cx(
						"inline-flex items-center gap-1",
						uiTokens.type.valueSm,
						uiTokens.text.muted,
					)}
				>
					<Swatch color={rgbToCss(color)} size="md" />
					{code}
				</span>
			))}
		</div>
	)
}
