import type {
	GcmCustomClimateScriptDownload,
	GcmDownload,
} from "@/ui/gcm/types"

function file({ name, bytes }: GcmDownload) {
	const url = URL.createObjectURL(new Blob([bytes]))
	const link = document.createElement("a")
	link.href = url
	link.download = name
	link.click()
	URL.revokeObjectURL(url)
}

async function png(canvas: HTMLCanvasElement) {
	const bytes = await new Promise<Blob>((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) resolve(blob)
			else reject(new Error("Unable to export map. Please try again."))
		}, "image/png")
	})
	file({ name: "exoplasim-map.png", bytes })
}

function customClimateScript({
	script,
	legend,
	colorOverrides,
	mapNameOverrides,
	legendNameOverrides,
}: GcmCustomClimateScriptDownload) {
	const edits = legend.flatMap((entry) => {
		const color = colorOverrides.get(entry.id)
		const name = legendNameOverrides.get(entry.id)
		const mapName = mapNameOverrides.get(entry.id)
		return color || name || mapName
			? [
					[
						entry.code,
						{
							color: color ?? null,
							name: name ?? null,
							mapName: mapName ?? null,
						},
					] as const,
				]
			: []
	})
	let source = script.source
	if (edits.length > 0) {
		const encodedEdits = JSON.stringify(edits)
		source =
			script.language === "javascript"
				? [
						"const __originalClimateScript = async () => {",
						script.source,
						"}",
						"const __climateResult = await __originalClimateScript()",
						`const __climateEdits = new Map(${encodedEdits})`,
						"for (const __entry of __climateResult.legend) {",
						"  const __edit = __climateEdits.get(__entry.code)",
						"  if (__edit?.color) __entry.color = __edit.color",
						"  if (__edit?.name !== null && __edit?.name !== undefined) __entry.name = __edit.name",
						"  if (__edit?.mapName !== null && __edit?.mapName !== undefined) __entry.mapName = __edit.mapName",
						"}",
						"return __climateResult",
					].join("\n")
				: [
						script.source,
						"",
						"_original_climate_classifier = classify",
						"def classify(input):",
						"    result = _original_climate_classifier(input)",
						`    edits = ${JSON.stringify(Object.fromEntries(edits))}`,
						"    for entry in result['legend']:",
						"        edit = edits.get(entry['code'])",
						"        if edit is not None and edit['color'] is not None:",
						"            entry['color'] = edit['color']",
						"        if edit is not None and edit['name'] is not None:",
						"            entry['name'] = edit['name']",
						"        if edit is not None and edit['mapName'] is not None:",
						"            entry['mapName'] = edit['mapName']",
						"    return result",
					].join("\n")
	}
	file({
		name: script.name,
		bytes: new Blob([source], { type: "text/plain;charset=utf-8" }),
	})
}

export const GCM_DOWNLOAD = { file, png, customClimateScript }
