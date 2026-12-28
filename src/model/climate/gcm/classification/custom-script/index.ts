import type {
	GcmCustomClimateMessage,
	GcmCustomClimateResult,
	GcmCustomClimateScriptRun,
} from "@/model/climate/gcm/classification/custom-script/types"

function run({
	request,
	signal,
	onProgress,
}: GcmCustomClimateScriptRun): Promise<GcmCustomClimateResult> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(new DOMException("Climate script cancelled", "AbortError"))
			return
		}
		const worker = new Worker(new URL("./worker.ts", import.meta.url), {
			type: "module",
		})
		const channel = new MessageChannel()
		const progressChannel = new MessageChannel()
		const dispose = () => {
			channel.port1.close()
			progressChannel.port1.close()
			worker.terminate()
			signal.removeEventListener("abort", abort)
		}
		const abort = () => {
			dispose()
			reject(new DOMException("Climate script cancelled", "AbortError"))
		}
		signal.addEventListener("abort", abort, { once: true })
		worker.onerror = (event) => {
			dispose()
			reject(new Error(event.message || "Climate script failed"))
		}
		channel.port1.onmessage = ({
			data,
		}: MessageEvent<GcmCustomClimateResult | { error: string }>) => {
			dispose()
			if ("error" in data) reject(new Error(data.error))
			else resolve(data)
		}
		channel.port1.onmessageerror = () => {
			dispose()
			reject(new Error("Unable to read climate script result"))
		}
		progressChannel.port1.onmessage = ({ data }: MessageEvent<number>) =>
			onProgress(data)
		try {
			worker.postMessage(
				{
					request,
					resultPort: channel.port2,
					progressPort: progressChannel.port2,
				} satisfies GcmCustomClimateMessage,
				[channel.port2, progressChannel.port2],
			)
		} catch (error) {
			dispose()
			reject(error)
		}
	})
}

export const GCM_CUSTOM_CLIMATE_SCRIPT = { run }
