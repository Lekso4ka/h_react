import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Line } from "../../ui/Line";
import { SquareItem } from "../../ui/SquareItem";
import { Events } from "./Events";
import { Venues } from "./Venues";
import { Block, Buttons, Container, Content, Section, Tooltip, Top } from "./style";
import { Breadcrumbs } from "../../ui/Breadcrumbs";
import { useT } from "../../Ctx";
import { getMain } from "../../data";
import { lines } from "../../utils/lines";

const desktopScrollQuery = "(min-width: 576px) and (hover: hover) and (pointer: fine)";

// Precise trackpads report wheelDeltaY === -deltaY * 3. A mouse notch does not.
function isMouseWheel(event) {
    if (event.deltaMode === 1 || event.deltaMode === 2) return true;
    const dy = event.deltaY;
    const dx = event.deltaX;
    if (!dy || !Number.isInteger(dy)) return false;
    if (Math.abs(dx) > 0.5) return false;
    const wheelDeltaY = event.wheelDeltaY;
    if (typeof wheelDeltaY === "number" && wheelDeltaY !== 0) {
        return wheelDeltaY !== dy * -3;
    }
    const abs = Math.abs(dy);
    return abs === 100 || abs === 120 || (abs > 120 && abs % 120 === 0);
}

function usePinnedRowScroll(rowRef, resetKey) {
    useLayoutEffect(() => {
        const row = rowRef.current;
        if (!row) return undefined;

        const desktopQuery = window.matchMedia(desktopScrollQuery);
        let engaged = false;
        let locking = false;
        let lastY = window.scrollY;
        let mouseWheelAt = 0;

        const isDesktop = () => desktopQuery.matches;
        const limit = () => Math.max(0, row.scrollWidth - row.clientWidth);
        const bottomGap = () => row.getBoundingClientRect().bottom - window.innerHeight;

        row.scrollLeft = 0;

        const movePage = (dy) => {
            if (Math.abs(dy) < 0.5) return;
            locking = true;
            window.scrollTo(0, window.scrollY + dy);
            locking = false;
            lastY = window.scrollY;
        };

        const consume = (delta) => {
            const max = limit();
            const room = delta > 0 ? max - row.scrollLeft : row.scrollLeft;
            const used = Math.sign(delta) * Math.min(Math.abs(delta), Math.max(0, room));
            row.scrollLeft += used;
            const leftover = delta - used;
            const done = delta > 0 ? row.scrollLeft >= max - 1 : row.scrollLeft <= 1;
            engaged = !done;
            if (Math.abs(leftover) > 0.5) movePage(leftover);
        };

        const onWheel = (event) => {
            if (!isDesktop() || event.ctrlKey) return;
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            if (!isMouseWheel(event)) {
                engaged = false;
                mouseWheelAt = 0;
                return;
            }
            mouseWheelAt = performance.now();
            const max = limit();
            if (max < 1) return;

            let delta = event.deltaY;
            if (event.deltaMode === 1) delta *= 16;
            else if (event.deltaMode === 2) delta *= window.innerHeight;
            if (!delta) return;

            const rect = row.getBoundingClientRect();
            if (rect.top >= window.innerHeight || rect.bottom <= 0) {
                engaged = false;
                return;
            }

            const gap = bottomGap();
            const atStart = row.scrollLeft <= 1;
            const atEnd = row.scrollLeft >= max - 1;

            if (delta > 0 && !atEnd && gap > 0 && gap <= delta + 1) {
                event.preventDefault();
                movePage(gap);
                consume(delta - gap);
                return;
            }

            if (delta < 0 && !atStart && gap < 0 && gap - delta >= -1) {
                event.preventDefault();
                movePage(gap);
                consume(delta - gap);
                return;
            }

            if (gap > 2 || gap < -2) engaged = false;

            const pinned = engaged || (gap <= 1 && gap >= -1);
            if (!pinned) return;
            if ((delta > 0 && atEnd) || (delta < 0 && atStart)) {
                engaged = false;
                return;
            }
            if ((delta > 0 && gap > 1) || (delta < 0 && gap < -1)) return;

            event.preventDefault();
            if (Math.abs(gap) > 0.5) movePage(gap);
            consume(delta);
        };

        const onScroll = () => {
            if (locking) {
                lastY = window.scrollY;
                return;
            }

            const y = window.scrollY;
            const dy = y - lastY;
            lastY = y;
            if (!isDesktop() || !dy || performance.now() - mouseWheelAt > 120) return;

            const max = limit();
            if (max < 1) {
                engaged = false;
                return;
            }

            const gap = bottomGap();
            const before = gap + dy;
            const atStart = row.scrollLeft <= 1;
            const atEnd = row.scrollLeft >= max - 1;
            const view = window.innerHeight;
            const crossedDown = dy > 0 && !atEnd && before >= -1 && before <= view && gap <= 0;
            const crossedUp = dy < 0 && !atStart && before <= 1 && before >= -view && gap >= 0;
            if (!crossedDown && !crossedUp) return;

            const overshoot = crossedDown ? -gap : gap;
            const room = crossedDown ? max - row.scrollLeft : row.scrollLeft;
            const used = Math.min(Math.max(0, overshoot), Math.max(0, room));
            row.scrollLeft += crossedDown ? used : -used;
            const leftover = overshoot - used;
            engaged = crossedDown ? row.scrollLeft < max - 1 : row.scrollLeft > 1;

            locking = true;
            window.scrollTo(0, y + gap + (crossedDown ? leftover : -leftover));
            locking = false;
            lastY = window.scrollY;
        };

        window.addEventListener("wheel", onWheel, { passive: false, capture: true });
        window.addEventListener("scroll", onScroll, { passive: true });
        const disarm = () => {
            engaged = false;
        };
        desktopQuery.addEventListener("change", disarm);

        return () => {
            window.removeEventListener("wheel", onWheel, { capture: true });
            window.removeEventListener("scroll", onScroll);
            desktopQuery.removeEventListener("change", disarm);
        };
    }, [rowRef, resetKey]);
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
    const [type, setType] = useState("venues");
    const rowRef = useRef(null);
    const { event } = useParams()
    const block = getMain()?.events || {};
    const events = block.items || [];
    usePinnedRowScroll(rowRef, type);
    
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
                    <div className="wrapper" ref={ rowRef }>{ type === "venues"
                        ? <Venues data={ venues }/>
                        : <Events data={ events }/>
                    }</div>
                </Content>
            </Section>
        </Block>
    </Container>
}