import { useEffect, useRef, useState } from "react";

function isMousePointer(event) {
	return !event.pointerType || event.pointerType === "mouse";
}

export function useCursor({ zoneRef, dragging = false, ignoreSelector = "" }) {
	const [visible, setVisible] = useState(false);
	const [position, setPosition] = useState({ x: 0, y: 0 });
	const insideRef = useRef(false);
	const blockedRef = useRef(false);
	const draggingRef = useRef(false);
	const ignoreRef = useRef(ignoreSelector);
	ignoreRef.current = ignoreSelector;

	useEffect(() => {
		draggingRef.current = dragging;
		if (dragging) {
			setVisible(true);
			return;
		}
		setVisible(insideRef.current && !blockedRef.current);
	}, [dragging]);

	useEffect(() => {
		const zone = zoneRef.current;
		if (!zone) return;

		const isBlocked = (event) => {
			const selector = ignoreRef.current;
			if (!selector) return false;
			const target = event.target;
			return target instanceof Element && Boolean(target.closest(selector));
		};

		const syncVisible = (blocked = blockedRef.current) => {
			blockedRef.current = blocked;
			setVisible(draggingRef.current || (insideRef.current && !blocked));
		};

		const updatePosition = (event) => {
			setPosition({ x: event.clientX, y: event.clientY });
		};

		const onPointerEnter = (event) => {
			if (!isMousePointer(event)) return;
			insideRef.current = true;
			updatePosition(event);
			syncVisible(isBlocked(event));
		};

		const onPointerLeave = (event) => {
			if (!isMousePointer(event)) return;
			insideRef.current = false;
			blockedRef.current = false;
			if (!draggingRef.current) {
				syncVisible(false);
			}
		};

		const onPointerMove = (event) => {
			if (!isMousePointer(event)) return;
			if (!insideRef.current && !draggingRef.current) return;
			updatePosition(event);
			const blocked = isBlocked(event);
			if (blocked !== blockedRef.current) syncVisible(blocked);
		};

		const onWindowPointerUp = () => {
			if (!draggingRef.current) return;
			requestAnimationFrame(() => {
				if (draggingRef.current) return;
				setVisible(insideRef.current && !blockedRef.current);
			});
		};

		zone.addEventListener("pointerenter", onPointerEnter);
		zone.addEventListener("pointerleave", onPointerLeave);
		zone.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onWindowPointerUp);

		return () => {
			zone.removeEventListener("pointerenter", onPointerEnter);
			zone.removeEventListener("pointerleave", onPointerLeave);
			zone.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onWindowPointerUp);
		};
	}, [zoneRef]);

	return { visible, position };
}
