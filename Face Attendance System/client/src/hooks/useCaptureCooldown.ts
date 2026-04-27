import { useState, useEffect, useCallback } from "react";

/** Prevents rapid repeat clicks on capture (default 3s). */
export function useCaptureCooldown(durationMs = 3000) {
	const [cooldownEnd, setCooldownEnd] = useState(0);

	useEffect(() => {
		if (cooldownEnd === 0 || Date.now() >= cooldownEnd) return;
		const id = window.setInterval(() => {
			if (Date.now() >= cooldownEnd) setCooldownEnd(0);
		}, 200);
		return () => window.clearInterval(id);
	}, [cooldownEnd]);

	const remainingSec =
		cooldownEnd > Date.now() ? Math.max(1, Math.ceil((cooldownEnd - Date.now()) / 1000)) : 0;
	const isCooling = cooldownEnd > Date.now();

	const startCooldown = useCallback(() => {
		setCooldownEnd(Date.now() + durationMs);
	}, [durationMs]);

	return { isCooling, remainingSec, startCooldown };
}
