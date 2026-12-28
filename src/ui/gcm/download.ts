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
}: GcmCustomClimateScriptDownload) {
	const colors = legend.flatMap((entry) => {
		const color = colorOverrides.get(entry.id)
		return color ? [[entry.code, color] as const] : []
	})
	let source = script.source
	if (colors.length > 0) {
		const encodedColors = JSON.stringify(colors)
		source =
			script.language === "javascript"
				? [
						"const __originalClimateScript = async () => {",
						script.source,
						"}",
						"const __climateResult = await __originalClimateScript()",
						`const __climateColors = new Map(${encodedColors})`,
						"for (const __entry of __climateResult.legend) {",
						"  const __color = __climateColors.get(__entry.code)",
						"  if (__color) __entry.color = __color",
						"}",
						"return __climateResult",
					].join("\n")
				: [
						script.source,
						"",
						"_original_climate_classifier = classify",
						"def classify(input):",
						"    result = _original_climate_classifier(input)",
						`    colors = ${JSON.stringify(Object.fromEntries(colors))}`,
						"    for entry in result['legend']:",
						"        if entry['code'] in colors:",
						"            entry['color'] = colors[entry['code']]",
						"    return result",
					].join("\n")
	}
	file({
		name: script.name,
		bytes: new Blob([source], { type: "text/plain;charset=utf-8" }),
	})
}

export const GCM_DOWNLOAD = { file, png, customClimateScript }
