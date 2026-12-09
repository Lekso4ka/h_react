import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import gsap from "gsap";
import { Line } from "../../ui/Line";
import { SquareItem } from "../../ui/SquareItem";
import { Cursor, useCursor } from "../../ui/Cursor";
import { Events } from "./Events";
import { Venues } from "./Venues";
import { Block, Buttons, Container, Content, Section, Tooltip, Top } from "./style";
import { Breadcrumbs } from "../../ui/Breadcrumbs";
import { useCtx, useT } from "../../Ctx";
import { getMain } from "../../data";
import { lines } from "../../utils/lines";

const DRAG_LOCK_PX = 8;
const MOMENTUM_FACTOR = 0.45;
const MOMENTUM_DURATION = 0.85;
const INTERACTIVE_SELECTOR = "a, button, input, textarea, select, label, [role='link'], [role='button']";

function isInteractiveTarget(target) {
    return target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR));
}

function useMouseDragScroll(rowRef, { enabled, resetKey, onDragStart, onDragEnd }) {
    const startRef = useRef(onDragStart);
    const endRef = useRef(onDragEnd);
    startRef.current = onDragStart;
    endRef.current = onDragEnd;

    useLayoutEffect(() => {
        const row = rowRef.current;
        if (!row) return undefined;
        row.scrollLeft = 0;
        if (!enabled) return undefined;

        const drag = {
            active: false,
            pointerId: null,
            startX: 0,
            startY: 0,
            startScroll: 0,
            axis: null,
            lastX: 0,
            lastTime: 0,
            velocity: 0,
            deltaX: 0,
        };
        let suppressClick = false;

        const limit = () => Math.max(0, row.scrollWidth - row.clientWidth);
        const clamp = (value) => Math.min(limit(), Math.max(0, value));
        const apply = (value, animate) => {
            const next = clamp(value);
            if (!animate) {
                gsap.killTweensOf(row);
                row.scrollLeft = next;
                return;
            }
            gsap.to(row, {
                scrollLeft: next,
                duration: MOMENTUM_DURATION,
                ease: "power3.out",
                overwrite: true,
            });
        };

        const onPointerDown = (event) => {
            if (event.pointerType !== "mouse" || event.button !== 0) return;
            if (isInteractiveTarget(event.target)) {
                suppressClick = false;
                return;
            }
            gsap.killTweensOf(row);
            const now = performance.now();
            drag.active = true;
            drag.pointerId = event.pointerId;
            drag.startX = event.clientX;
            drag.startY = event.clientY;
            drag.startScroll = row.scrollLeft;
            drag.axis = null;
            drag.lastX = event.clientX;
            drag.lastTime = now;
            drag.velocity = 0;
            drag.deltaX = 0;
            window.addEventListener("pointermove", onPointerMove);
            window.addEventListener("pointerup", finishDrag);
            window.addEventListener("pointercancel", onPointerCancel);
            startRef.current?.();
        };

        const onPointerMove = (event) => {
            if (!drag.active || drag.pointerId !== event.pointerId) return;
            const deltaX = event.clientX - drag.startX;
            const deltaY = event.clientY - drag.startY;

            if (drag.axis === null) {
                if (Math.abs(deltaX) < DRAG_LOCK_PX && Math.abs(deltaY) < DRAG_LOCK_PX) return;
                drag.axis = Math.abs(deltaX) > Math.abs(deltaY) ? "x" : "y";
                if (drag.axis === "y") {
                    try { row.releasePointerCapture(event.pointerId); } catch { /* pointer already gone */ }
                    drag.active = false;
                    releaseTracking();
                    endRef.current?.();
                    return;
                }
                try { row.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
            }

            if (drag.axis !== "x") return;
            event.preventDefault();

            const now = performance.now();
            const dt = now - drag.lastTime;
            if (dt > 0) drag.velocity = (event.clientX - drag.lastX) / dt;
            drag.lastX = event.clientX;
            drag.lastTime = now;
            drag.deltaX = deltaX;
            apply(drag.startScroll - deltaX);
        };

        const finishDrag = (event) => {
            if (!drag.active || drag.pointerId !== event.pointerId) return;
            try { row.releasePointerCapture(event.pointerId); } catch { /* pointer already gone */ }
            drag.active = false;
            releaseTracking();
            endRef.current?.();
            if (drag.axis === "x") {
                if (Math.abs(drag.deltaX) > DRAG_LOCK_PX) suppressClick = true;
                apply(row.scrollLeft - drag.velocity * 1000 * MOMENTUM_FACTOR, true);
            }
            drag.axis = null;
            drag.deltaX = 0;
            drag.velocity = 0;
        };

        const onPointerCancel = (event) => {
            if (!drag.active || drag.pointerId !== event.pointerId) return;
            try { row.releasePointerCapture(event.pointerId); } catch { /* pointer already gone */ }
            drag.active = false;
            releaseTracking();
            endRef.current?.();
            drag.axis = null;
        };

        const releaseTracking = () => {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", finishDrag);
            window.removeEventListener("pointercancel", onPointerCancel);
        };

        const onClick = (event) => {
            if (!suppressClick) return;
            suppressClick = false;
            event.preventDefault();
            event.stopPropagation();
        };

        row.addEventListener("pointerdown", onPointerDown);
        row.addEventListener("click", onClick, true);

        return () => {
            gsap.killTweensOf(row);
            releaseTracking();
            row.removeEventListener("pointerdown", onPointerDown);
            row.removeEventListener("click", onClick, true);
        };
    }, [rowRef, enabled, resetKey]);
}

const venues = [
    "viewpoint",
    "ballroom",
    "fisht",
    "oshten",
    "aibga-odin",
    "aibga-dva",
    "elbrus",
    "achishkho",
    "lounge"
]

export const EventsContent = ({ page }) => {
    const t = useT();
    const { mob } = useCtx();
    const [type, setType] = useState("venues");
    const [dragging, setDragging] = useState(false);
    const rowRef = useRef(null);
    const { event } = useParams()
    const block = getMain()?.events || {};
    const events = block.items || [];
    const customCursor = !mob;
    const { visible, position } = useCursor({
        zoneRef: rowRef,
        dragging,
        ignoreSelector: INTERACTIVE_SELECTOR,
    });
    useMouseDragScroll(rowRef, {
        enabled: customCursor,
        resetKey: type,
        onDragStart: () => setDragging(true),
        onDragEnd: () => setDragging(false),
    });
    const hideNativeCursor = customCursor && (visible || dragging);
    
    useEffect(() => {
        if (event) {
            setType(event)
        }
    }, [event]);
    
    return <Container page={ page } id={ page ? undefined : "venues" }>
        <Line/>
        { !page && <Tooltip>{ lines(block.label) }</Tooltip> }
        <Block>
            { page && <div className="bc">
                <Breadcrumbs data={ [
                    { text: t("home"), link: "/" },
                    { text: t("events") }
                ] }/>
            </div> }
            <Top>
                <h1>{ lines(block.title) }</h1>
                <p>{ lines(block.text_1) }</p>
                <p>{ lines(block.text_2) }</p>
            </Top>
            <Section>
                <Buttons>
                    {/*TODO: need component*/ }
                    <SquareItem
                        cnt={ venues.length }
                        active={ type === "venues" }
                        onClick={ () => {
                            console.log(type);
                            type !== "venues" && setType("venues")
                        } }
                    >{ lines(t("venues")) }</SquareItem>
                    <SquareItem
                        cnt={ events.length }
                        active={ type === "default" }
                        onClick={ () => setType("default") }
                    >{ lines(t("events")) }</SquareItem>
                </Buttons>
                <Content cnt={ type === "venues" ? venues.length : events.length }>
                    <div
                        className={ `wrapper${ customCursor ? " can-drag" : "" }${ hideNativeCursor ? " hide-cursor" : "" }` }
                        ref={ rowRef }
                    >{ type === "venues"
                        ? <Venues data={ venues }/>
                        : <Events data={ events }/>
                    }</div>
                    { customCursor && <Cursor
                        visible={ visible }
                        active={ dragging }
                        x={ position.x }
                        y={ position.y }
                        label={ t("drag") }
                    /> }
                </Content>
            </Section>
        </Block>
    </Container>
}